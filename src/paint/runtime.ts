import { toKebabCase } from '../core/kebab';
import type { HydrationData, HydrationEntry } from '../core/store';

/** What a paint function gets for one instance. */
export interface PaintContext {
    /** The props the server rendered the instance with. */
    props: Record<string, any>;
    /** The other getter arguments of its items, by value. */
    items: Record<string, Record<string, any>>;
    /** Every element of `part` that belongs to the instance, of the markup that just arrived. */
    parts(part: string): HTMLElement[];
    /** Every element of `part` that belongs to the instance, in the document so far. */
    all(part: string): HTMLElement[];
    /** The `data-value` of an element, its own or the one of the closest part of the instance around it. */
    key(el: Element): string | null;
}

/**
 * Writes the initial state of a component before it is painted: what shows and what does not.
 * `attributes` are the attributes it writes, which the tests hold against the ones Zag writes.
 */
export interface Paint {
    /** The attributes it writes, on any part. */
    attributes: string[];
    /** The style properties it writes, by part. */
    styles?: Record<string, string[]>;
    /** The parts whose text it writes. */
    texts?: string[];
    /** The state from the props. Skipped for an instance a server rendered with state. */
    paint(context: PaintContext): void;
    /**
     * What only the browser knows: a measured position, an image that loaded. Runs after `paint`,
     * for an instance a server rendered with state too, and again as more of its parts arrive:
     * its `parts()` are all of them in the document so far.
     */
    browser?(context: PaintContext): void;
}

// the state, unless the server getters wrote it, then what only the browser knows
function run(
    paint: Paint,
    entry: HydrationEntry,
    arrived: () => PaintContext,
    all: () => PaintContext
): void {
    if (entry.stencil) return;
    if (!entry.ssr) paint.paint(arrived());
    paint.browser?.(all());
}

/** Sets the text of an element, its `data-placeholder` while the text is empty. */
export function text(el: Element, value: string): void {
    const next = value || el.getAttribute('data-placeholder') || '';
    if (el.textContent !== next) el.textContent = next;
}

/** Sets an attribute to a value, to the bare attribute (`true`), or removes it (`false`). */
export function set(el: Element, name: string, value: string | boolean): void {
    if (value === false) el.removeAttribute(name);
    else el.setAttribute(name, value === true ? '' : value);
}

const BLOCKS = 'script[type="application/json"][data-vanilla-primitives]';

// the blocks stay: the components read and remove them when they mount
function readBlocks(doc: Document, data: HydrationData['components']) {
    for (const block of doc.querySelectorAll(BLOCKS)) {
        try {
            const { components = {} } = JSON.parse(
                block.textContent || '{}'
            ) as Partial<HydrationData>;
            for (const [name, instances] of Object.entries(components)) {
                data[name] = { ...data[name], ...instances };
            }
        } catch {
            // the components report a block that does not parse
        }
    }
}

// `arrived`: the elements of the instance that just arrived; without, every part in the document
function context(
    doc: Document,
    name: string,
    id: string,
    entry: HydrationEntry,
    arrived?: Element[]
): PaintContext {
    const prefix = `data-${toKebabCase(name)}-`;
    const isPart = (el: Element) =>
        el
            .getAttributeNames()
            .some(attr => attr.startsWith(prefix) && el.getAttribute(attr) === id);
    const all = (part: string) =>
        Array.from(
            doc.querySelectorAll<HTMLElement>(`[${prefix}${toKebabCase(part)}="${CSS.escape(id)}"]`)
        );
    return {
        props: entry.props,
        items: entry.items ?? {},
        parts: part => {
            if (!arrived) return all(part);
            const attr = `${prefix}${toKebabCase(part)}`;
            return arrived.filter(el => el.getAttribute(attr) === id) as HTMLElement[];
        },
        all,
        key: el => {
            for (let node: Element | null = el; node; node = node.parentElement) {
                if (node.hasAttribute('data-value') && (node === el || isPart(node))) {
                    return node.getAttribute('data-value');
                }
            }
            return null;
        },
    };
}

/**
 * Paints every instance in the page that has a paint function and hydration data, once.
 *
 * @param paints - The paint functions, by component name.
 * @param doc - The document.
 */
export function paintPage(paints: Record<string, Paint>, doc: Document = document): void {
    const data: HydrationData['components'] = {};
    readBlocks(doc, data);
    for (const [name, instances] of Object.entries(data)) {
        const paint = paints[name];
        if (!paint) continue;
        for (const [id, entry] of Object.entries(instances)) {
            const all = () => context(doc, name, id, entry);
            run(paint, entry, all, all);
        }
    }
}

/**
 * Paints each component the moment the parser adds its markup, before the browser paints it,
 * until the page is parsed and the components mount. Load it as a classic script in the head,
 * after the hydration data, or inline it there.
 *
 * @param paints - The paint functions, by component name. One added to it later paints from then on.
 */
export function startPainting(paints: Record<string, Paint>): void {
    const doc = document;
    const data: HydrationData['components'] = {};
    readBlocks(doc, data);
    // read again when a paint function was added, by a snippet that ran later
    let prefixes: Array<readonly [string, string]> = [];
    const syncPrefixes = () => {
        if (prefixes.length === Object.keys(paints).length) return;
        prefixes = Object.keys(paints).map(name => [name, `data-${toKebabCase(name)}-`] as const);
    };

    // files an element under every instance it is a part of
    const instancesOf = (el: Element, found: Map<string, Element[]>) => {
        for (const attr of el.getAttributeNames()) {
            for (const [name, prefix] of prefixes) {
                const id = el.getAttribute(attr)!;
                const entry = data[name]?.[id];
                // the server getters wrote its state already, and nothing needs the browser
                if (!attr.startsWith(prefix) || !entry || (entry.ssr && !paints[name].browser)) {
                    continue;
                }
                const key = `${name}\n${id}`;
                const elements = found.get(key);
                if (!elements) found.set(key, [el]);
                else if (elements.at(-1) !== el) elements.push(el);
            }
        }
    };

    const observer = new MutationObserver(records => {
        syncPrefixes();
        const found = new Map<string, Element[]>();
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (!(node instanceof Element)) continue;
                if (node.matches(BLOCKS)) readBlocks(doc, data);
                instancesOf(node, found);
                node.querySelectorAll('*').forEach(el => instancesOf(el, found));
            }
        }
        // only what arrived: a paint function sets each element from the props alone, so the
        // parts painted with an earlier batch stay as they are
        for (const [key, elements] of found) {
            const [name, id] = key.split('\n');
            const entry = data[name][id];
            run(
                paints[name],
                entry,
                () => context(doc, name, id, entry, elements),
                () => context(doc, name, id, entry)
            );
        }
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
    // parsed: the components mount now and own their attributes
    doc.addEventListener('DOMContentLoaded', () => observer.disconnect(), { once: true });
}
