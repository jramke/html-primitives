import { markerName, toKebabCase } from '../core/kebab';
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

/** Writes the initial state of a component before it is painted: what shows and what does not. */
export interface Paint {
    /** The state from the props. Skipped for an instance a server rendered with state. */
    paint(context: PaintContext): void;
    /**
     * What only the browser knows: a measured position, an image that loaded. Runs after `paint`,
     * for an instance a server rendered with state too, and again as more of its parts arrive:
     * its `parts()` are all of them in the document so far.
     */
    browser?(context: PaintContext): void;
    /**
     * For a component that holds controls, such as a Field: the props a control inside its root
     * takes where it sets none itself, as the mounted component gives them, see `FieldContext`.
     */
    provides?(props: Record<string, any>, control: Record<string, any>): Record<string, any>;
    /** For a component with a `control` part: it takes props from the closest `provides` around it. */
    control?: boolean;
}

// the root of every painted component that provides, and what a control inside it takes
const providers = new WeakMap<Element, (control: Record<string, any>) => Record<string, any>>();

function inherit(props: Record<string, any>, el: Element | undefined): Record<string, any> {
    for (let node = el?.parentElement; node; node = node.parentElement) {
        const provides = providers.get(node);
        if (!provides) continue;
        const merged = { ...props };
        for (const [key, value] of Object.entries(provides(props))) merged[key] ??= value;
        return merged;
    }
    return props;
}

// paints one instance, and files its root when it provides
function paintOne(paint: Paint, entry: HydrationEntry, ctx: PaintContext): void {
    if (!entry.ssr) paint.paint(ctx);
    if (paint.provides) {
        for (const el of ctx.parts('root')) {
            providers.set(el, control => paint.provides!(ctx.props, control));
        }
    }
}

/**
 * What a paint function writes, which the tests hold against what Zag writes. Exported as `checks`
 * next to `paint`, so it never ships to the browser.
 */
export interface PaintChecks {
    /** The attributes it writes, on any part. */
    attributes: string[];
    /** The style properties it writes, by part. */
    styles?: Record<string, string[]>;
    /** The parts whose text it writes. */
    texts?: string[];
}

// the state, unless the server getters wrote it, then what only the browser knows
function run(
    paint: Paint,
    entry: HydrationEntry,
    arrived: () => PaintContext,
    all: () => PaintContext
): void {
    if (entry.stencil) return;
    paintOne(paint, entry, arrived());
    paint.browser?.(all());
}

/** Sets the text of an element, its `data-placeholder` while the text is empty. */
export function text(el: Element, value: string): void {
    const next = value || el.getAttribute('data-placeholder') || '';
    if (el.textContent !== next) el.textContent = next;
}

/**
 * Sets an attribute as Zag's spreadProps does: `null` removes it, an `aria-*` boolean is written as
 * `"true"` or `"false"`, any other boolean toggles the bare attribute.
 */
export function set(el: Element, name: string, value: string | boolean | null): void {
    if (value === null) el.removeAttribute(name);
    else if (typeof value === 'boolean' && name.startsWith('aria-'))
        el.setAttribute(name, String(value));
    else if (value === false) el.removeAttribute(name);
    else el.setAttribute(name, value === true ? '' : value);
}

/** `open` or `closed`. */
export const state = (open: boolean) => (open ? 'open' : 'closed');

