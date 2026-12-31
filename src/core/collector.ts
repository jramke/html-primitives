import { assertComponentName, markerName } from './kebab';
import type { HydrationEntryOf } from './hydration-props';
import type { HydrationData } from './store';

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
    /** Registers an instance. A name in `HydrationProps` takes the props it has there. */
    add<K extends string>(name: K, entry: HydrationEntryOf<K>): void;
    /**
     * The hydration data block: a `<script type="application/json">` the client reads. Empty when
     * nothing was collected. Put it anywhere in the page, the head is the usual place.
     */
    toScript(): string;
}

/** Creates a collector, see `Collector`. */
export function createCollector(): Collector {
    let count = 0;
    let written = false;
    // its own segment in every id it makes, so the block of a fragment rendered by another collector
    // cannot overwrite an entry of the page when the client merges the blocks
    const seed = Math.random().toString(36).slice(2, 6);
    const data: HydrationData = { components: {} };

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
                console.warn(
                    `[html-primitives] Two ${name} instances have the id "${entry.props.id}". Ids must be unique within a page.`
                );
            }
            instances[entry.props.id] = entry;
        },
        toScript() {
            written = true;
            if (Object.keys(data.components).length === 0) return '';
            // `<` escaped, so a prop can never close the script element or open a comment
            const json = JSON.stringify(data).replaceAll('<', '\\u003c');
            return `<script type="application/json" data-html-primitives>${json}</script>`;
        },
    };
}
