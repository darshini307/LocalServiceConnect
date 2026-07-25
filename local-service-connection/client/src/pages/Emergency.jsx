import React, { useEffect, useState } from 'react';
import { ShieldAlert, PhoneCall, MapPin, CheckCircle2 } from 'lucide-react';
import { enqueue } from '../utils/offlineQueue';
import { useTranslation } from 'react-i18next';

export default function Emergency({ user, userLocation, setLocationManually, socket }) {
  const token = localStorage.getItem('token');
  const { t } = useTranslation();
  const [active, setActive] = useState(false);
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(null);
  const [created, setCreated] = useState(null);
  const [nearby, setNearby] = useState([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [error, setError] = useState('');

  const loadNearby = async () => {
    if (!token || !userLocation) return;
    if (user?.role !== 'provider') return;
    setLoadingNearby(true);
    try {
      const res = await fetch(`/api/emergencies/nearby?latitude=${userLocation.latitude}&longitude=${userLocation.longitude}&radius=15`, {
        headers: { 'x-auth-token': token }
      });
      const data = await res.json();
      if (res.ok) setNearby(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    } finally {
      setLoadingNearby(false);
    }
  };

  useEffect(() => {
    loadNearby();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role, userLocation?.latitude, userLocation?.longitude]);

  useEffect(() => {
    if (!socket) return;
    const onCreated = () => loadNearby();
    const onUpdated = () => loadNearby();
    socket.on('emergency_created', onCreated);
    socket.on('emergency_updated', onUpdated);
    return () => {
      socket.off('emergency_created', onCreated);
      socket.off('emergency_updated', onUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, user?.role, userLocation?.latitude, userLocation?.longitude]);

  const activateEmergency = async () => {
    setError('');
    if (!token) {
      setError(t('emergency.loginRequired'));
      return;
    }

    setActive(true);

    const coords = await new Promise((resolve) => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      } else {
        resolve(null);
      }
    });

    const loc = coords || (userLocation ? { lat: userLocation.latitude, lng: userLocation.longitude } : null);
    setLocation(loc);

    // Offline queue
    if (!navigator.onLine) {
      await enqueue({
        method: 'POST',
        url: '/api/emergencies',
        body: {
          latitude: loc?.lat,
          longitude: loc?.lng,
          description: description || 'Emergency help needed'
        }
      });
      setCreated({ id: 'queued' });
      setError(t('offline.queued'));
      return;
    }

    try {
      const res = await fetch('/api/emergencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
        body: JSON.stringify({
          latitude: loc?.lat,
          longitude: loc?.lng,
          description: description || 'Emergency help needed'
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || data?.message || 'Failed to create emergency');
      setCreated(data);
    } catch (e) {
      setError(e.message || 'Failed to send alert');
    }
  };

  const resolveEmergency = async (id) => {
    if (!token) return;
    await fetch(`/api/emergencies/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
      body: JSON.stringify({ status: 'resolved' })
    }).catch(() => {});
    loadNearby();
  };

  return (
    <div className="emergency-container" style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
      <h1 className="text-gradient" style={{ fontSize: '2.4rem', marginBottom: '0.75rem' }}>{t('emergency.title')}</h1>
      <p style={{ fontSize: '1.05rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
        {t('emergency.subtitle')}
      </p>

      {error && (
        <div className="glass-panel" style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)', margin: '0 auto 1rem', maxWidth: 720 }}>
          <span style={{ color: '#ef4444' }}>{error}</span>
        </div>
      )}

      <div className="glass-panel" style={{ maxWidth: 720, margin: '0 auto 1.5rem', padding: '1rem' }}>
        {!userLocation && (
          <div style={{ marginBottom: '0.75rem', color: 'var(--text-muted)', textAlign: 'left' }}>
            <div style={{ fontWeight: 800, marginBottom: 6 }}>Location not set</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <input
                className="input-field"
                style={{ marginBottom: 0 }}
                placeholder="Latitude"
                onBlur={(e) => {
                  const lat = Number(e.target.value);
                  if (Number.isFinite(lat)) setLocation((prev) => ({ ...(prev || {}), lat }));
                }}
              />
              <input
                className="input-field"
                style={{ marginBottom: 0 }}
                placeholder="Longitude"
                onBlur={(e) => {
                  const lng = Number(e.target.value);
                  if (Number.isFinite(lng)) setLocation((prev) => ({ ...(prev || {}), lng }));
                }}
              />
            </div>
            <button
              className="btn btn-outline"
              style={{ marginTop: '0.75rem' }}
              type="button"
              onClick={() => {
                if (!location?.lat || !location?.lng) {
                  alert('Please enter latitude and longitude.');
                  return;
                }
                setLocationManually?.({ latitude: location.lat, longitude: location.lng, label: 'Manual' });
              }}
            >
              Save manual location
            </button>
          </div>
        )}
        <textarea
          className="input-field"
          style={{ minHeight: 90, resize: 'vertical' }}
          placeholder="Describe the emergency (optional)..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <button
          className="btn"
          onClick={activateEmergency}
          style={{
            width: '100%',
            justifyContent: 'center',
            padding: '14px 16px',
            borderRadius: '16px',
            background: active ? '#dc2626' : '#ef4444',
            color: 'white',
            fontWeight: 800,
            boxShadow: active ? '0 0 30px rgba(239,68,68,0.45)' : '0 10px 25px -10px rgba(239,68,68,0.6)'
          }}
        >
          <ShieldAlert size={22} />
          {created ? t('emergency.alertSent') : t('emergency.sendSos')}
        </button>

        {(location || created) && (
          <div style={{ marginTop: '0.75rem', display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', color: 'var(--text-muted)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <MapPin size={16} />
              {location ? `Lat ${location.lat.toFixed(4)}, Lng ${location.lng.toFixed(4)}` : 'No location'}
            </div>
            {created && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#34d399' }}>
                <CheckCircle2 size={16} />
                Request #{created.id}
              </div>
            )}
          </div>
        )}
      </div>

      {user?.role === 'provider' && (
        <div className="glass-panel" style={{ maxWidth: 900, margin: '0 auto', padding: '1rem', textAlign: 'left' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Open emergencies near you</h2>
            <button className="btn btn-outline" onClick={loadNearby}>Refresh</button>
          </div>
          {loadingNearby && <div style={{ color: 'var(--text-muted)' }}>Loading…</div>}
          {!loadingNearby && nearby.length === 0 && <div style={{ color: 'var(--text-muted)' }}>No open emergencies nearby.</div>}
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {nearby.map((e) => (
              <div key={e.id} className="glass-panel" style={{ padding: '0.75rem 1rem', background: 'rgba(255,255,255,0.04)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 800 }}>{e.requester_name || 'Requester'} {e.distance != null ? `• ${Number(e.distance).toFixed(1)} km` : ''}</div>
                    <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>{e.description || 'No description'}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    {e.requester_phone && (
                      <a className="btn btn-outline" href={`tel:${e.requester_phone}`} style={{ textDecoration: 'none' }}>
                        <PhoneCall size={16} /> Call
                      </a>
                    )}
                    <button className="btn btn-primary" onClick={() => resolveEmergency(e.id)}>Mark resolved</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="quick-contacts" style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem', flexWrap: 'wrap' }}>
        <a href="tel:911" className="btn glass-panel" style={{ padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', minWidth: '120px' }}>
          <PhoneCall size={28} color="#ef4444" />
          <span>Police (911)</span>
        </a>
        <a href="tel:112" className="btn glass-panel" style={{ padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', minWidth: '120px' }}>
          <PhoneCall size={28} color="#ef4444" />
          <span>Ambulance</span>
        </a>
      </div>
    </div>
  );
}
