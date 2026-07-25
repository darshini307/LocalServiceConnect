import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function Login({ setUser, setServices }) {
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.post('/api/auth/login', formData);
            const { user, token } = response.data;

            // Store token (in a real app, use localStorage or cookies)
            localStorage.setItem('token', token);

            // Fetch profile and nearby providers using the token
            try {
                const profileRes = await axios.get('/api/auth/me/nearby', { headers: { 'x-auth-token': token } });
                const payload = profileRes.data;
                // payload.user and payload.nearby
                setUser(payload.user);
                if (setServices) setServices(payload.nearby || []);
            } catch (errProfile) {
                console.warn('Could not fetch profile/nearby:', errProfile?.response?.data || errProfile.message);
                setUser(user);
            }

            navigate('/dashboard');
        } catch (err) {
            console.error(err);
            setError(err.response?.data?.message || 'Invalid credentials');
        }
    };

    return (
        <div className="auth-container glass-panel">
            <h2 className="text-gradient" style={{ textAlign: 'center', marginBottom: '2rem' }}>Welcome Back</h2>

            {error && <div style={{ color: '#ef4444', textAlign: 'center', marginBottom: '1rem', padding: '0.5rem', background: 'rgba(239, 68, 68, 0.1)', borderRadius: '8px' }}>{error}</div>}

            <form onSubmit={handleLogin}>
                <div className="form-group">
                    <label className="form-label">Email Address</label>
                    <input
                        type="email"
                        className="input-field"
                        placeholder="john@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                    />
                </div>
                <div className="form-group">
                    <label className="form-label">Password</label>
                    <input
                        type="password"
                        className="input-field"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        required
                    />
                </div>
                <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
                    Log In
                </button>
            </form>
            <p style={{ textAlign: 'center', marginTop: '1rem', color: 'var(--text-muted)' }}>
                Don't have an account? <Link to="/register" style={{ color: 'var(--secondary)' }}>Register</Link>
            </p>
        </div>
    );
}
