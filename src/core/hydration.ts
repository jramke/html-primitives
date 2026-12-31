import { BLOCK_SELECTOR, bucket, store, type Globals, type HydrationData } from './store';

/**
 * @internal
 *
 * Reads the hydration data blocks of the page into the store and removes them, so every block left
 * in the page is one that was not read yet. A page can have several: one in the head and one per
 * fragment that was loaded later.
 */
export function readHydrationDataBlocks(doc: Document = document): void {
    const { entries } = store();
    for (const block of doc.querySelectorAll<HTMLScriptElement>(BLOCK_SELECTOR)) {
        // removed first, so a block that does not parse is not read again with every later change
        block.remove();
        let data: Partial<HydrationData>;
        try {
            data = JSON.parse(block.textContent || '{}');
        } catch (error) {
            console.error('[html-primitives] A hydration data block is no valid JSON.', error);
            continue;
        }
        for (const [name, instances] of Object.entries(data.components ?? {})) {
            Object.assign(bucket(entries, name), instances);
        }
        if (data.globals) store().globals = { ...store().globals, ...data.globals };
    }
}

/**
 * The values the server gave to every script of the page, see `Globals`. An empty object when there are
 * none. It is for the browser: on the server, a component has them as `this.globals`.
 *
 * ```ts
 * const { locale, currency = 'EUR' } = getGlobals();
 * ```
 */
export function getGlobals(): Globals {
    if (typeof document !== 'undefined') readHydrationDataBlocks();
    return store().globals;
}
