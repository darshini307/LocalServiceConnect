import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Briefcase, MessageSquare, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function BottomNav() {
  const location = useLocation();
  const { t } = useTranslation();
  const isActive = (path) => (location.pathname === path ? 'active' : '');

  return (
    <nav className="bottom-nav" aria-label="Bottom navigation">
      <Link to="/" className={isActive('/')}>
        <Home size={18} />
        <span>{t('nav.home')}</span>
      </Link>
      <Link to="/services" className={isActive('/services')}>
        <Briefcase size={18} />
        <span>{t('nav.services')}</span>
      </Link>
      <Link to="/chat" className={isActive('/chat')}>
        <MessageSquare size={18} />
        <span>{t('nav.chat')}</span>
      </Link>
      <Link to="/emergency" className={`${isActive('/emergency')} emergency`}>
        <ShieldAlert size={18} />
        <span>{t('nav.emergency')}</span>
      </Link>
    </nav>
  );
}

