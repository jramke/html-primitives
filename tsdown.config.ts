import { readdirSync } from 'node:fs';
import { defineConfig } from 'tsdown';

const components = readdirSync('src/components');

export default defineConfig([
    // The entries of the package, served by the `./*` export: `html-primitives/tabs` is
    // src/components/tabs/tabs.ts, so a new component needs no entry here.
    {
        entry: {
            index: 'src/index.ts',
            ssr: 'src/ssr.ts',
            ...Object.fromEntries(
                components.map(name => [name, `src/components/${name}/${name}.ts`])
            ),
        },
        platform: 'neutral',
        dts: true,
        outDir: 'dist',
        clean: true,
    },
    // dist/measure.iife.js: one classic script, to put inline into the head
    {
        entry: { measure: 'src/measure/index.ts' },
        format: 'iife',
        platform: 'browser',
        dts: false,
        minify: true,
        outDir: 'dist',
        clean: false,
    },
]);
