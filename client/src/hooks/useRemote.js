import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';

export function useRemote(path, interval = 5000) {
  const [data, setData] = useState(null),
    [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      setData(await api(path));
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [path]);

  useEffect(() => {
    setData(null);
    setError('');
    if (!path) return;

    let active = true;

    const load = async () => {
      try {
        const d = await api(path);
        if (active) {
          setData(d);
          setError('');
        }
      } catch (e) {
        if (active) setError(e.message);
      }
    };

    load();

    // Background tabs skip polling; sockets and the visibility refresh catch up.
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, interval);

    const visible = () => {
      if (!document.hidden) load();
    };

    window.addEventListener('rr:refresh', load);
    document.addEventListener('visibilitychange', visible);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('rr:refresh', load);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [path, interval]);

  return { data, error, reload, loading: !data && !error && !!path };
}
