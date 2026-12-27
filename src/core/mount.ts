import type { Component, ComponentOptions } from './component';
import { debugInDevelopment } from './debug';
import { readHydrationDataBlocks } from './hydration';
import { Markers } from './markers';
import { assertComponentName, markerPrefix } from './kebab';
import { instancesRenderedInside, observePage } from './observe';
import { snapshotParts, warnAboutChangedParts, warnAboutTemplates } from './first-paint-check';
import { clones } from './template';
import { bucket, own, store, type HydrationEntry, type MountRecord } from './store';

/** A component class: what `ssr()` and `defineComponent()` work with. */
export interface ComponentClass<C extends Component<any, any> = Component<any, any>> {
    new (props: any, options?: ComponentOptions): C;
    componentName: string;
}

/** What `mountAll()` and `mount()` hand their callback for one instance the server rendered. */
export interface MountData {
    /** The `id` of the instance. */
    id: string;
    /** The props the server rendered, `id` included. Add the ones only the client has, such as callbacks. */
    // `name`: a Field and a FieldArray require it, and the entry has what `ssr()` was given
    props: Record<string, any> & { id: string; name: any };
    /** `false` when the server rendered it with `autoMount: false`: only `mount()` mounts it. */
    autoMount: boolean;
    /**
     * The first element of a part of the instance, anywhere in the document or inside `parent`. It
     * takes any name: a callback knows its component only by its name.
     */
    part<T extends Element = HTMLElement>(name: string, parent?: ParentNode): T | null;
    /** Every element of a part of the instance, see `part()`. */
    parts<T extends Element = HTMLElement>(name: string, parent?: ParentNode): T[];
}

/**
 * Creates the instance of one hydration entry and returns it. A callback that returns nothing runs
 * once per entry.
 */
export type MountCallback<C extends Component<any, any> = Component<any, any>> = (
    data: MountData
) => C | void;

/** The `data-*` attribute names found in a piece of the page, and their elements, by value: an id for a part. */
type PartAttributes = Map<string, { names: string[]; elements: Element[] }>;

/**
 * Finds a mounted instance by its component name and id.
 *
 * @param name - The camelCase name of the component, e.g. `toggleGroup`.
 * @param id - The `id` the instance was rendered with.
 */
export function getInstance<C extends Component<any, any> = Component<any, any>>(
    name: string,
    id: string
): C | undefined {
    assertComponentName(name);
    return own(own(store().instances, name), id) as C | undefined;
}

/**
 * Mounts every instance of a component that the server rendered and that is not mounted yet, and
 * keeps doing so for markup added to the page later (HTML that a view transition, HTMX, Turbo or a
 * `fetch()` swapped in). An instance is destroyed once every element it rendered onto has left the
 * page, and mounts again when its markup comes back. Calling it again replaces the callback and
 * skips what is mounted.
 *
 * @param name - The camelCase name of the component, e.g. `toggleGroup`.
 * @param callback - Creates the instance of one hydration entry and returns it.
 *
 * @example
 * ```ts
 * mountAll('accordion', ({ props }) =>
 *     new Accordion({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
 * );
 * ```
 */
export function mountAll(name: string, callback: MountCallback): void {
    assertComponentName(name);
    debugInDevelopment();
    readHydrationDataBlocks();
    store().mounters[name] = callback;
    observePage();
    mountEntries(name, callback);
}

/**
 * Mounts one instance by its id, also one rendered with `autoMount: false`. It skips an instance
 * that is already mounted and returns that one without calling `callback`. As with `mountAll()`, the
 * instance is destroyed once every element it rendered onto has left the page. Call `mount()` again
 * when its markup comes back.
 *
 * @param name - The camelCase name of the component, e.g. `dialog`.
 * @param id - The `id` the instance was rendered with.
 * @param callback - As for `mountAll()`.
 * @returns The instance, or `undefined` if the page has no hydration data for `id`.
 */
export function mount<C extends Component<any, any>>(
    name: string,
    id: string,
    callback: MountCallback<C>
): C | undefined {
    const mounted = getInstance<C>(name, id);
    if (mounted && !destroyIfLeft(mounted)) return mounted;

    debugInDevelopment();
    readHydrationDataBlocks();
    observePage();
    const entry = own(own(store().entries, name), id);
    if (!entry) {
        console.warn(`[html-primitives] mount(): no hydration data for ${name} "${id}".`);
        return undefined;
    }
    if (entry.stencil) {
        console.warn(
            `[html-primitives] mount(): ${name} "${id}" is a stencil, mount a Template clone of it.`
        );
        return undefined;
    }
    return (mountEntry(name, id, entry, callback) as C | void) ?? undefined;
}

/**
 * The hydration data of a component, by instance id, or of one instance: read from the blocks of
 * the page. The record is the live one, an entry you add to it mounts like one from the server,
 * as for the components inside markup you clone.
 *
 * @param name - The name of the component, e.g. `tabs` or `ui:tabs`.
 * @param id - The id of one instance.
 */
export function getHydrationData(name: string): Record<string, HydrationEntry>;
export function getHydrationData(name: string, id: string): HydrationEntry | undefined;
export function getHydrationData(name: string, id?: string) {
    readHydrationDataBlocks();
    const entries = bucket(store().entries, name);
    return id === undefined ? entries : own(entries, id);
}

/**
 * Mounts the components inside `element` right away and reads the hydration data blocks that
 * arrived with them. `mountAll()` mounts them anyway, a microtask after the markup arrived, so call
 * it only when you need the instances on your next line.
 *
 * @param element - An element in the page that holds the new markup.
 */
export function mountWithin(element: Element): void {
    if (!element.isConnected) {
        console.warn('[html-primitives] mountWithin(): the element is not in the page.');
        return;
    }
    readHydrationDataBlocks();
    mountArrived([element]);
}

