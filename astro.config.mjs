// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import mdx from '@astrojs/mdx';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
	site: 'https://quanelectrical.com',
	output: 'server',
	adapter: cloudflare({imageService:'passthrough',platformProxy:{enabled:true}}),
	integrations: [

		mdx(),
	],
	vite: {
		plugins: [tailwindcss()],
	},
});
