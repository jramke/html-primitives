// A Vite plugin that writes contract.json where the server reads it, with the components of the
// project. A server often has no node_modules, but it always gets what Vite built, and the script and
// the contract come from the same version this way.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { ResolvedConfig, ViteDevServer } from 'vite';
import type { Contract } from './contract';
import { componentFiles, ownComponents } from './core/own-components';

export interface HtmlPrimitivesOptions {
    /** Where to write the file, from the `root` of your Vite config: `'dist/contract.json'`. */
    contract: string;
    /**
     * The files of your own components, as glob patterns from the `root`:
     * `'components/**\/*.ts'`. The classes from `defineComponent()` they export are added to the file.
     */
    components?: string | string[];
}

/**
 * Writes `contract.json` to a path your server can read, when the dev server starts and after every
 * build: the components of the package and your own. The dev server writes it again when one of
 * yours changes.
 *
 * ```ts
 * export default defineConfig({
 *     plugins: [htmlPrimitives({ contract: 'dist/contract.json', components: 'components/**\/*.ts' })],
 * });
 * ```
 */
export function htmlPrimitives({ contract, components }: HtmlPrimitivesOptions) {
    let config: ResolvedConfig;
    // the component files and what they import
    let files = new Set<string>();

    async function write(): Promise<void> {
        let json = readFileSync(new URL('./contract.json', import.meta.url), 'utf8');
        if (components) {
            const own = await ownComponents(components, config);
            files = own.files;
            const all: Contract = JSON.parse(json);
            // yours last: a `slider` of your own is the one your page mounts
            Object.assign(all.components, own.components);
            json = JSON.stringify(all, null, 2) + '\n';
        }
        const target = resolve(config.root, contract);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, json);
    }

    return {
        name: 'html-primitives',
        configResolved(resolved: ResolvedConfig): void {
            config = resolved;
        },
        async configureServer({ watcher }: ViteDevServer): Promise<void> {
            // a component with an error in it must not stop the dev server: the last contract stays
            let failed = false;
            const update = () =>
                write().then(
                    () => void (failed = false),
                    (error: Error) => {
                        failed = true;
                        config.logger.error(error.message);
                    }
                );
            await update();
            if (!components) return;
            let queue = Promise.resolve();
            watcher.on('all', (_event, path) => {
                const file = resolve(path);
                if (!/\.[cm]?[jt]sx?$/.test(file)) return;
                // the error can be in a file it imports, which nobody knows yet
                const concerns =
                    failed ||
                    files.has(file) ||
                    componentFiles(components, config.root).includes(file);
                if (concerns) queue = queue.then(update);
            });
        },
        // after the files are written: Vite empties its `outDir` before
        writeBundle: write,
    };
}
