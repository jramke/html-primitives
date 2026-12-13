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
 * It turns itself on in development: when your bundler sets `process.env.NODE_ENV` to
 * `'development'`, as Vite and webpack do in their dev servers, the first `mountAll()` or `mount()`
 * calls it. `debug(false)` before them keeps it off. Without a bundler, call it yourself.
 *
 * It exposes the state of every instance to any script of the page: never call it in production.
 *
 * @param enabled - `false` turns it off.
 */
export function debug(enabled = true): void {
    if (!enabled) {
        store().debug = false;
        delete window.vanillaPrimitives;
        return;
    }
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

// Bundlers replace `process.env.NODE_ENV` with a string; without one, `process` does not exist.
function isDevelopment(): boolean {
    try {
        return process.env.NODE_ENV === 'development';
    } catch {
        return false;
    }
}

/** @internal Turns `debug()` on in development, unless it was turned on or off already. */
export function debugInDevelopment(): void {
    if (store().debug === undefined && isDevelopment()) debug();
}
