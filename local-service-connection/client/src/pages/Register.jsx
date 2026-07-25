import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { requestAndStoreLocation, storeManualLocation } from '../utils/geolocation';

export default function Register({ setUser }) {
    const [role, setRole] = useState('seeker');
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        profession: '',
        hourlyRate: '',
        latitude: '',
        longitude: '',
        locationLabel: ''
    });
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleUseMyLocation = async () => {
        try {
            const loc = await requestAndStoreLocation();
            if (loc) {
                setFormData((f) => ({ ...f, latitude: String(loc.latitude || ''), longitude: String(loc.longitude || ''), locationLabel: loc.label || '' }));
                // store as manual override for app-wide usage
                storeManualLocation({ latitude: loc.latitude, longitude: loc.longitude, label: loc.label || '' });
            }
        } catch (err) {
            console.error('Could not get location:', err);
            alert('Unable to access location. Please enter it manually.');
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        try {
            setError('');

            // Validation: if lat/long provided ensure numeric and in-range
            const lat = formData.latitude?.toString()?.trim();
            const lon = formData.longitude?.toString()?.trim();
            if (lat || lon) {
                const latNum = Number(lat);
                const lonNum = Number(lon);
                if (Number.isNaN(latNum) || Number.isNaN(lonNum)) {
                    setError('Latitude and longitude must be valid numbers');
                    return;
                }
                if (latNum < -90 || latNum > 90 || lonNum < -180 || lonNum > 180) {
                    setError('Latitude must be between -90 and 90; longitude between -180 and 180');
                    return;
                }
            }

            // Require lat/long for providers
            if (role === 'provider' && (!lat || !lon)) {
                setError('Service providers must provide their location (latitude and longitude)');
                return;
            }

            const data = { ...formData, role, latitude: lat || null, longitude: lon || null, location: formData.locationLabel || null };
            const res = await axios.post('/api/auth/register', data);
            const { token, user } = res.data;
            if (token) {
                localStorage.setItem('token', token);
            }
            if (setUser && user) setUser(user);
            navigate('/dashboard');
        } catch (err) {
            console.error(err);
            setError(err.response?.data?.message || 'Registration failed');
        }
    };

    return (
        <div className="auth-container glass-panel">
            <h2 className="text-gradient" style={{ textAlign: 'center', marginBottom: '2rem' }}>Create Account</h2>

            {error && <div style={{ color: '#ef4444', textAlign: 'center', marginBottom: '1rem', padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '8px' }}>{error}</div>}

            <div className="role-selector" style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
                <button
                    className={`btn ${role === 'seeker' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setRole('seeker')}
                    style={{ flex: 1, justifyContent: 'center' }}
                    type="button"
                >
                    I Seek Service
                </button>
                <button
                    className={`btn ${role === 'provider' ? 'btn-primary' : 'btn-outline'}`}
                    onClick={() => setRole('provider')}
                    style={{ flex: 1, justifyContent: 'center' }}
                    type="button"
                >
                    I Provide Service
                </button>
            </div>

            <form onSubmit={handleRegister}>
                <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                        type="text"
                        name="name"
                        className="input-field"
                        placeholder="John Doe"
                        value={formData.name}
                        onChange={handleChange}
                        required
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                        type="email"
                        name="email"
                        className="input-field"
                        placeholder="john@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        required
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Password</label>
                    <input
                        type="password"
                        name="password"
                        className="input-field"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={handleChange}
                        required
                    />
                </div>

                {role === 'provider' && (
                    <>
                        <div className="form-group">
                            <label className="form-label">Profession / Category</label>
                            <select
                                name="profession"
                                className="input-field"
                                value={formData.profession}
                                onChange={handleChange}
                                required
                            >
                                <option value="">Select Category</option>
                                <option value="plumber">Plumber</option>
                                <option value="electrician">Electrician</option>
                                <option value="mechanic">Mechanic</option>
                                <option value="doctor">Doctor</option>
                                <option value="tutor">Tutor</option>
                                <option value="hairstylist">Hair Stylist</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="form-label">Hourly Rate ($)</label>
                            <input
                                type="number"
                                name="hourlyRate"
                                className="input-field"
                                placeholder="50"
                                min="0"
                                value={formData.hourlyRate}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </>
                )}

                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '1rem' }}>
                    <button type="button" className="btn btn-outline" onClick={handleUseMyLocation} style={{ flex: 1 }}>
                        Use my current location
                    </button>
                </div>

                <div className="form-group">
                    <label className="form-label">Latitude</label>
                    <input
                        type="text"
                        name="latitude"
                        className="input-field"
                        placeholder="e.g. 40.7128"
                        value={formData.latitude}
                        onChange={handleChange}
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Longitude</label>
                    <input
                        type="text"
                        name="longitude"
                        className="input-field"
                        placeholder="e.g. -74.0060"
                        value={formData.longitude}
                        onChange={handleChange}
                    />
                </div>

                <div className="form-group">
                    <label className="form-label">Location Label (optional)</label>
                    <input
                        type="text"
                        name="locationLabel"
                        className="input-field"
                        placeholder="Neighborhood or address"
                        value={formData.locationLabel}
                        onChange={handleChange}
                    />
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    Register as {role === 'seeker' ? 'Client' : 'Provider'}
                </button>
            </form>

            <p style={{ textAlign: 'center', marginTop: '1rem', color: 'var(--text-muted)' }}>
                Already have an account? <Link to="/login" style={{ color: 'var(--secondary)' }}>Log In</Link>
            </p>
        </div>
    );
}
