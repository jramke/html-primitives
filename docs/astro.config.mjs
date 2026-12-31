import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { measureSizes } from '../scripts/sizes.mjs';

/** `virtual:sizes`: how much JavaScript each component is, measured on the build of the package. */
const sizes = {
    name: 'sizes',
    resolveId: id => (id === 'virtual:sizes' ? '\0virtual:sizes' : null),
    load: async id =>
        id === '\0virtual:sizes' ? `export default ${JSON.stringify(await measureSizes())}` : null,
};

export default defineConfig({
    integrations: [mdx()],
    redirects: { '/api': '/api/browser' },
    markdown: {
        shikiConfig: { theme: 'github-light' },
    },
    vite: {
        plugins: [tailwindcss(), sizes],
    },
});
