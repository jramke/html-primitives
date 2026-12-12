import { defineConfig } from 'tsdown';

// One file for the browser, Zag included: the page loads it with a plain <script type="module">.
export default defineConfig({
    entry: ['main.ts'],
    platform: 'browser',
    outDir: 'dist',
    dts: false,
    minify: true,
    deps: { alwaysBundle: [/.*/] },
    // the styles all examples share, next to the script
    copy: [
        { from: '../shared/styles.css', to: 'dist' },
        // the paint script of the library, prebuilt: no build step needed for it
        { from: 'node_modules/vanilla-primitives/dist/paint.iife.js', to: 'dist' },
    ],
});
