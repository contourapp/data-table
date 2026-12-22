import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react(),
    babel({
      presets: [reactCompilerPreset({ target: '19' })],
      exclude: [/node_modules/, /\/dist\//],
    }),
  ],
  resolve: {
    // Linked packages must share React and provider contexts.
    dedupe: [
      'react',
      'react-dom',
      '@mantine/core',
      '@mantine/dates',
      '@mantine/hooks',
      '@tanstack/react-table',
      '@tanstack/react-virtual',
    ],
  },
});
