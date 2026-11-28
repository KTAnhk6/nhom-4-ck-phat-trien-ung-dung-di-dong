import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { createMysqlVitePlugin } from './src/server/mysqlVitePlugin';

export default defineConfig({
  plugins: [react(), createMysqlVitePlugin(__dirname)],
  resolve: {
    alias: {
      'react-native/Libraries/Utilities/codegenNativeComponent': path.resolve(__dirname, 'src/mockCodegen.ts'),
      'react-native-google-mobile-ads': path.resolve(__dirname, 'src/mockGoogleMobileAds.tsx'),
      'react-native': 'react-native-web',
    },
    extensions: [
      '.web.tsx',
      '.web.ts',
      '.web.jsx',
      '.web.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
    ],
  },
  optimizeDeps: {
    esbuildOptions: {
      resolveExtensions: [
        '.web.tsx',
        '.web.ts',
        '.web.jsx',
        '.web.js',
        '.tsx',
        '.ts',
        '.jsx',
        '.js',
      ],
    },
  },
  define: {
    global: 'window',
    __DEV__: JSON.stringify(true),
    'process.env.NODE_ENV': JSON.stringify('development'),
  },
  server: {
    port: 3001,
    open: true,
  },
  build: {
    rollupOptions: {
      output: {
        // Tách thư viện (react, react-native-web...) khỏi mã ứng dụng để tránh 1 chunk quá lớn
        manualChunks(id: string) {
          if (id.includes('node_modules')) {
            if (id.includes('react-native-web')) return 'vendor-rnw';
            if (id.includes('react-dom')) return 'vendor-react-dom';
            return 'vendor';
          }
        },
      },
    },
  },
});
