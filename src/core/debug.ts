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
 *
 * It also warns when an instance mounting changes how one of its parts looks - `hidden`,
 * `data-state`, `aria-expanded`, … - since the page showed it in another state until then: a
 * component without a paint function, markup that writes a state of its own, or props in the
 * browser that differ from the ones it was rendered with.
 *
 * Leave it out of production: it exposes the state of every instance to any script of the page.
 *
 * @example
 * ```ts
 * if (import.meta.env.DEV) debug();
 * ```
 */
export function debug(): void {
    readHydrationDataBlocks();
    store().debug = true;
    window.vanillaPrimitives = {
        get hydrationData() {
            return store().entries;
        },
        get instances() {
            return store().instances;
        },
    };
}
