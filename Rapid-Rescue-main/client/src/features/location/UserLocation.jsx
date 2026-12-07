import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../../services/api';
import '../../styles/tracking.css';
import { watchLocation } from '../../services/geolocation';

const LocationContext = createContext(null);

export const useUserLocation = () => useContext(LocationContext);

export default function UserLocation({ user, children }) {
  const userId = user?.id;
  const [position, setPosition] = useState(null);
  const [message, setMessage] = useState('Requesting location permission…');
  const [enabled, setEnabled] = useState(true);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const stop = () => {
      setEnabled(false);
      setPosition(null);
    };
    window.addEventListener('rr:location-stop', stop);
    return () => window.removeEventListener('rr:location-stop', stop);
  }, []);

  useEffect(() => {
    if (userId) setEnabled(true);
  }, [userId]);

  useEffect(() => {
    if (!enabled) return;

    let alive = true,
      pending = false,
      lastSent = 0;

    const unsubscribe = watchLocation(
      async (p) => {
        if (!alive || pending || Date.now() - lastSent < 4000) return;

        if (p.coords.accuracy > 100 || Date.now() - p.timestamp > 15000) {
          setMessage(
            'Waiting for an accurate, fresh location. Manual map pins remain available.',
          );
          return;
        }

        const value = {
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          accuracyMeters: p.coords.accuracy,
          locationSource: 'device',
          locationRecordedAt: new Date(p.timestamp).toISOString(),
        };

        setPosition(value);
        setMessage('Current device location enabled');
        lastSent = Date.now();

        if (!userId) return; // Visitors' coordinates stay in this browser's memory.

        pending = true;

        try {
          await api('/users/me/location', {
            method: 'POST',
            body: {
              lat: value.lat,
              lng: value.lng,
              accuracyMeters: value.accuracyMeters,
              locationTimestamp: value.locationRecordedAt,
            },
          });
        } catch (e) {
          if (alive) setMessage(e.message);
        } finally {
          pending = false;
        }
      },
      (error) => {
        if (alive)
          setMessage(
            error.code === 1
              ? 'Location blocked. Allow it in browser settings, or choose a map pin.'
              : error.message ||
                  'Location unavailable. Choose a map pin or retry.',
          );
      },
    );

    return () => {
      alive = false;
      unsubscribe();
    };
  }, [userId, enabled, retry]);

  // return (
  //   <LocationContext.Provider value={position}>
  //     <div className="location-permission-bar" role="status">
  //       <span>{enabled ? message : 'Automatic location paused'}</span>

  //       <button
  //         type="button"
  //         onClick={() => {
  //           setEnabled(true);
  //           setRetry((v) => v + 1);
  //         }}
  //       >
  //         Retry location
  //       </button>

  //       {enabled && (
  //         <button
  //           type="button"
  //           onClick={() => {
  //             setEnabled(false);
  //             setPosition(null);
  //           }}
  //         >
  //           Pause location
  //         </button>
  //       )}
  //     </div>

  //     {children}
  //   </LocationContext.Provider>
  // );

  return (
    <LocationContext.Provider value={position}>
      {children}
    </LocationContext.Provider>
  );
}
