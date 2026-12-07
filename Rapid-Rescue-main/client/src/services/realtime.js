import { io } from 'socket.io-client';
import { API } from './api';

// The server authenticates the HttpOnly session cookie. There are no
// client-controlled incident rooms or driver IDs.
export function connectRealtime(onUpdate) {
  const socket = io(API || '/', {
    path: '/socket.io',
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
  });
  for (const event of ['dispatch:changed', 'incident:changed', 'tracking:location']) {
    socket.on(event, data => {
      // Deliver authorized live GPS directly to the active Reporter map.
      // REST remains the fallback and the source for persistent trip history.
      if (event === 'tracking:location' && data?.incidentId) {
        window.dispatchEvent(new CustomEvent('rr:tracking-location', { detail: data }));
      }
      onUpdate?.(event, data);
    });
  }
  socket.on('connect', () => onUpdate?.('connected'));
  return () => socket.disconnect();
}
