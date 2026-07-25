import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Wrench, Stethoscope, Scissors, UserCheck, PhoneCall, Zap, MapPin } from 'lucide-react';
import { requestAndStoreLocation } from '../utils/geolocation';

const categories = [
    { id: 'plumber', name: 'Plumber', icon: Wrench, color: '#f59e0b' },
    { id: 'doctor', name: 'Doctor', icon: Stethoscope, color: '#ef4444' },
    { id: 'hairstylist', name: 'Hair Stylist', icon: Scissors, color: '#ec4899' },
    { id: 'tutor', name: 'Tutor', icon: UserCheck, color: '#3b82f6' },
    { id: 'electrician', name: 'Electrician', icon: Zap, color: '#eab308' },
    { id: 'mechanic', name: 'Mechanic', icon: Wrench, color: '#6366f1' },
];

export default function Home({ userLocation, socket }) {
    const [requesting, setRequesting] = useState(false);
    const [locationStatus, setLocationStatus] = useState(userLocation ? 'enabled' : 'disabled');

    const handleRequestLocation = async () => {
        setRequesting(true);
        try {
            const location = await requestAndStoreLocation();
            setLocationStatus('enabled');
            console.log('Location enabled:', location);
        } catch (error) {
            setLocationStatus('denied');
            console.error('Location request failed:', error);
        } finally {
            setRequesting(false);
        }
    };

    return (
        <div className="home-container">
            {/* Location Request Banner */}
            {locationStatus !== 'enabled' && (
                <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem', background: '#fef08a', color: '#78350f', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <MapPin size={24} />
                        <span>
                            Allow location access to find services near you
                        </span>
                    </div>
                    <button 
                        onClick={handleRequestLocation}
                        disabled={requesting}
                        className="btn btn-primary"
                        style={{ padding: '8px 16px', fontSize: '0.9rem' }}
                    >
                        {requesting ? 'Requesting...' : 'Enable Location'}
                    </button>
                </div>
            )}

            {locationStatus === 'enabled' && (
                <div className="glass-panel" style={{ padding: '1rem', marginBottom: '2rem', background: '#dcfce7', color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <MapPin size={16} />
                    Location enabled - Finding services near you
                </div>
            )}

            {/* Hero Section */}
            <section className="hero glass-panel" style={{ padding: '6rem 2rem', textAlign: 'center', marginBottom: '4rem', background: 'linear-gradient(135deg, rgba(79, 70, 229, 0.2), rgba(6, 182, 212, 0.2))' }}>
                <h1 className="text-gradient" style={{ fontSize: '3.5rem', marginBottom: '1rem', fontWeight: '800' }}>Local Services at Your Fingertips</h1>
                <p style={{ fontSize: '1.25rem', color: 'var(--text-muted)', marginBottom: '2rem' }}>Connect with trusted professionals instantly. Book services, chat, or call directly.</p>

                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                    <Link to="/services" className="btn btn-primary" style={{ padding: '12px 32px', fontSize: '1.1rem' }}>Find a Professional</Link>
                    <Link to="/register" className="btn btn-outline" style={{ padding: '12px 32px', fontSize: '1.1rem' }}>Join as Provider</Link>
                </div>
            </section>

            {/* Global Search */}
            <div className="search-bar" style={{ maxWidth: '600px', margin: '-6rem auto 4rem', position: 'relative', zIndex: 10 }}>
                <div className="glass-panel" style={{ padding: '0.5rem', display: 'flex', alignItems: 'center' }}>
                    <Search size={24} style={{ marginLeft: '1rem', color: 'var(--text-muted)' }} />
                    <input type="text" placeholder="Search for a service (e.g. Plumber, Tutor)..." style={{ flex: 1, background: 'transparent', border: 'none', padding: '1rem', color: 'white', fontSize: '1.1rem', outline: 'none' }} />
                    <button className="btn btn-primary">Search</button>
                </div>
            </div>

            {/* Categories Grid */}
            <h2 style={{ fontSize: '2rem', marginBottom: '2rem', textAlign: 'center' }}>Explore Categories</h2>
            <div className="category-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '2rem', marginBottom: '4rem' }}>
                {categories.map((cat) => {
                    const Icon = cat.icon;
                    return (
                        <Link to={`/services?category=${cat.id}`} key={cat.id} className="category-card glass-panel" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', transition: 'transform 0.2s', textDecoration: 'none' }}>
                            <div style={{ background: cat.color + '20', padding: '1rem', borderRadius: '50%', color: cat.color }}>
                                <Icon size={32} />
                            </div>
                            <span style={{ fontWeight: '600', fontSize: '1.1rem' }}>{cat.name}</span>
                        </Link>
                    );
                })}
            </div>

            {/* Features Section */}
            <section className="features" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
                <div className="glass-panel" style={{ padding: '2rem' }}>
                    <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><UserCheck /> Verified Providers</h3>
                    <p style={{ color: 'var(--text-muted)' }}>All our professionals are vetted and rated by the community to ensure quality service.</p>
                </div>
                <div className="glass-panel" style={{ padding: '2rem' }}>
                    <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><PhoneCall /> Instant Communication</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Chat or call directly within the app without sharing your personal phone number.</p>
                </div>
                <div className="glass-panel" style={{ padding: '2rem' }}>
                    <h3 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}><MapPin /> Location-Based Search</h3>
                    <p style={{ color: 'var(--text-muted)' }}>Find services based on your location and adjust search radius for personalized results.</p>
                </div>
            </section>
        </div>
    );
}
