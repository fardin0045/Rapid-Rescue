export const time = (value) =>
  value
    ? new Intl.DateTimeFormat('en-BD', {
        timeZone: 'Asia/Dhaka',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(value)) + ' BDT'
    : '—';

export const date = (value) =>
  value
    ? new Intl.DateTimeFormat('en-BD', {
        timeZone: 'Asia/Dhaka',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '—';

export const short = (id) =>
  id ? `RR-${String(id).slice(-6).toUpperCase()}` : '—';

export const coords = (p) =>
  p ? { lat: p.coordinates[1], lng: p.coordinates[0] } : null;

// Only http(s) links from third-party data are rendered as anchors.
export const safeUrl = (url) => {
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
};
