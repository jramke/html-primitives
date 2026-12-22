// A Vite plugin that puts contract.json where the server reads it. A server often has no
// node_modules, but it always gets what Vite built, and both come from the same version this way.

import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface HtmlPrimitivesOptions {
    /** Where to write the file, from the `root` of your Vite config: `'dist/contract.json'`. */
    contract: string;
}

/**
 * Copies `contract.json` to a path your server can read, when the dev server starts and after every
 * build.
 *
 * ```ts
 * export default defineConfig({ plugins: [htmlPrimitives({ contract: 'dist/contract.json' })] });
 * ```
 */
export function htmlPrimitives({ contract }: HtmlPrimitivesOptions) {
    let target = '';
    const copy = () => {
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(fileURLToPath(new URL('./contract.json', import.meta.url)), target);
    };
    // typed by its shape, so the package does not depend on Vite
    return {
        name: 'html-primitives',
        configResolved(config: { root: string }): void {
            target = resolve(config.root, contract);
        },
        configureServer: copy,
        // after the files are written: Vite empties its `outDir` before
        writeBundle: copy,
    };
}
