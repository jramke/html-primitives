#!/usr/bin/env node
// How much JavaScript each component is in a production build of a user's project, in bytes after
// gzip, measured on dist/. `pnpm sizes` prints it, and the docs site measures it when it is built
// (docs/astro.config.mjs).

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const root = new URL('../', import.meta.url);
const dist = name => JSON.stringify(fileURLToPath(new URL(`dist/${name}.js`, root)));

async function sizeOf(code) {
    const { output } = await build({
        configFile: false,
        logLevel: 'error',
        // not the mode of the build that asks, such as `astro dev`
        define: { 'process.env.NODE_ENV': '"production"' },
        plugins: [
            {
                name: 'entry',
                resolveId: id => (id === 'entry' ? '\0entry' : null),
                load: id => (id === '\0entry' ? code : null),
            },
        ],
        build: {
            write: false,
            minify: true,
            rolldownOptions: { input: 'entry', preserveEntrySignatures: 'strict' },
        },
    });
    return gzipSync(output.map(file => (file.type === 'chunk' ? file.code : '')).join('')).length;
}

/**
 * - `mountAll`: a page that only has components without a machine.
 * - `shared`: what every component brings, once per page. It is part of the numbers below.
 * - `components`: a page with that component alone, by the name of its module.
 */
export async function measureSizes() {
    const names = readdirSync(new URL('src/components', root));
    const mountAllOnly = `export { mountAll } from ${dist('index')};`;
    const [mountAll, shared, ...sizes] = await Promise.all([
        sizeOf(mountAllOnly),
        sizeOf(`export { mountAll, defineComponent } from ${dist('index')};`),
        ...names.map(name => sizeOf(`${mountAllOnly} export * from ${dist(name)};`)),
    ]);
    const components = Object.fromEntries(names.map((name, i) => [name, sizes[i]]));
    return { mountAll, shared, components };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const { components, ...rest } = await measureSizes();
    const rows = Object.entries(components).toSorted(([, a], [, b]) => a - b);
    for (const [name, size] of [...Object.entries(rest), ...rows]) {
        console.log(`${name.padEnd(18)} ${(size / 1000).toFixed(1).padStart(6)} kB`);
    }
}
