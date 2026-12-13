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
        // the paint fragments of the library: the collector joins what a page needs
        { from: 'node_modules/vanilla-primitives/dist/paint', to: 'dist' },
    ],
});
