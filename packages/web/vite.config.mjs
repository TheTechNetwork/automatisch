import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    // https://github.com/vitejs/vite/issues/1973#issuecomment-787571499
    define: {
      'process.env': {},
    },
    build: {
      outDir: 'build',
    },
    plugins: [react({ jsxImportSource: '@emotion/react' })],
    resolve: {
      alias: {
        components: path.resolve(import.meta.dirname, './src/components'),
        config: path.resolve(import.meta.dirname, './src/config'),
        contexts: path.resolve(import.meta.dirname, './src/contexts'),
        helpers: path.resolve(import.meta.dirname, './src/helpers'),
        hooks: path.resolve(import.meta.dirname, './src/hooks'),
        locales: path.resolve(import.meta.dirname, './src/locales'),
        pages: path.resolve(import.meta.dirname, './src/pages'),
        propTypes: path.resolve(import.meta.dirname, './src/propTypes'),
        styles: path.resolve(import.meta.dirname, './src/styles'),
      },
    },
    server: {
      open: true,
      port: process.env.PORT || 3001,
    },
  };
});
