import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_API_URL is the backend's address. The built site keeps calling its own /api and Netlify forwards it there,
// because the sign-in and CSRF cookies only work when the browser sees one address.
const apiProxy = apiUrl => ({
  name: 'hms-api-proxy',
  apply: 'build',
  generateBundle() {
    let origin;
    try { origin = new URL(apiUrl); } catch { /* reported below */ }
    if (!origin || !/^https?:$/.test(origin.protocol)) {
      this.warn('VITE_API_URL is not a full http(s) address, so /api is not forwarded to a backend.');
      return;
    }
    const target = `${origin.origin}${origin.pathname}`.replace(/\/+$/, '');
    this.emitFile({ type: 'asset', fileName: '_redirects', source: `/api/*  ${target}/api/:splat  200!\n` });
  },
});

// base './' lets the built app run from any folder or static host.
// During development, /api calls are forwarded to Spring Boot, so the browser sees one address.
export default defineConfig(({ mode }) => ({
  plugins: [react(), apiProxy(loadEnv(mode, process.cwd()).VITE_API_URL)],
  base: './',
  server: { proxy: { '/api': process.env.HMS_API_TARGET ?? 'http://localhost:8080' } },
}));
