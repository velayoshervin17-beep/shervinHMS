import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the built app run from any folder or static host.
// During development, /api calls are forwarded to Spring Boot, so the browser sees one address.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy: { '/api': process.env.HMS_API_TARGET ?? 'http://localhost:8080' } },
});
