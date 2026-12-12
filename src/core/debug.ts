import type { Component } from './component';
import { readHydrationDataBlocks } from './hydration';
import { store, type HydrationEntry } from './store';

/** What `debug()` puts on `window.vanillaPrimitives`: live, so later data shows up too. */
export interface DebugView {
    /** The hydration data read so far, by component name and id. */
    readonly hydrationData: Record<string, Record<string, HydrationEntry>>;
    /** The mounted instances, by component name and id. */
    readonly instances: Record<string, Record<string, Component<any, any>>>;
}

declare global {
    interface Window {
        /** Set by `debug()`. */
        vanillaPrimitives?: DebugView;
    }
}

/**
 * Puts the hydration data and the mounted instances on `window.vanillaPrimitives`, to look at them
 * in the console. The blocks are removed from the page once read, so this is where the data is.
 * Leave it out of production: it exposes the state of every instance to any script of the page.
 *
 * @example
 * ```ts
 * if (import.meta.env.DEV) debug();
 * ```
 */
export function debug(): void {
    readHydrationDataBlocks();
    window.vanillaPrimitives = {
        get hydrationData() {
            return store().entries;
        },
        get instances() {
            return store().instances;
        },
    };
}
