import { defineConfig } from 'tsdown';

export default defineConfig([
    // Every file directly in src/ is a public entry, served by the `./*` export: a new component
    // needs no entry here.
    {
        entry: ['src/*.ts'],
        platform: 'neutral',
        dts: true,
        outDir: 'dist',
        clean: true,
    },
    // dist/paint.iife.js: every paint function as one classic script for the head, no build step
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
