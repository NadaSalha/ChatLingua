import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Backend that the dev server proxies /api and /socket.io to. Set
  // DEV_PROXY_TARGET (shell or frontend/.env) to develop against a remote
  // backend. It has no VITE_ prefix, so it is never exposed to client code.
  const proxyTarget =
    loadEnv(mode, process.cwd(), '').DEV_PROXY_TARGET || 'http://localhost:5000';

  return {
    plugins: [react()],
    ...(mode !== 'production' && {
      server: {
        port: 3000,
        proxy: {
          '/api': {
            target: proxyTarget,
            changeOrigin: true,
          },
          '/socket.io': {
            target: proxyTarget,
            changeOrigin: true,
            ws: true,
          },
        },
      },
    }),
    preview: {
      port: 4173,
    },
  };
});
