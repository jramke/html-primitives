import { readdirSync } from 'node:fs';
import { defineConfig, type UserConfig } from 'tsdown';

// a classic script for the head, minified, with nothing to import
const classic = (name: string, entry: string, outDir: string): UserConfig => ({
    entry: { [name]: entry },
    format: 'iife',
    platform: 'browser',
    dts: false,
    minify: true,
    outDir,
    clean: false,
    outputOptions: { entryFileNames: '[name].js' },
});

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
    // dist/paint.iife.js: every paint function in one file
    { ...classic('paint', 'src/paint/auto.ts', 'dist'), outputOptions: undefined },
    // dist/paint/runtime.js and one dist/paint/<component>.js per paint function
    ...readdirSync('src/paint/snippets').map(file =>
        classic(file.replace(/\.ts$/, ''), `src/paint/snippets/${file}`, 'dist/paint')
    ),
]);
