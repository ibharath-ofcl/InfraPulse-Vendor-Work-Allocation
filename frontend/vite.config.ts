import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const INFRA_PROXY = {
  '/api': {
    target: 'http://127.0.0.1:8080',
    changeOrigin: true,
  },
  '/ai-api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/ai-api/, ''),
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/node_modules/three/')) return 'vendor-three';
          if (id.includes('/node_modules/recharts/') || id.includes('/node_modules/d3-') || id.includes('/node_modules/victory-vendor/')) {
            return 'vendor-charts';
          }
          if (id.includes('/node_modules/framer-motion/') || id.includes('/node_modules/motion-')) {
            return 'vendor-motion';
          }
          if (id.includes('/node_modules/leaflet/')) return 'vendor-maps';
          if (id.includes('/node_modules/lucide-react/')) return 'vendor-icons';
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/') ||
            id.includes('/node_modules/react-router')
          ) {
            return 'vendor-react';
          }
          if (id.includes('/node_modules/axios/')) return 'vendor-http';
          if (id.includes('/node_modules/qrcode/')) return 'vendor-qrcode';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    proxy: INFRA_PROXY,
  },
  preview: {
    port: 3000,
    host: '0.0.0.0',
    proxy: INFRA_PROXY,
  },
});
