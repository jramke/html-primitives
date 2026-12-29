import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
    integrations: [mdx()],
    redirects: { '/api': '/api/browser' },
    markdown: {
        shikiConfig: { theme: 'github-light' },
    },
    vite: {
        plugins: [tailwindcss()],
    },
});
