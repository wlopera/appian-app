import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_API_TARGET || `http://127.0.0.1:${env.VITE_API_PORT || 3001}`;

  return {
    server: {
      port: Number(env.VITE_PORT) || 5173,
      proxy: {
        '/api': { target, changeOrigin: true },
      },
    },
    plugins: [tailwindcss()],
  };
});
