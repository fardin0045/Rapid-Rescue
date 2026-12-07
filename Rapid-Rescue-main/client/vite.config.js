import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: process.env.LAN_MODE === 'true' ? '0.0.0.0' : '127.0.0.1',
    port: Number(process.env.LAN_WEB_PORT || 5173),
    strictPort: true,
    proxy: {
      '/api': process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000',
      '/socket.io': {
        target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000',
        ws: true,
      },
    },
  },
});
