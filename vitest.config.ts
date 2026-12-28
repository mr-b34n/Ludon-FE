import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			include: ['src/**/*.{test,spec}.{ts,tsx}', 'api/**/*.{test,spec}.{js,ts}'],
			exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
			globals: true,
			passWithNoTests: true,
		},
	})
);