const BLOCKS = 'script[type="application/json"][data-croquis]';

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
    arrived?: Element[],
    control?: boolean
): PaintContext {
    const prefix = `data-${markerName(name)}-`;
    const isPart = (el: Element) =>
        el
            .getAttributeNames()
            .some(attr => attr.startsWith(prefix) && el.getAttribute(attr) === id);
    const filter = (elements: Element[], part: string) => {
        const attr = `${prefix}${toKebabCase(part)}`;
        return elements.filter(el => el.getAttribute(attr) === id) as HTMLElement[];
    };
    // a query, so it finds what the paint function added itself
    const all = (part: string) =>
        Array.from(
            doc.querySelectorAll<HTMLElement>(`[${prefix}${toKebabCase(part)}="${CSS.escape(id)}"]`)
        );
    return {
        props: control && arrived ? inherit(entry.props, arrived[0]) : entry.props,
        items: entry.items ?? {},
        parts: part => (arrived ? filter(arrived, part) : all(part)),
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

// Files an element under every instance it is a part of: one pass over the elements, however many
// instances the page has. `missing` reads the blocks again when a marker names an instance not
// read yet, as when its block arrived in pieces.
function filer(
    paints: Record<string, Paint>,
    data: HydrationData['components'],
    missing?: () => void
) {
    const prefixes = Object.keys(paints).map(name => [name, `data-${markerName(name)}-`] as const);
    return (el: Element, found: Map<string, Element[]>) => {
        for (const attr of el.getAttributeNames()) {
            if (!attr.startsWith('data-')) continue;
            for (const [name, prefix] of prefixes) {
                if (!attr.startsWith(prefix)) continue;
                const id = el.getAttribute(attr)!;
                if (!data[name]?.[id]) missing?.();
                const entry = data[name]?.[id];
                // the server getters wrote its state already, and nothing needs the browser
                if (!entry || entry.stencil || (entry.ssr && !paints[name].browser)) continue;
                const key = `${name}\n${id}`;
                const elements = found.get(key);
                if (!elements) found.set(key, [el]);
                else if (elements.at(-1) !== el) elements.push(el);
            }
        }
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
    const file = filer(paints, data);
    const found = new Map<string, Element[]>();
    for (const el of doc.querySelectorAll('*')) file(el, found);
    for (const [key, elements] of found) {
        const [name, id] = key.split('\n');
        const entry = data[name][id];
        // every part of the instance: the browser step gets them all as well
        const ctx = () => context(doc, name, id, entry, elements, paints[name].control);
        run(paints[name], entry, ctx, ctx);
    }
}

/**
 * Paints each component the moment the parser adds its markup, before the browser paints it,
 * until the page is parsed and the components mount. Load it as a classic script in the head,
 * after the hydration data, or inline it there.
 *
 * @param paints - The paint functions, by component name, also `window.croquisPaint`: one
 *   added to it later paints what arrives from then on.
 */
export function startPainting(paints: Record<string, Paint>): void {
    const doc = document;
    // a paint function of your own joins in a script after this one
    (window as { croquisPaint?: Record<string, Paint> }).croquisPaint = paints;
    const data: HydrationData['components'] = {};
    readBlocks(doc, data);
    // read again when a paint function was added, by a snippet that ran later
    let file = filer(paints, data);
    let names = 0;
    let reread = false;
    const missing = () => {
        if (reread) return;
        reread = true;
        readBlocks(doc, data);
    };

    // What only the browser knows, once per frame: rAF runs before the frame is painted, and the
    // layout of the frame is measured once, not for every batch the parser adds.
    const measured = new Set<string>();
    let frame = 0;
    const pending = new Set<string>();
    // a mounted instance belongs to its component, which measures for itself
    const mounted = (name: string, id: string) =>
        Boolean((globalThis as any)[Symbol.for('croquis')]?.instances?.[name]?.[id]);
    const measure = (keys: Iterable<string>) => {
        for (const key of keys) {
            const [name, id] = key.split('\n');
            const entry = data[name]?.[id];
            if (entry && !mounted(name, id)) paints[name].browser?.(context(doc, name, id, entry));
        }
    };
    const flush = () => {
        frame = 0;
        measure(pending);
        pending.clear();
    };

    const observer = new MutationObserver(records => {
        if (names !== Object.keys(paints).length) {
            names = Object.keys(paints).length;
            file = filer(paints, data, missing);
        }
        reread = false;
        const found = new Map<string, Element[]>();
        for (const record of records) {
            for (const node of record.addedNodes) {
                if (!(node instanceof Element)) continue;
                if (node.matches(BLOCKS)) readBlocks(doc, data);
                file(node, found);
                node.querySelectorAll('*').forEach(el => file(el, found));
            }
        }
        // only what arrived: a paint function sets each element from the props alone, so the
        // parts painted with an earlier batch stay as they are
        for (const [key, elements] of found) {
            const [name, id] = key.split('\n');
            const entry = data[name][id];
            paintOne(
                paints[name],
                entry,
                context(doc, name, id, entry, elements, paints[name].control)
            );
            if (paints[name].browser) {
                pending.add(key);
                measured.add(key);
            }
        }
        if (pending.size && !frame) frame = requestAnimationFrame(flush);
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
    // parsed: the components mount now and own their attributes
    doc.addEventListener('DOMContentLoaded', () => observer.disconnect(), { once: true });
    // a web font that swapped in changes what was measured
    doc.fonts?.ready.then(() => measure(measured));
}
