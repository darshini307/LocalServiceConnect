import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import Navbar from './components/Navbar';
import BottomNav from './components/BottomNav';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Services from './pages/Services';
import ServiceDetails from './pages/ServiceDetails';
import Chat from './pages/Chat';
import Emergency from './pages/Emergency';
import Dashboard from './pages/Dashboard';
import { getManualLocation, requestAndStoreLocation, storeManualLocation } from './utils/geolocation';
import { ShieldAlert } from 'lucide-react';
import { flushQueue } from './utils/offlineQueue';

function App() {
  const [user, setUser] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [socket, setSocket] = useState(null);
  const [services, setServices] = useState([]);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('theme') || 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('theme-dark');
    else root.classList.remove('theme-dark');
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Initialize location on app load
  useEffect(() => {
    const initializeLocation = async () => {
      try {
        const manual = getManualLocation();
        if (manual?.latitude != null && manual?.longitude != null) {
          setUserLocation({ latitude: Number(manual.latitude), longitude: Number(manual.longitude), label: manual.label || 'Manual' });
          return;
        }
        const location = await requestAndStoreLocation();
        setUserLocation(location);
        console.log('User location:', location);
      } catch (error) {
        console.log('Location access denied. Using default location.');
        // Set a default location if user denies permission
        setUserLocation({ latitude: 40.7128, longitude: -74.0060 });
      }
    };
    initializeLocation();
  }, []);

  const setLocationManually = async ({ latitude, longitude, label }) => {
    storeManualLocation({ latitude, longitude, label });
    setUserLocation({ latitude: Number(latitude), longitude: Number(longitude), label: label || 'Manual' });
  };

  // Initialize WebSocket connection for real-time updates
  useEffect(() => {
    // If frontend is served from Apache/XAMPP (port 80) the socket server runs on :3000
    const serverUrl = window.location.port && window.location.port !== '3000' ? 'http://localhost:3000' : '/';

    const newSocket = io(serverUrl, {
      reconnectionDelay: 1000,
      reconnection: true,
      reconnectionAttempts: 10,
      transports: ['websocket'],
    });

    newSocket.on('connect', () => {
      console.log('Connected to server');
    });

    // Listen for service updates from backend
    newSocket.on('service_update', (data) => {
      console.log('Service update received:', data);
      setServices((prevServices) => {
        const index = prevServices.findIndex((s) => s.id === data.id);
        if (index !== -1) {
          const updatedServices = [...prevServices];
          updatedServices[index] = data;
          return updatedServices;
        }
        return [...prevServices, data];
      });
    });

    // Listen for user status updates
    newSocket.on('user_status_update', (data) => {
      console.log('User status update:', data);
      setServices((prevServices) =>
        prevServices.map((s) =>
          s.provider_id === data.userId
            ? { ...s, provider_availability: data.availability }
            : s
        )
      );
    });

    newSocket.on('disconnect', () => {
      console.log('Disconnected from server');
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  // Flush offline queue when coming back online
  useEffect(() => {
    const onOnline = () => {
      const token = localStorage.getItem('token');
      flushQueue({ token }).catch(() => {});
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  return (
    <Router>
      <div className="container">
        <Navbar user={user} setUser={setUser} theme={theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />

        {/* Floating Emergency Button always visible */}
        <a href="/emergency" className="emergency-float" title="Emergency Help">
          <ShieldAlert size={32} />
        </a>

        <Routes>
          <Route path="/" element={<Home userLocation={userLocation} setUserLocation={setUserLocation} setLocationManually={setLocationManually} socket={socket} />} />
          <Route path="/login" element={<Login setUser={setUser} setServices={setServices} />} />
          <Route path="/register" element={<Register setUser={setUser} />} />
          <Route path="/services" element={<Services userLocation={userLocation} setUserLocation={setUserLocation} setLocationManually={setLocationManually} socket={socket} services={services} setServices={setServices} />} />
          <Route path="/services/:id" element={<ServiceDetails user={user} socket={socket} />} />
          <Route path="/chat" element={<Chat user={user} socket={socket} />} />
          <Route path="/emergency" element={<Emergency user={user} userLocation={userLocation} setLocationManually={setLocationManually} socket={socket} />} />
          <Route path="/dashboard" element={user ? <Dashboard user={user} socket={socket} userLocation={userLocation} setLocationManually={setLocationManually} /> : <Navigate to="/login" />} />
        </Routes>

        <BottomNav />
      </div>
    </Router>
  );
}

export default App;
