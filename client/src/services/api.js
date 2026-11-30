export const API = import.meta.env.VITE_API_URL || '';


export async function api(path, options = {}) {
  let r;
  try {
    r = await fetch(`${API}/api${path}`, {
      credentials: 'include',
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(
      'Cannot reach the RapidRescue server. Check your connection and try again.',
    );
  }

  // Proxies and outages can return HTML or an empty body instead of JSON.
  const data = await r.json().catch(() => null);

  if (!r.ok)
    throw new Error(
      data?.error ||
        (r.status >= 500
          ? 'The server is temporarily unavailable. Try again shortly.'
          : 'Request could not be completed'),
    );

  return data;
}

export const refresh = () => window.dispatchEvent(new Event('rr:refresh'));

