import { defineConfig } from 'tsdown';

// Every file directly in src/ is a public entry, served by the `./*` export: a new component needs no entry here.
export default defineConfig({
    entry: ['src/*.ts'],
    platform: 'neutral',
    dts: true,
    outDir: 'dist',
    clean: true,
});
