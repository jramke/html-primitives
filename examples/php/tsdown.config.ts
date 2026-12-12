import { defineConfig } from 'tsdown';

// One file for the browser, Zag included: the page loads it with a plain <script type="module">.
export default defineConfig({
    entry: ['main.ts'],
    platform: 'browser',
    outDir: 'dist',
    dts: false,
    minify: true,
    deps: { alwaysBundle: [/.*/] },
});
