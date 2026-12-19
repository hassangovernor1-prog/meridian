import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import { GET as historyHandler } from '../api/history.js';

const apiEnvFile = fileURLToPath(new URL('../api/.env', import.meta.url));

// Serves api/history.js from the Vite dev server, so `npm run dev` runs the
// frontend and the data API together. In production Vercel runs api/ itself.
function devApi() {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      if (existsSync(apiEnvFile)) process.loadEnvFile(apiEnvFile);
      server.middlewares.use('/api/history', async (req, res) => {
        const url = new URL(req.originalUrl ?? req.url, 'http://localhost');
        const request = new Request(url, {
          method: req.method,
          headers: { 'x-forwarded-for': req.socket.remoteAddress ?? 'local' },
        });
        const response = await historyHandler(request);
        res.statusCode = response.status;
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(await response.text());
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), devApi()],
  server: {
    // Lets the app import the sample CSV from ../data.
    fs: { allow: ['..'] },
  },
});