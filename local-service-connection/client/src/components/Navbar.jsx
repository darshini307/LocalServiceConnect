import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Briefcase, MessageSquare, ShieldAlert, SunMedium, MoonStar } from 'lucide-react';

export default function Navbar({ theme, onToggleTheme }) {
    const [isOpen, setIsOpen] = React.useState(false);
    const location = useLocation();

    const isActive = (path) => location.pathname === path ? 'active' : '';

    return (
        <nav className="navbar glass-panel">
            <div className="nav-brand">
                <Link to="/" style={{ fontSize: '1.5rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span className="text-gradient">LocalConnect</span>
                </Link>
            </div>

            <div className="nav-links">
                <Link to="/" className={`nav-link ${isActive('/')}`}>
                    <Home size={20} />
                </Link>
                <Link to="/services" className={`nav-link ${isActive('/services')}`}>
                    <Briefcase size={20} />
                </Link>
                <Link to="/chat" className={`nav-link ${isActive('/chat')}`}>
                    <MessageSquare size={20} />
                </Link>
                <Link to="/emergency" className={`nav-link ${isActive('/emergency')}`} style={{ color: '#ef4444' }}>
                    <ShieldAlert size={20} />
                </Link>
                <button
                    type="button"
                    className="btn btn-outline"
                    onClick={onToggleTheme}
                    style={{ padding: '6px 10px', borderRadius: 999 }}
                    aria-label="Toggle light/dark mode"
                >
                    {theme === 'dark' ? <SunMedium size={18} /> : <MoonStar size={18} />}
                </button>
                <Link to="/login" className="btn btn-primary" style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
                    Login
                </Link>
            </div>
        </nav>
    );
}
