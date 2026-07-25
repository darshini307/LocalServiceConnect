import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Calendar, MessageCircle, Phone, Star, User, MapPin, CheckCircle } from 'lucide-react';
import { enqueue } from '../utils/offlineQueue';

export default function ServiceDetails({ user }) {
    const { id } = useParams();
    const [bookingStatus, setBookingStatus] = useState(null);

    const [service, setService] = useState(null);

    useEffect(() => {
        const fetchService = async () => {
            try {
                const res = await fetch('/api/services');
                if (!res.ok) return;
                const data = await res.json();
                const found = data.find((s) => String(s.id) === String(id));
                if (found) setService(found);
            } catch (err) {
                console.warn('Failed to load service:', err);
            }
        };
        fetchService();
    }, [id]);

    const handleBooking = async (e) => {
        e.preventDefault();
        setBookingStatus('pending');
        try {
            const date = e.target.querySelector('input[type="date"]').value;
            const time = e.target.querySelector('input[type="time"]').value;
            const scheduled_at = date && time ? `${date} ${time}` : null;
            const token = localStorage.getItem('token');
            const body = {
                provider_id: service.provider_id || service.provider_id,
                service_id: service.id,
                scheduled_at
            };

            if (!navigator.onLine) {
                await enqueue({ method: 'POST', url: '/api/bookings', body });
                setBookingStatus('confirmed');
                alert("You're offline. Booking queued and will sync when you're back online.");
                return;
            }

            const res = await fetch('/api/bookings', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { 'x-auth-token': token } : {})
                },
                body: JSON.stringify(body)
            });
            if (!res.ok) throw new Error('Booking failed');
            const saved = await res.json();
            setBookingStatus('confirmed');
        } catch (err) {
            console.error('Booking error:', err);
            setBookingStatus(null);
            alert('Failed to create booking. Please try again.');
        }
    };

    return (
        !service ? (
            <div className="glass-panel" style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto', color: 'var(--text-muted)' }}>
                Loading service…
            </div>
        ) : (
        <div className="service-details-container glass-panel" style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
            <div className="header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem' }}>
                <div>
                    <h1 className="text-gradient" style={{ marginBottom: '0.5rem' }}>{service.title}</h1>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', color: 'var(--text-muted)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><User size={16} /> {service.name || 'Provider'}</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Star size={16} fill="#fbbf24" color="#fbbf24" /> {service.rating || 'N/A'}</span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><MapPin size={16} /> {service.location || 'N/A'}</span>
                    </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                    <h2 style={{ fontSize: '2rem', color: 'var(--secondary)' }}>${service.price}<span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}>/hr</span></h2>
                </div>
            </div>

            <div className="content" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
                <div className="left-col">
                    <h3 style={{ marginBottom: '1rem' }}>About the Service</h3>
                    <p style={{ color: 'var(--text-muted)', marginBottom: '2rem', lineHeight: '1.8' }}>{service.description}</p>

                    <h3 style={{ marginBottom: '1rem' }}>Reviews</h3>
                    <div className="reviews" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <div className="review glass-panel" style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <strong>Alice M.</strong>
                                <span style={{ color: '#fbbf24' }}>★★★★★</span>
                            </div>
                            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Great service! Arrived on time and fixed the issue quickly.</p>
                        </div>
                        <div className="review glass-panel" style={{ padding: '1rem', background: 'rgba(255,255,255,0.05)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                <strong>Bob D.</strong>
                                <span style={{ color: '#fbbf24' }}>★★★★☆</span>
                            </div>
                            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Good work but a bit pricey.</p>
                        </div>
                    </div>
                </div>

                <div className="right-col glass-panel" style={{ padding: '1.5rem', height: 'fit-content' }}>
                    <h3 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Book This Service</h3>

                    {bookingStatus === 'confirmed' ? (
                        <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                            <CheckCircle size={48} color="#10b981" style={{ marginBottom: '1rem' }} />
                            <h3 style={{ color: '#10b981' }}>Booking Confirmed!</h3>
                            <p style={{ color: 'var(--text-muted)' }}>Provider will contact you shortly.</p>
                            <Link to="/dashboard" className="btn btn-outline" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center' }}>View My Bookings</Link>
                        </div>
                    ) : (
                        <form onSubmit={handleBooking}>
                            <div className="form-group">
                                <label className="form-label">Select Date</label>
                                <input type="date" className="input-field" required />
                            </div>
                            <div className="form-group">
                                <label className="form-label">Select Time</label>
                                <input type="time" className="input-field" required />
                            </div>

                            <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginBottom: '1rem' }} disabled={bookingStatus === 'pending'}>
                                {bookingStatus === 'pending' ? 'Processing...' : 'Confirm Booking'}
                            </button>
                        </form>
                    )}

                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                        <Link to="/chat" className="btn btn-outline" style={{ flex: 1, justifyContent: 'center', fontSize: '0.9rem' }}>
                            <MessageCircle size={16} /> Chat
                        </Link>
                        <button className="btn btn-outline" style={{ flex: 1, justifyContent: 'center', fontSize: '0.9rem' }}>
                            <Phone size={16} /> Call
                        </button>
                    </div>
                </div>
            </div>
        </div>
        )
    );
}
