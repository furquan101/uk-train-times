import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import board from './api/board.ts';

export default defineConfig(({ mode }) => {
  // Loads DARWIN_API_KEY for the dev API only. Vite never sends it to the
  // browser, because it has no VITE_ prefix.
  const { DARWIN_API_KEY } = loadEnv(mode, process.cwd(), 'DARWIN_');
  if (DARWIN_API_KEY) process.env.DARWIN_API_KEY = DARWIN_API_KEY;

  return {
    plugins: [
      react(),
      {
        name: 'dev-api',
        configureServer(server) {
          server.middlewares.use('/api/board', (req, res) => void board(req, res));
        },
      },
    ],
  };
});
