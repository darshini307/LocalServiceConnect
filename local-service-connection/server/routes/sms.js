const express = require('express');
const router = express.Router();
const twilio = require('twilio');
const pool = require('../db');

function digitsOnly(s) {
  return String(s || '').replace(/\D/g, '');
}

async function findUserByPhone(fromNumber) {
  const fromDigits = digitsOnly(fromNumber);
  if (!fromDigits) return null;
  const [rows] = await pool.query('SELECT id, phone, latitude, longitude, role FROM users WHERE phone IS NOT NULL');
  let best = null;
  for (const u of rows) {
    const uDigits = digitsOnly(u.phone);
    if (!uDigits) continue;
    if (uDigits === fromDigits) return u;
    // allow matching by last 10 digits
    if (uDigits.length >= 10 && fromDigits.length >= 10) {
      if (uDigits.slice(-10) === fromDigits.slice(-10)) best = best || u;
    }
  }
  return best;
}

async function storeSms({ userId, from, to, body, direction, providerMessageId, raw }) {
  try {
    await pool.query(
      'INSERT INTO sms_messages (user_id, from_number, to_number, body, direction, provider_message_id, raw_payload) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [userId || null, String(from || ''), String(to || ''), body || null, direction, providerMessageId || null, raw ? JSON.stringify(raw) : null]
    );
  } catch (e) {
    // Don't fail webhook on audit trail errors
  }
}

function buildReplyXml(message) {
  const twiml = new twilio.twiml.MessagingResponse();
  twiml.message(message);
  return twiml.toString();
}

function parseCommand(body) {
  const text = String(body || '').trim();
  const parts = text.split(/\s+/);
  const cmd = (parts[0] || '').toUpperCase();
  return { cmd, parts, text };
}

async function sendSms(to, message) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !from) throw new Error('Twilio env vars missing');
  const client = twilio(sid, token);
  return await client.messages.create({ to, from, body: message });
}

function validateTwilioSignature(req) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) return { ok: false, reason: 'TWILIO_AUTH_TOKEN not set' };

  const signature = req.header('X-Twilio-Signature');
  if (!signature) return { ok: false, reason: 'Missing X-Twilio-Signature' };

  const baseUrl = process.env.PUBLIC_BASE_URL;
  // Twilio signs the full URL they request; behind proxies this can differ.
  const url = (baseUrl ? baseUrl.replace(/\/$/, '') : `${req.protocol}://${req.get('host')}`) + req.originalUrl;

  const ok = twilio.validateRequest(authToken, signature, url, req.body);
  return { ok, reason: ok ? null : 'Invalid signature', url };
}

