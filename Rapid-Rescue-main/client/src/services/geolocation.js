// A single browser watch shared by app location and active-trip GPS subscribers.
const listeners = new Set();
let watch = null;

function start() {
  if (watch !== null || document.hidden || !listeners.size) return;

  if (!window.isSecureContext || !navigator.geolocation) {
    for (const listener of listeners)
      listener.error({
        code: 0,
        message:
          'Location requires HTTPS or localhost. You can still choose a map pin.',
      });
    return;
  }

  watch = navigator.geolocation.watchPosition(
    (position) => {
      for (const listener of listeners) listener.next(position);
    },
    (error) => {
      if (error.code === 1) stop();
      for (const listener of [...listeners]) listener.error(error);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 12000,
    },
  );
}

function stop() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
}

function visibility() {
  if (document.hidden) stop();
  else start();
}

export function watchLocation(next, error) {
  const listener = { next, error };
  listeners.add(listener);

  if (listeners.size === 1)
    document.addEventListener('visibilitychange', visibility);

  start();

  return () => {
    listeners.delete(listener);

    if (!listeners.size) {
      stop();
      document.removeEventListener('visibilitychange', visibility);
    }
  };
}
