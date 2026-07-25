const express = require('express');
const router = express.Router();
const pool = require('../db');

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function normalizeDistanceKm(distanceKm, radiusKm) {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(radiusKm) || radiusKm <= 0) return 0;
  // nearer => higher score
  return 1 - clamp(distanceKm / radiusKm, 0, 1);
}

function normalizeRating(rating) {
  if (!Number.isFinite(rating)) return 0;
  return clamp(rating / 5, 0, 1);
}

function statusScore(status) {
  if (status === 'available') return 1;
  if (status === 'busy') return 0.4;
  return 0;
}

// Heuristic “AI” recommendations for workers (providers)
// GET /api/recommendations/workers?latitude=&longitude=&radius=10&category=
router.get('/workers', async (req, res) => {
  try {
    const { latitude, longitude, radius = 10, category } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'latitude and longitude are required' });
    }
    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const r = parseFloat(radius);

    const params = [lat, lon, lat];
    let categoryJoin = '';
    let categoryWhere = '';
    if (category) {
      categoryJoin = 'JOIN services s ON s.provider_id = u.id';
      categoryWhere = ' AND s.category = ?';
      params.push(category);
    }
    params.push(r);

    const query = `
      SELECT 
        u.id, u.name, u.location, u.profession, u.rating, u.status, u.availability,
        (6371 * acos(
          cos(radians(?)) * cos(radians(u.latitude)) * 
          cos(radians(u.longitude) - radians(?)) + 
          sin(radians(?)) * sin(radians(u.latitude))
        )) AS distance
      FROM users u
      ${categoryJoin}
      WHERE u.role = 'provider'
        AND u.latitude IS NOT NULL AND u.longitude IS NOT NULL
        AND u.status <> 'offline'
        ${categoryWhere}
      HAVING distance <= ?
      ORDER BY distance ASC
      LIMIT 100
    `;

    const [rows] = await pool.query(query, params);

    const weights = { distance: 0.4, rating: 0.3, status: 0.2, reputation: 0.1 };

    // Reputation = reviews count + recency (quick approximation): count reviews for provider
    const ids = rows.map((x) => x.id);
    let reviewCounts = new Map();
    if (ids.length) {
      const [rc] = await pool.query(
        `SELECT reviewee_id AS id, COUNT(*) AS cnt
         FROM reviews
         WHERE reviewee_id IN (${ids.map(() => '?').join(',')})
         GROUP BY reviewee_id`,
        ids
      );
      reviewCounts = new Map(rc.map((x) => [x.id, Number(x.cnt || 0)]));
    }

    const maxReviews = Math.max(1, ...Array.from(reviewCounts.values()));

    const ranked = rows.map((w) => {
      const distN = normalizeDistanceKm(Number(w.distance), r);
      const ratingN = normalizeRating(Number(w.rating));
      const statusN = statusScore(w.status);
      const repRaw = reviewCounts.get(w.id) || 0;
      const repN = clamp(repRaw / maxReviews, 0, 1);

      const score =
        distN * weights.distance +
        ratingN * weights.rating +
        statusN * weights.status +
        repN * weights.reputation;

      const explanations = [
        { factor: 'distance', value: Number(w.distance), contribution: distN * weights.distance },
        { factor: 'rating', value: Number(w.rating || 0), contribution: ratingN * weights.rating },
        { factor: 'status', value: w.status, contribution: statusN * weights.status },
        { factor: 'reputation', value: repRaw, contribution: repN * weights.reputation }
      ];

      return {
        ...w,
        score: Number(score.toFixed(4)),
        explanations
      };
    });

    ranked.sort((a, b) => b.score - a.score);
    res.json({ weights, results: ranked.slice(0, 30) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;

