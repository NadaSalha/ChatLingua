const isLoopbackHost = (hostname) =>
  hostname === 'localhost' ||
  hostname.endsWith('.localhost') ||
  /^127(?:\.\d{1,3}){3}$/.test(hostname) ||
  hostname === '[::1]';

const isLoopbackUrl = (value) => {
  try {
    return isLoopbackHost(new URL(value, window.location.origin).hostname);
  } catch {
    return false;
  }
};

const resolveUrl = (name, value, fallback) => {
  if (!value) return fallback;

  if (
    import.meta.env.PROD &&
    !isLoopbackHost(window.location.hostname) &&
    isLoopbackUrl(value)
  ) {
    console.warn(
      `[Config] Ignoring local ${name} in production; using the current origin. Set ${name} to the backend URL when frontend and backend are hosted separately.`,
    );
    return fallback;
  }

  return value;
};

export const API_BASE_URL = resolveUrl(
  'VITE_API_URL',
  import.meta.env.VITE_API_URL,
  '/api',
).replace(/\/+$/, '');

export const SOCKET_URL = resolveUrl(
  'VITE_SOCKET_URL',
  import.meta.env.VITE_SOCKET_URL,
  window.location.origin,
);
