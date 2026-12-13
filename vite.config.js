import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import symfonyPlugin from 'vite-plugin-symfony';
import path from 'path';

// Compose publishes Vite and Symfony on the same address, at different ports.
const dockerIp = process.env.BINGO_DEV_IP;
const webOrigins = dockerIp
  ? [`http://${dockerIp}:8163`]
  : ['http://127.0.0.1:8000', 'http://localhost:8000'];

export default defineConfig({
  plugins: [tailwindcss(), symfonyPlugin(), react()],
  base: '/build/',
  resolve: {
    alias: {
      '@assets': path.resolve(import.meta.dirname, 'public/assets'),
    },
  },
  build: {
    manifest: true,
    outDir: 'public/build',
    // Producción: sin sourcemaps (no exponer el código original) y minificado
    // con terser para que el bundle sea difícil de leer.
    sourcemap: false,
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 2,
      },
      mangle: true,
      format: {
        comments: false,
      },
    },
    rollupOptions: {
      input: {
        app: './assets/main.jsx',
        admin: './assets/admin.js',
        fiesta: './assets/fiesta.js',
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: { origin: webOrigins },
    origin: dockerIp ? `http://${dockerIp}:5175` : 'http://127.0.0.1:5173',
    ws: dockerIp ? { clientPort: 5175 } : {},
  },
});