/** @internal Mounts the components whose parts are in `elements` or anything inside them. */
export function mountArrived(elements: Iterable<Element>): void {
    const parts: PartAttributes = new Map();
    for (const element of elements) {
        for (const el of [element, ...element.querySelectorAll('*')]) {
            for (const { name, value } of el.attributes) {
                if (!name.startsWith('data-')) continue;
                let found = parts.get(value);
                if (!found) parts.set(value, (found = { names: [], elements: [] }));
                found.names.push(name);
                if (found.elements.at(-1) !== el) found.elements.push(el);
            }
        }
    }
    if (parts.size === 0) return;

    for (const [name, callback] of Object.entries(store().mounters)) {
        // one component that throws leaves the others to mount
        try {
            mountEntries(name, callback, parts);
        } catch (error) {
            console.error(`[html-primitives] Mounting ${name} failed.`, error);
        }
    }
}

/**
 * Without `parts`, as `mountAll()` itself does: every entry that is not mounted and whose markup
 * did not leave the page. With `parts`, for markup that arrived: only the entries whose parts are
 * in it, since the data of markup that left the page stays.
 */
function mountEntries(name: string, callback: MountCallback, parts?: PartAttributes) {
    const { entries, instances, states, renderers } = store();
    const named = own(entries, name);
    if (!named) return;

    const mounted = bucket(instances, name);
    const prefix = markerPrefix(name);
    const ids = parts
        ? [...parts.keys()].filter(id => Object.hasOwn(named, id))
        : Object.keys(named);

    for (const id of ids) {
        const entry = named[id];
        if (entry.autoMount === false || entry.stencil) continue;

        if (parts) {
            // ponytail: a prefix match, so a part of `toggle-group` counts for a `toggle` of the
            // same id too; match the anatomy's part names if ids ever repeat across components
            const arrived = parts.get(id)!;
            if (!arrived.names.some(attr => attr.startsWith(prefix))) continue;
            const existing = own(mounted, id);
            if (existing) {
                if (!destroyIfLeft(existing)) {
                    // more parts of a mounted instance, such as markup the parser reaches after
                    // the instance mounted: they render now, not with its next state change. Not
                    // the parts its own render added, which would render again and again.
                    if (arrived.elements.some(el => !renderers.get(el)?.has(existing))) {
                        existing.refresh();
                    }
                    continue;
                }
            } else if (states.get(entry) === 'mounted') {
                continue;
            }
        } else if (Object.hasOwn(mounted, id) || states.has(entry)) {
            continue;
        }

        mountEntry(name, id, entry, callback);
    }
}

/**
 * The next page can have the id of an instance whose markup already left: the old instance goes
 * now, not a task later.
 */
function destroyIfLeft(instance: Component<any, any>): boolean {
    const record = store().records.get(instance);
    if (!record || !instance.isRenderedOnlyInside()) return false;
    destroyRecords([record], { forgetHydrationData: false });
    return true;
}

function mountEntry(name: string, id: string, entry: HydrationEntry, callback: MountCallback) {
    const { instances, states, records, debug } = store();
    // a clone of a template mounts before a frame shows it, with the stencil's ids until then
    const before = debug && !clones.has(entry) ? snapshotParts(name, id) : undefined;
    if (debug) warnAboutTemplates(name, id);
    const outer = store().mounting;
    store().mounting = name;
    let instance;
    const markers = new Markers(name, id);
    try {
        instance = callback({
            id,
            props: entry.props as MountData['props'],
            autoMount: entry.autoMount !== false,
            part: (part, parent) => markers.part(part, parent),
            parts: (part, parent) => markers.parts(part, parent),
        });
    } finally {
        store().mounting = outer;
    }
    states.set(entry, 'mounted');
    // what the next frame shows: after Zag's deferred first updates, such as a measured indicator
    if (before) {
        requestAnimationFrame(() => warnAboutChangedParts(name, id, before));
    }
    if (!instance) return;
    records.set(instance, { name, id, entry, instance });
    bucket(instances, name)[id] = instance;
    return instance;
}

/**
 * Destroys every mounted instance whose parts are all inside `root`, and forgets its hydration
 * data. `mountAll()` already does this for markup that leaves the page, so call it only when the
 * instances must be gone before your next line runs.
 *
 * @param root - The element that is about to be removed, or was just removed.
 */
export function destroyWithin(root: Element | Document): void {
    const element = root instanceof Document ? root.documentElement : root;
    destroyRecords(
        [...instancesRenderedInside([element])].filter(({ instance }) =>
            instance.isRenderedOnlyInside(element)
        ),
        // else the next mountAll() mounts it again, without any DOM
        { forgetHydrationData: true }
    );
}

/**
 * @internal
 *
 * Without `forgetHydrationData`, the hydration data stays and the entry is marked as left, so its
 * markup mounts again when it comes back and only then.
 */
export function destroyRecords(
    records: Iterable<MountRecord>,
    { forgetHydrationData }: { forgetHydrationData: boolean }
): void {
    const { instances, entries, states } = store();
    for (const { name, id, instance, entry } of records) {
        instance.destroy();
        // also when a subclass overrides destroy() without calling super.destroy()
        const named = own(instances, name);
        if (named && named[id] === instance) delete named[id];
        if (forgetHydrationData) delete own(entries, name)?.[id];
        else states.set(entry, 'left');
    }
}

/** @internal Stops tracking an instance, so `mount()` mounts its id again. */
export function forgetInstance(instance: Component<any, any>): void {
    const { records, states, instances } = store();
    const record = records.get(instance);
    if (!record) return;
    records.delete(instance);
    states.delete(record.entry);
    const named = own(instances, record.name);
    if (named && named[record.id] === instance) delete named[record.id];
}
