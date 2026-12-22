import { readdirSync } from 'node:fs';
import { defineConfig } from 'tsdown';

const components = readdirSync('src/components');

// The entries of the package, served by the `./*` export: `html-primitives/tabs` is
// src/components/tabs/tabs.ts, so a new component needs no entry here.
export default defineConfig({
    entry: {
        index: 'src/index.ts',
        ssr: 'src/ssr.ts',
        contract: 'src/contract.ts',
        vite: 'src/vite.ts',
        ...Object.fromEntries(components.map(name => [name, `src/components/${name}/${name}.ts`])),
    },
    platform: 'neutral',
    // only the Vite plugin runs in Node
    deps: { neverBundle: [/^node:/] },
    dts: true,
    outDir: 'dist',
    clean: true,
});
