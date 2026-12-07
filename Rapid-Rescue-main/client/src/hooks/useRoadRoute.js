import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

// Road routing is optional: the map keeps a clearly labelled straight-line
// fallback if the OSRM-compatible server is unavailable.
export default function useRoadRoute(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(path));
  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const response = await api(path);
      setData(response);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally { setLoading(false); }
  }, [path]);
  useEffect(() => {
    setData(null);
    setError('');
    setLoading(Boolean(path));
    if (!path) return undefined;
    let mounted = true;
    let lastFetch = 0;
    let inFlight = false;
    const load = async (force = false) => {
      if (inFlight || (!force && Date.now() - lastFetch < 20_000)) return;
      inFlight = true;
      lastFetch = Date.now();
      try {
        const response = await api(path);
        if (mounted) { setData(response); setError(''); }
      } catch (err) {
        if (mounted) setError(err.message);
      } finally { inFlight = false; if (mounted) setLoading(false); }
    };
    void load();
    const tick = window.setInterval(() => { if (!document.hidden) void load(); }, 25_000);
    const refresh = () => { if (!document.hidden) void load(); };
    const phaseChange = () => { if (!document.hidden) void load(true); };
    window.addEventListener('rr:refresh', refresh);
    window.addEventListener('rr:dispatch', refresh);
    window.addEventListener('rr:route-change', phaseChange);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      mounted = false;
      window.clearInterval(tick);
      window.removeEventListener('rr:refresh', refresh);
      window.removeEventListener('rr:dispatch', refresh);
      window.removeEventListener('rr:route-change', phaseChange);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [path]);
  return { data, error, loading, reload };
}

export function routeSummary(data) {
  const route = data?.route;
  if (!route) return 'Waiting for current ambulance GPS location';
  if (route.source !== 'osrm-road') {
    return `${(route.distanceMeters / 1000).toFixed(1)} km in a straight line · road route unavailable`;
  }
  const minutes = Math.max(1, Math.ceil(route.durationSeconds / 60));
  return `${(route.distanceMeters / 1000).toFixed(1)} km by road · roughly ${minutes} min without traffic`;
}
