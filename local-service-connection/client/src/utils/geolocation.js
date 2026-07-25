// Geolocation utility for getting user's location
export const getUserLocation = () => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation is not supported by this browser.'));
        } else {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude, accuracy } = position.coords;
                    resolve({ latitude, longitude, accuracy });
                },
                (error) => {
                    reject(error);
                }
            );
        }
    });
};

// Get services nearby based on user location
export const getNearbyServices = async (latitude, longitude, radius = 5) => {
    try {
        const response = await fetch(`/api/services/nearby?latitude=${latitude}&longitude=${longitude}&radius=${radius}`);
        if (!response.ok) {
            throw new Error('Failed to fetch nearby services');
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching nearby services:', error);
        throw error;
    }
};

// Store user's location in localStorage
export const storeUserLocation = (latitude, longitude) => {
    localStorage.setItem('userLocation', JSON.stringify({ latitude, longitude }));
};

// Manual location override (lat/long + optional label)
export const storeManualLocation = ({ latitude, longitude, label } = {}) => {
    localStorage.setItem('manualLocation', JSON.stringify({ latitude, longitude, label: label || '' }));
};

export const clearManualLocation = () => {
    localStorage.removeItem('manualLocation');
};

export const getManualLocation = () => {
    const stored = localStorage.getItem('manualLocation');
    return stored ? JSON.parse(stored) : null;
};

// Get stored user location from localStorage
export const getStoredUserLocation = () => {
    const stored = localStorage.getItem('userLocation');
    return stored ? JSON.parse(stored) : null;
};

// Request location permission and get location
export const requestAndStoreLocation = async () => {
    try {
        // Prefer manual override if set
        const manual = getManualLocation();
        if (manual?.latitude != null && manual?.longitude != null) {
            const latitude = Number(manual.latitude);
            const longitude = Number(manual.longitude);
            storeUserLocation(latitude, longitude);
            return { latitude, longitude, label: manual.label || 'Manual' };
        }

        const location = await getUserLocation();
        storeUserLocation(location.latitude, location.longitude);
        // If user is authenticated, persist location to backend
        const token = localStorage.getItem('token');
        if (token) {
            try {
                await fetch('/api/auth/location', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-auth-token': token
                    },
                    body: JSON.stringify({ latitude: location.latitude, longitude: location.longitude })
                });
            } catch (err) {
                console.warn('Failed to persist location to server:', err);
            }
        }

        return location;
    } catch (error) {
        // Fallback to stored auto location (if any)
        const stored = getStoredUserLocation();
        if (stored?.latitude != null && stored?.longitude != null) return stored;

        console.error('Error getting location:', error);
        throw error;
    }
};

// (No additional re-exports required) — keep individual exports above
