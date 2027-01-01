import { assertJson } from './json';
import { assertComponentName, markerName } from './kebab';
import type { HydrationEntryOf } from './hydration-props';
import type { Globals, HydrationData } from './store';
import { warn } from './warn';

/**
 * Values for the server only, see `CollectorOptions.serverGlobals`. Name yours for TypeScript:
 *
 * ```ts
 * import type {} from 'html-primitives/ssr';
 *
 * declare module 'html-primitives/ssr' {
 *     interface ServerGlobals {
 *         user?: User;
 *     }
 * }
 * ```
 */
export interface ServerGlobals {
    [name: string]: unknown;
}

/**
 * Collects the hydration data of one page, or one fragment, while it renders. Create one per
 * request or fragment.
 */
export interface Collector {
    /** All globals of the page, those for the server only included, for your templates. */
    readonly globals: Globals & ServerGlobals;
    /** What was collected so far, all of which ends up in the page. */
    readonly data: HydrationData;
    /** @internal Whether `toScript()` ran: what is collected afterwards is not in its block. */
    readonly written: boolean;
    /** An id for an instance rendered without one, unique within the page, e.g. `tabs-k3f91`. */
    nextId(name: string): string;
    /** Registers an instance. A name in `HydrationProps` takes the props it has there. */
    add<K extends string>(name: K, entry: HydrationEntryOf<K>): void;
    /**
     * The hydration data block: a `<script type="application/json">` the client reads. Empty when
     * nothing was collected. Put it anywhere in the page, the head is the usual place.
     */
    toScript(): string;
}

/** The options of `createCollector()`. */
export interface CollectorOptions {
    /**
     * Values for every script of the page, which `getGlobals()` returns in the browser. `locale` and
     * `dir` are the default of every component rendered with this collector, see `Globals`.
     */
    globals?: Globals;
    /**
     * Values that stay on the server, such as the user or a database connection: `collector.globals` has
     * them, the page does not. They can be anything, not only JSON.
     */
    serverGlobals?: ServerGlobals;
}

/** Creates a collector, see `Collector`. */
export function createCollector({ globals, serverGlobals }: CollectorOptions = {}): Collector {
    for (const [name, value] of Object.entries(globals ?? {})) assertJson(value, name, 'global');
    for (const name of Object.keys(serverGlobals ?? {})) {
        // the browser would start with another value than the server rendered
        if (name === 'locale' || name === 'dir' || Object.hasOwn(globals ?? {}, name)) {
            throw new Error(
                `[html-primitives] The global \`${name}\` is in \`serverGlobals\`, but the browser needs it too. Put it in \`globals\` only.`
            );
        }
    }
    let count = 0;
    let written = false;
    // its own segment in every id it makes, so the block of a fragment rendered by another collector
    // cannot overwrite an entry of the page when the client merges the blocks
    const seed = Math.random().toString(36).slice(2, 6);
    const data: HydrationData = { components: {}, ...(globals && { globals }) };

    return {
        globals: { ...serverGlobals, ...globals },
        data,
        get written() {
            return written;
        },
        nextId: name => `${markerName(name)}-${seed}${++count}`,
        add(name, entry) {
            assertComponentName(name);
            const instances = (data.components[name] ??= {});
            if (Object.hasOwn(instances, entry.props.id)) {
                warn(
                    `Two ${name} instances have the id "${entry.props.id}". Ids must be unique within a page.`
                );
            }
            instances[entry.props.id] = entry;
        },
        toScript() {
            written = true;
            if (Object.keys(data.components).length === 0 && !globals) return '';
            // `<` escaped, so a prop can never close the script element or open a comment
            const json = JSON.stringify(data).replaceAll('<', '\\u003c');
            return `<script type="application/json" data-html-primitives>${json}</script>`;
        },
    };
}