// Twilio inbound SMS webhook
// Configure Twilio Messaging webhook to: POST {PUBLIC_BASE_URL}/api/sms/twilio/webhook
router.post('/twilio/webhook', async (req, res) => {
  const shouldValidate = String(process.env.TWILIO_VALIDATE_SIGNATURE || 'true').toLowerCase() !== 'false';
  if (shouldValidate) {
    const v = validateTwilioSignature(req);
    if (!v.ok) return res.status(403).send('Forbidden');
  }

  const from = req.body.From;
  const to = req.body.To;
  const body = req.body.Body;

  const user = await findUserByPhone(from);
  await storeSms({ userId: user?.id, from, to, body, direction: 'inbound', raw: req.body });

  const { cmd, parts } = parseCommand(body);

  try {
    if (cmd === 'HELP' || cmd === '?') {
      const msg =
        'LocalConnect SMS commands:\n' +
        'NEARBY <category>\n' +
        'BOOK <serviceId> <YYYY-MM-DD> <HH:MM>\n' +
        'STATUS\n' +
        'HELP';
      return res.type('text/xml').send(buildReplyXml(msg));
    }

    if (!user) {
      return res.type('text/xml').send(buildReplyXml('Your number is not linked to a LocalConnect account. Please add this phone in your profile.'));
    }

    if (cmd === 'NEARBY') {
      const category = (parts[1] || '').toLowerCase();
      if (!user.latitude || !user.longitude) {
        return res.type('text/xml').send(buildReplyXml('No saved location. Open the app once to share your location, then try again.'));
      }
      if (!category) return res.type('text/xml').send(buildReplyXml('Usage: NEARBY <category> (e.g. NEARBY plumber)'));

      const [services] = await pool.query(
        `SELECT s.id, s.title, s.category, s.price, u.name, u.rating
         FROM services s
         JOIN users u ON u.id = s.provider_id
         WHERE s.category = ? AND u.availability = TRUE AND u.status <> 'offline'
         ORDER BY u.rating DESC
         LIMIT 3`,
        [category]
      );
      if (!services.length) return res.type('text/xml').send(buildReplyXml(`No nearby services found for category: ${category}`));

      const lines = services.map((s) => `#${s.id} ${s.title} by ${s.name} (⭐ ${s.rating || 'N/A'}) $${s.price}`).join('\n');
      return res.type('text/xml').send(buildReplyXml(`Top ${category} services:\n${lines}\nReply: BOOK <serviceId> <YYYY-MM-DD> <HH:MM>`));
    }

    if (cmd === 'STATUS') {
      const [rows] = await pool.query(
        `SELECT b.id, b.status, b.scheduled_at, s.title, u.name AS provider_name
         FROM bookings b
         LEFT JOIN services s ON s.id = b.service_id
         JOIN users u ON u.id = b.provider_id
         WHERE b.seeker_id = ?
         ORDER BY b.created_at DESC
         LIMIT 3`,
        [user.id]
      );
      if (!rows.length) return res.type('text/xml').send(buildReplyXml('No bookings found.'));
      const lines = rows
        .map((b) => `#${b.id} ${b.title || 'Service'} with ${b.provider_name} - ${b.status}${b.scheduled_at ? ' @ ' + new Date(b.scheduled_at).toLocaleString() : ''}`)
        .join('\n');
      return res.type('text/xml').send(buildReplyXml(`Your recent bookings:\n${lines}`));
    }

    if (cmd === 'BOOK') {
      const serviceId = parseInt(parts[1], 10);
      const date = parts[2];
      const time = parts[3];
      if (!serviceId || !date || !time) {
        return res.type('text/xml').send(buildReplyXml('Usage: BOOK <serviceId> <YYYY-MM-DD> <HH:MM>'));
      }
      const scheduledAt = `${date} ${time}:00`;
      const [svc] = await pool.query('SELECT s.id, s.provider_id, s.title FROM services s WHERE s.id = ?', [serviceId]);
      if (!svc.length) return res.type('text/xml').send(buildReplyXml(`Service ${serviceId} not found.`));

      const providerId = svc[0].provider_id;
      const [result] = await pool.query(
        'INSERT INTO bookings (seeker_id, provider_id, service_id, scheduled_at, status, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
        [user.id, providerId, serviceId, scheduledAt, 'pending']
      );

      const confirmMsg = `Booking request created (#${result.insertId}) for "${svc[0].title}" at ${scheduledAt}.`;
      // Send via Twilio REST as well (outbound audit) if configured
      try {
        const sent = await sendSms(from, confirmMsg);
        await storeSms({ userId: user.id, from: process.env.TWILIO_FROM_NUMBER, to: from, body: confirmMsg, direction: 'outbound', providerMessageId: sent.sid, raw: sent });
      } catch (e) {
        // ignore outbound failure
      }

      return res.type('text/xml').send(buildReplyXml(confirmMsg));
    }

    return res.type('text/xml').send(buildReplyXml('Unknown command. Reply HELP for options.'));
  } catch (e) {
    return res.type('text/xml').send(buildReplyXml('Server error processing SMS. Please try again later.'));
  }
});

module.exports = router;

