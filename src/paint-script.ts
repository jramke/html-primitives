import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Collector } from './core/collector';

/** Where `paintScript()` reads the snippets from. */
export interface PaintScriptOptions {
    /** The folder of the snippets: `dist/paint` of this package by default. */
    dir?: string | URL;
}

/**
 * The paint step of a page, for the head after `collector.toScript()`: the runtime and the snippet of
 * every component the page renders without state, inlined in one `<script>`. A component without a
 * paint function, or with every instance rendered by `ssr()`, adds nothing, and a page without one
 * to paint gets an empty string. Node only: it reads the snippets from the disk.
 *
 * @param collector - The collector of the page, once the page rendered.
 * @param options - Where the snippets are.
 */
export function paintScript(collector: Collector, options: PaintScriptOptions = {}): string {
    const dir = options.dir ?? new URL('./paint/', import.meta.url);
    const path = dir instanceof URL ? fileURLToPath(dir) : dir;
    const names = Object.entries(collector.data.components)
        .filter(([, instances]) =>
            Object.values(instances).some(entry => !entry.ssr && !entry.stencil)
        )
        .map(([name]) => name);

    // a component without a paint function has no snippet
    const snippets = names.flatMap(name => {
        try {
            return [readFileSync(join(path, `${name}.js`), 'utf8')];
        } catch {
            return [];
        }
    });
    if (snippets.length === 0) return '';

    const code = [readFileSync(join(path, 'runtime.js'), 'utf8'), ...snippets].join('\n');
    // no snippet can close the script element
    return `<script>${code.replaceAll('</script', '<\\/script')}</script>`;
}
