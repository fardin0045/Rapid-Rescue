import { useEffect, useRef, useState } from 'react';
import { watchLocation } from '../../../services/geolocation';
import { api } from '../../../services/api';

// Browser foreground tracking: shared geolocation watcher, never fakes a location.
export default function useDriverGps(active = true) {
  const [enabled, setEnabled] = useState(true);
  const [state, setState] = useState({ message: 'Waiting for GPS permission…', lastSent: null, accuracy: null, position: null });
  const lastSent = useRef(0);

  useEffect(() => {
    if (!active || !enabled) return undefined;
    let alive = true;
    let sending = false;
    const unsubscribe = watchLocation(async position => {
      if (!alive || sending || Date.now() - lastSent.current < 5000) return;
      const accuracy = position.coords.accuracy;
      const age = Date.now() - position.timestamp;
      if (accuracy > 200 || age > 15000) {
        setState(s => ({ ...s, accuracy,
          message: accuracy > 200 ? `GPS is not accurate enough (±${Math.round(accuracy)} m). Move outdoors or retry.` : 'Waiting for a fresh GPS reading…' }));
        return;
      }
      sending = true;
      lastSent.current = Date.now();
      try {
        await api('/drivers/me/location', { method: 'POST', body: {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracyMeters: accuracy,
          locationTimestamp: new Date(position.timestamp).toISOString(),
        }});
        if (alive) setState({
          message: 'GPS location sharing active', lastSent: new Date().toISOString(), accuracy,
          position: { lat: position.coords.latitude, lng: position.coords.longitude,
            recordedAt: new Date(position.timestamp).toISOString(), accuracyMeters: accuracy },
        });
      } catch (err) {
        if (alive) setState(s => ({ ...s, message: err.message, accuracy }));
      } finally { sending = false; }
    }, error => {
      if (alive) setState(s => ({ ...s, message: error?.code === 1
        ? 'Location permission denied. Allow location in your browser settings.'
        : error?.message || 'GPS unavailable. Check device location settings.' }));
    });
    return () => { alive = false; unsubscribe(); };
  }, [active, enabled]);

  return { ...state, enabled, setEnabled };
}
