import type { Component } from './component';
import { snapshotParts, warnAboutChangedParts, warnAboutTemplates } from './first-paint-check';
import { readHydrationDataBlocks } from './hydration';
import { store, type Globals, type HydrationEntry } from './store';

/** What `debug()` puts on `window.htmlPrimitives`: live, so later data shows up too. */
export interface DebugView {
    /** The hydration data read so far, by component name and id. */
    readonly hydrationData: Record<string, Record<string, HydrationEntry>>;
    /** The globals of the page, see `getGlobals()`. */
    readonly globals: Globals;
    /** The mounted instances, by component name and id. */
    readonly instances: Record<string, Record<string, Component<any, any>>>;
}

declare global {
    interface Window {
        /** Set by `debug()`. */
        htmlPrimitives?: DebugView;
    }
}

/**
 * Puts the hydration data and the mounted instances on `window.htmlPrimitives`, to look at them
 * in the console. The blocks are removed from the page once read, so this is where the data is.
 *
 * It also warns when an instance mounting changes how one of its parts looks - `hidden`,
 * `data-state`, `aria-selected`, … - since the page showed it in another state until then: a template
 * that leaves out a state, or props in the browser that differ from the ones it was rendered with.
 *
 * It works on the server too, where `ssr()` and the collector then warn, for example about two
 * instances with the same id. It counts for the whole process there, not for one request.
 *
 * It turns itself on in development: when your bundler sets `process.env.NODE_ENV` to
 * `'development'`, as Vite and webpack do in their dev servers, the first `mountAll()` or `mount()`
 * calls it. `debug(false)` before them keeps it off. Without a bundler, call it yourself. A server
 * follows the `NODE_ENV` it runs with.
 *
 * It exposes the state of every instance to any script of the page: never call it in production.
 *
 * @param enabled - `false` turns it off.
 */
export function debug(enabled = true): void {
    if (!enabled) {
        store().debug = false;
        if (typeof window !== 'undefined') delete window.htmlPrimitives;
        return;
    }
    store().debug = { snapshotParts, warnAboutChangedParts, warnAboutTemplates };
    if (typeof document === 'undefined') return;
    readHydrationDataBlocks();
    window.htmlPrimitives = {
        get hydrationData() {
            return store().entries;
        },
        get globals() {
            return store().globals;
        },
        get instances() {
            return store().instances;
        },
    };
}

/** @internal Turns `debug()` on in development, unless it was turned on or off already. */
export function debugInDevelopment(): void {
    if (store().debug !== undefined) return;
    // Bundlers replace `process.env.NODE_ENV` with a string; without one, `process` does not exist.
    try {
        void process.env.NODE_ENV;
    } catch {
        return;
    }
    // not in the `try`, and compared right here: a bundler then drops `debug()` in production
    if (process.env.NODE_ENV === 'development') debug();
}
