import { composePaint, paintPlan, type PaintFragments } from '../paint/compose';
import { assertComponentName, markerName } from './kebab';
import type { HydrationData, HydrationEntry } from './store';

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
    /**
     * The paint script of what was collected: the runtime and the paint functions of these
     * components, each shared piece once, or only what the browser measures for an instance the
     * server getters rendered. Code without the `<script>` element, so you can give it the
     * `nonce` of your CSP. Empty when nothing needs painting.
     *
     * @param fragments - The contents of `@croquis/ui/paint/fragments.json`, or that and the
     *   fragments of your own components from `buildPaintFragments()`: `[packageFragments, yours]`.
     */
    paintScript(fragments: PaintFragments | PaintFragments[]): string;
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
                    `[croquis] Two ${name} instances have the id "${entry.props.id}". Ids must be unique within a page.`
                );
            }
            instances[entry.props.id] = entry;
        },
        toScript() {
            written = true;
            if (Object.keys(data.components).length === 0) return '';
            // `<` escaped, so a prop can never close the script element or open a comment
            const json = JSON.stringify(data).replaceAll('<', '\\u003c');
            return `<script type="application/json" data-croquis>${json}</script>`;
        },
        paintScript: fragments => composePaint(fragments, paintPlan(data)),
    };
}
