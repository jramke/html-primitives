import { readdirSync } from 'node:fs';
import { defineConfig } from 'tsdown';

const components = readdirSync('src/components');

export default defineConfig([
    // The entries of the package, served by the `./*` export: `@croquis/ui/tabs` is
    // src/components/tabs/tabs.ts, so a new component needs no entry here.
    {
        entry: {
            index: 'src/index.ts',
            ssr: 'src/ssr.ts',
            paint: 'src/paint.ts',
            ...Object.fromEntries(
                components.map(name => [name, `src/components/${name}/${name}.ts`])
            ),
        },
        platform: 'neutral',
        dts: true,
        outDir: 'dist',
        clean: true,
    },
    // dist/build.js: buildPaintFragments(), for Node, with rolldown of the project that uses it
    {
        entry: { build: 'src/build.ts' },
        platform: 'node',
        dts: true,
        outDir: 'dist',
        clean: false,
        deps: { neverBundle: ['rolldown', /^rolldown\//] },
        outputOptions: { entryFileNames: '[name].js' },
    },
    // dist/paint.iife.js: every paint function in one classic script, for a page without a
    // collector. A collector joins only what a page needs from dist/paint/fragments.json instead.
    {
        entry: { paint: 'src/paint/auto.ts' },
        format: 'iife',
        platform: 'browser',
        dts: false,
        minify: true,
        outDir: 'dist',
        clean: false,
    },
]);
