import { assertJson } from './json';
import { assertComponentName, markerName } from './kebab';
import type { Globals, HydrationData, HydrationEntry } from './store';
import { warn } from './warn';

/**
 * Collects the hydration data of one page, or one fragment, while it renders. Create one per
 * request or fragment.
 */
export interface Collector {
    /** What was collected so far. */
    readonly data: HydrationData;
    /** @internal Whether `toScript()` ran: what is collected afterwards is not in its block. */
    readonly written: boolean;
    /** An id for an instance rendered without one, unique within the page, e.g. `tabs-k3f91`. */
    nextId(name: string): string;
    /** Registers an instance. */
    add(name: string, entry: HydrationEntry): void;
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
}

/** Creates a collector, see `Collector`. */
export function createCollector({ globals }: CollectorOptions = {}): Collector {
    for (const [name, value] of Object.entries(globals ?? {})) assertJson(value, name, 'global');
    let count = 0;
    let written = false;
    // its own segment in every id it makes, so the block of a fragment rendered by another collector
    // cannot overwrite an entry of the page when the client merges the blocks
    const seed = Math.random().toString(36).slice(2, 6);
    const data: HydrationData = { components: {}, ...(globals && { globals }) };

    return {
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
