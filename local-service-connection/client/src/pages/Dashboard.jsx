import React, { useState, useEffect } from 'react';
import { User, Calendar, MapPin } from 'lucide-react';

export default function Dashboard({ user, socket, userLocation, setLocationManually }) {
    const [bookings, setBookings] = useState([]);
    const [toasts, setToasts] = useState([]);
    const [reviewForm, setReviewForm] = useState({ visible: false, booking: null, rating: 5, comment: '' });
    const [nearby, setNearby] = useState([]);
    const [manualOpen, setManualOpen] = useState(false);
    const [manualLabel, setManualLabel] = useState('');
    const [manualLat, setManualLat] = useState('');
    const [manualLng, setManualLng] = useState('');

    useEffect(() => {
        const loadBookings = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await fetch('/api/bookings', { headers: { 'x-auth-token': token } });
                if (!res.ok) return;
                const data = await res.json();
                // Normalize fields for UI
                const normalized = data.map((b) => ({
                    id: b.id,
                    service: b.title || (b.service || 'Service'),
                    date: b.scheduled_at ? new Date(b.scheduled_at).toLocaleString() : 'TBD',
                    status: b.status,
                    price: b.price || (b.price === 0 ? 0 : null),
                    provider: b.provider_name || b.provider || null,
                    seeker: b.seeker_name || b.seeker || null
                }));
                setBookings(normalized);
            } catch (err) {
                console.warn('Failed to load bookings:', err);
            }
        };
        loadBookings();
        // socket for real-time booking events (provided by App)
        if (!socket) return;
        const onCreated = (b) => {
            const normalized = {
                id: b.id,
                service: b.title || 'Service',
                date: b.scheduled_at ? new Date(b.scheduled_at).toLocaleString() : 'TBD',
                status: b.status,
                price: b.price || null,
                provider: b.provider_name || null,
                seeker: b.seeker_name || null,
                provider_id: b.provider_id
            };
            setBookings((prev) => [normalized, ...prev]);
            setToasts((t) => [...t, { id: Date.now(), message: 'New booking created', type: 'info' }]);
        };
        const onUpdated = (b) => {
            setBookings((prev) => prev.map((it) => (it.id === b.id ? { ...it, status: b.status } : it)));
            setToasts((t) => [...t, { id: Date.now(), message: `Booking ${b.id} updated: ${b.status}`, type: 'info' }]);
        };
        const onReview = (r) => {
            setToasts((t) => [...t, { id: Date.now(), message: `New review submitted (rating ${r.rating})`, type: 'success' }]);
        };
        socket.on('booking_created', onCreated);
        socket.on('booking_updated', onUpdated);
        socket.on('review_created', onReview);
        return () => {
            socket.off('booking_created', onCreated);
            socket.off('booking_updated', onUpdated);
            socket.off('review_created', onReview);
        };
    }, [user, socket]);

    // Defensive: if `user` is not an object yet, avoid rendering to prevent runtime errors
    if (!user || typeof user !== 'object') {
        return <div className="glass-panel" style={{ padding: '2rem' }}>Loading dashboard...</div>;
    }

    const updateBookingStatus = async (id, status) => {
        const token = localStorage.getItem('token');
        if (!token) return alert('Please login');
        try {
            const res = await fetch(`/api/bookings/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-auth-token': token }, body: JSON.stringify({ status }) });
            if (!res.ok) throw new Error('Failed');
            const updated = await res.json();
            setBookings((prev) => prev.map((b) => (b.id === updated.id ? { ...b, status: updated.status } : b)));
        } catch (err) {
            console.error(err);
            alert('Action failed');
        }
    };

    const openReviewForm = (booking) => setReviewForm({ visible: true, booking, rating: 5, comment: '' });

    const submitReview = async (e) => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        if (!token) return alert('Please login');
        const { booking, rating, comment } = reviewForm;
        try {
            const body = { booking_id: booking.id, reviewee_id: booking.provider_id, rating: Number(rating), comment };
            const res = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-auth-token': token }, body: JSON.stringify(body) });
            if (!res.ok) throw new Error('Failed');
            setReviewForm({ visible: false, booking: null, rating: 5, comment: '' });
            setToasts((t) => [...t, { id: Date.now(), message: 'Review submitted', type: 'success' }]);
        } catch (err) {
            console.error(err);
            setToasts((t) => [...t, { id: Date.now(), message: 'Failed to submit review', type: 'error' }]);
        }
    };

    const closeReviewForm = () => setReviewForm({ visible: false, booking: null, rating: 5, comment: '' });

    const removeToast = (id) => setToasts((t) => t.filter((x) => x.id !== id));

    useEffect(() => {
        const fetchNearby = async () => {
            const token = localStorage.getItem('token');
            if (!token) return;
            try {
                const res = await fetch('/api/auth/me/nearby', { headers: { 'x-auth-token': token } });
                if (res.ok) {
                    const data = await res.json();
                    setNearby(data.nearby || []);
                }
            } catch (err) {
                console.warn('Failed to fetch nearby services:', err);
            }
        };
        fetchNearby();
    }, [user]);

    return (
        <div className="dashboard-container">
            {/* Toasts */}
            <div style={{ position: 'fixed', top: 20, right: 20, zIndex: 1000 }}>
                {toasts.map((t) => (
                    <div key={t.id} style={{ background: '#111827', color: 'white', padding: '10px 14px', marginBottom: '8px', borderRadius: 8, minWidth: 200, boxShadow: '0 4px 14px rgba(0,0,0,0.2)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <div>{t.message}</div>
                            <button onClick={() => removeToast(t.id)} style={{ background: 'transparent', border: 'none', color: '#9CA3AF' }}>✕</button>
                        </div>
                    </div>
                ))}
            </div>

            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
                <div style={{ width: '100px', height: '100px', borderRadius: '50%', border: '4px solid var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-card)' }}>
                    <User size={64} color="var(--text-muted)" />
                </div>
                <div>
                    <h1 className="text-gradient" style={{ marginBottom: '0.5rem' }}>Hello, {user?.name || 'User'}</h1>
                    <p style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <User size={16} /> {user?.role === 'provider' ? 'Service Provider' : 'Service Seeker'}
                    </p>
                    <p style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <MapPin size={16} /> {userLocation && userLocation.latitude && userLocation.longitude
                            ? `${Number(userLocation.latitude).toFixed(4)}, ${Number(userLocation.longitude).toFixed(4)}`
                            : user.location || 'Unknown'}
                    </p>
                </div>
                <div style={{ marginLeft: 'auto', minWidth: 220 }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 6 }}>Location controls</div>
                    <button
                        className="btn btn-outline"
                        type="button"
                        style={{ width: '100%', justifyContent: 'center', marginBottom: 6 }}
                        onClick={() => setManualOpen((v) => !v)}
                    >
                        Change location
                    </button>
                </div>
            </div>

            {manualOpen && (
                <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '2rem' }}>
                    <h3 style={{ marginBottom: '0.75rem' }}>Set location manually</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                        <div>
                            <label className="form-label">Label (optional)</label>
                            <input
                                className="input-field"
                                style={{ marginBottom: 0 }}
                                value={manualLabel}
                                onChange={(e) => setManualLabel(e.target.value)}
                                placeholder="e.g. Home"
                            />
                        </div>
                        <div />
                        <div>
                            <label className="form-label">Latitude</label>
                            <input
                                className="input-field"
                                style={{ marginBottom: 0 }}
                                value={manualLat}
                                onChange={(e) => setManualLat(e.target.value)}
                                placeholder="40.7128"
                            />
                        </div>
                        <div>
                            <label className="form-label">Longitude</label>
                            <input
                                className="input-field"
                                style={{ marginBottom: 0 }}
                                value={manualLng}
                                onChange={(e) => setManualLng(e.target.value)}
                                placeholder="-74.0060"
                            />
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <button
                            className="btn btn-primary"
                            type="button"
                            onClick={() => {
                                const lat = Number(manualLat);
                                const lng = Number(manualLng);
                                if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                                    alert('Please enter valid latitude and longitude.');
                                    return;
                                }
                                setLocationManually?.({ latitude: lat, longitude: lng, label: manualLabel });
                                setManualOpen(false);
                            }}
                        >
                            Save
                        </button>
                        <button className="btn btn-outline" type="button" onClick={() => setManualOpen(false)}>
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            <h2 style={{ marginBottom: '1.5rem' }}>{user?.role === 'provider' ? 'Incoming Requests' : 'My Bookings'}</h2>

            <div className="bookings-list" style={{ display: 'grid', gap: '1rem', marginBottom: '2rem' }}>
                {bookings.map((booking) => (
                    <div key={booking.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>{booking.service}</h3>
                            <p style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                                with {user.role === 'provider' ? booking.seeker : booking.provider}
                            </p>
                            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.9rem' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Calendar size={14} /> {booking.date}</span>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>${booking.price}</span>
                            </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                            <span className={`badge ${booking.status === 'confirmed' ? 'badge-available' : booking.status === 'pending' ? 'badge-busy' : ''}`}
                                style={{ background: booking.status === 'completed' ? 'rgba(59, 130, 246, 0.2)' : undefined, color: booking.status === 'completed' ? '#60a5fa' : undefined }}>
                                {booking.status}
                            </span>

                            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
                                {user.role === 'provider' && booking.status === 'pending' && (
                                    <>
                                        <button onClick={() => updateBookingStatus(booking.id, 'accepted')} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>Accept</button>
                                        <button onClick={() => updateBookingStatus(booking.id, 'cancelled')} className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#ef4444', borderColor: '#ef4444' }}>Decline</button>
                                    </>
                                )}
                                                {user.role === 'seeker' && booking.status === 'completed' && (
                                                    <button onClick={() => openReviewForm(booking)} className="btn btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>Leave Review</button>
                                                )}
                                <button className="btn btn-outline" style={{ padding: '6px 12px', fontSize: '0.8rem' }}>Chat</button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <h2 style={{ marginBottom: '1rem' }}>Providers Near You</h2>
            <div className="service-grid">
                {nearby.map((s) => (
                    <div key={s.id} className="service-card glass-panel" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div className="card-image" style={{ background: `url(https://source.unsplash.com/random/300x200/?${s.category}) center/cover` }}></div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className={`badge ${s.availability ? 'badge-available' : 'badge-busy'}`}>
                                {s.availability ? 'Available' : 'Busy'}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.9rem', color: '#fbbf24' }}>
                                ⭐ {s.rating || 'N/A'}
                            </div>
                        </div>
                        <h3 style={{ fontSize: '1.1rem', margin: '0.5rem 0' }}>{s.title}</h3>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                                {s.name}
                            </div>
                            <div style={{ color: 'var(--text-muted)' }}>{s.distance ? s.distance.toFixed(1) + ' km' : 'N/A'}</div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
