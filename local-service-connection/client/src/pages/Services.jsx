import React, { useMemo, useState, useEffect } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { Search, MapPin, Star, User, Loader, Mic } from 'lucide-react';
import { getNearbyServices } from '../utils/geolocation';
import { useTranslation } from 'react-i18next';

export default function Services({ userLocation, setLocationManually, socket, services, setServices }) {
    const { search } = useLocation();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const query = new URLSearchParams(search);
    const categoryFilter = query.get('category');

    const [filteredServices, setFilter] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [radius, setRadius] = useState(10);
    const [listening, setListening] = useState(false);
    const [manualOpen, setManualOpen] = useState(false);
    const [manualLabel, setManualLabel] = useState('');
    const [manualLat, setManualLat] = useState('');
    const [manualLng, setManualLng] = useState('');

    const locationLabel = useMemo(() => {
        if (!userLocation) return '';
        if (userLocation.label) return userLocation.label;
        if (userLocation.latitude != null && userLocation.longitude != null) return `${Number(userLocation.latitude).toFixed(4)}, ${Number(userLocation.longitude).toFixed(4)}`;
        return '';
    }, [userLocation]);

    const startVoice = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            alert('Voice search is not supported in this browser.');
            return;
        }
        const rec = new SR();
        rec.lang = localStorage.getItem('lang') || 'en';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        setListening(true);
        rec.onresult = (e) => {
            const text = e.results?.[0]?.[0]?.transcript || '';
            const phrase = String(text).toLowerCase();
            if (phrase.startsWith('open ')) {
                if (phrase.includes('emergency')) navigate('/emergency');
                else if (phrase.includes('chat')) navigate('/chat');
                else if (phrase.includes('dashboard')) navigate('/dashboard');
                else if (phrase.includes('services')) navigate('/services');
            } else {
                setSearchTerm(text);
            }
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
    };

    // Load nearby services when location changes
    useEffect(() => {
        const loadServices = async () => {
            if (!userLocation) return;
            
            setLoading(true);
            setError(null);
            try {
                const nearbyServices = await getNearbyServices(userLocation.latitude, userLocation.longitude, radius);
                setServices(nearbyServices);
            } catch (err) {
                setError('Failed to load nearby services. Please check your location permissions.');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        loadServices();
    }, [userLocation, radius, setServices]);

    // Filter services based on category and search term
    useEffect(() => {
        let result = services;
        if (categoryFilter) {
            result = result.filter(s => s.category === categoryFilter);
        }
        if (searchTerm) {
            result = result.filter(s => 
                (s.title && s.title.toLowerCase().includes(searchTerm.toLowerCase())) || 
                (s.name && s.name.toLowerCase().includes(searchTerm.toLowerCase()))
            );
        }
        setFilter(result);
    }, [categoryFilter, searchTerm, services]);

    return (
        <div className="services-page">
            <div className="search-header glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)' }}>
                        <MapPin size={16} />
                        <span style={{ fontSize: '0.9rem' }}>
                            {locationLabel ? `Using location: ${locationLabel}` : 'Location not set'}
                        </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-outline" type="button" onClick={() => setManualOpen((v) => !v)}>
                            Enter location manually
                        </button>
                    </div>
                </div>

                {manualOpen && (
                    <div className="glass-panel" style={{ padding: '1rem', marginBottom: '1rem', background: 'var(--bg-muted)' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div>
                                <label className="form-label">Label (optional)</label>
                                <input className="input-field" style={{ marginBottom: 0 }} value={manualLabel} onChange={(e) => setManualLabel(e.target.value)} placeholder="e.g. Home / City name" />
                            </div>
                            <div />
                            <div>
                                <label className="form-label">Latitude</label>
                                <input className="input-field" style={{ marginBottom: 0 }} value={manualLat} onChange={(e) => setManualLat(e.target.value)} placeholder="e.g. 40.7128" />
                            </div>
                            <div>
                                <label className="form-label">Longitude</label>
                                <input className="input-field" style={{ marginBottom: 0 }} value={manualLng} onChange={(e) => setManualLng(e.target.value)} placeholder="e.g. -74.0060" />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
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
                                Save location
                            </button>
                            <button className="btn btn-outline" type="button" onClick={() => setManualOpen(false)}>
                                Cancel
                            </button>
                        </div>
                    </div>
                )}

                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                    <input
                        type="text"
                        placeholder={t('services.searchPlaceholder')}
                        className="input-field"
                        style={{ marginBottom: 0, flex: 1 }}
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <button className="btn btn-primary"><Search size={20} /></button>
                    <button className={`btn ${listening ? 'btn-primary' : 'btn-outline'}`} type="button" onClick={startVoice} title="Voice search" style={{ padding: '10px 12px' }}>
                        <Mic size={20} />
                    </button>
                </div>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                    <label style={{ fontSize: '0.9rem' }}>{t('services.radius')}:</label>
                    <input
                        type="range"
                        min="1"
                        max="50"
                        value={radius}
                        onChange={(e) => setRadius(Number(e.target.value))}
                        style={{ flex: 1, maxWidth: '200px' }}
                    />
                    <span style={{ fontSize: '0.9rem' }}>{radius} km</span>
                </div>
            </div>

            {loading && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '300px' }}>
                    <Loader size={32} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
                </div>
            )}

            {error && (
                <div className="glass-panel" style={{ padding: '1rem', background: '#fee2e2', color: '#dc2626', marginBottom: '1rem' }}>
                    {error}
                </div>
            )}

            {!loading && filteredServices.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                    <p>{t('services.noResults')}</p>
                </div>
            )}

            <div className="service-grid">
                {filteredServices.map(service => (
                    <Link to={`/services/${service.id}`} key={service.id} className="service-card glass-panel" style={{ textDecoration: 'none', color: 'inherit', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div className="card-image" style={{ background: `url(https://source.unsplash.com/random/300x200/?${service.category}) center/cover` }}></div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className={`badge ${service.availability ? 'badge-available' : 'badge-busy'}`}>
                                {service.availability ? 'Available' : 'Busy'}
                            </span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.9rem', color: '#fbbf24' }}>
                                <Star size={14} fill="#fbbf24" /> {service.rating || 'N/A'}
                            </div>
                        </div>

                        <h3 style={{ fontSize: '1.2rem', fontWeight: '700', margin: '0.5rem 0' }}>{service.title}</h3>

                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                                <User size={14} /> {service.name}
                            </div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                                <MapPin size={14} /> {service.distance ? service.distance.toFixed(1) + ' km' : 'N/A'}
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
