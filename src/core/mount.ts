import type { Component } from './component';
import { debugInDevelopment } from './debug';
import { readHydrationDataBlocks } from './hydration';
import {
    nameOf,
    type ComponentClass,
    type HydrationEntryOf,
    type HydrationPropsOf,
} from './hydration-props';
import { Markers } from './markers';
import { assertComponentName, hasMarker, markerPrefix } from './kebab';
import {
    areOnlyInside,
    instancesRenderedInside,
    observePage,
    trackRenderedElement,
    untrackRenderedElement,
} from './observe';
import { clones } from './template';
import { bucket, own, store, type Follower, type HydrationEntry, type MountRecord } from './store';

/** What `mountAll()` and `mount()` hand their callback for one instance the server rendered. */
export interface MountData<Props = HydrationPropsOf<string>> {
    /** The `id` of the instance. */
    id: string;
    /** The props the server rendered, `id` included. Add the ones only the client has, such as callbacks. */
    props: Props;
    /** `false` when the server rendered it with `autoMount: false`: only `mount()` mounts it. */
    autoMount: boolean;
    /**
     * The first element of a part of the instance, anywhere in the document or inside `parent`.
     * Throws when there is none, `optionalPart()` is for a part that can be missing. It takes any
     * name: a callback knows its component only by its name.
     */
    part<T extends Element = HTMLElement>(name: string, parent?: ParentNode): T;
    /** The first element of a part of the instance, or `null` when there is none, see `part()`. */
    optionalPart<T extends Element = HTMLElement>(name: string, parent?: ParentNode): T | null;
    /** Every element of a part of the instance, see `part()`. */
    parts<T extends Element = HTMLElement>(name: string, parent?: ParentNode): T[];
    /** The CSS selector of a part of the instance, for `closest()` and `matches()`. */
    selector(name: string): string;
    /**
     * Aborts when the instance is destroyed, or for a callback that returns none, once all its parts
     * have left the page. Pass it to what outlives the markup, such as a listener on `window`.
     */
    signal: AbortSignal;
}

/**
 * Creates the instance of one hydration entry and returns it. A callback of plain code returns
 * nothing, and cleans up with the `signal`.
 */
export type MountCallback<
    C extends Component<any, any> = Component<any, any>,
    Props = HydrationPropsOf<string>,
> = (data: MountData<Props>) => C | void;

/** As `MountCallback`, for a class: the props are its own, and it has to return an instance. */
type ClassCallback<T extends ComponentClass> = (
    data: MountData<HydrationPropsOf<T>>
) => InstanceType<T>;

/** The callback of a class nobody passed one for. */
const callbackOf = (component: ComponentClass | string, callback?: unknown) =>
    (callback ??
        (({ props }: MountData) =>
            new (component as ComponentClass)(props).init())) as MountCallback;

/** The `data-*` attribute names found in a piece of the page, and their elements, by value: an id for a part. */
type PartAttributes = Map<string, { names: string[]; elements: Element[] }>;

/**
 * Stands in for the instance of a callback that returned none, so its markup is followed like that
 * of a component: by every element with a marker of its id.
 */
class PlainMount implements Follower {
    #elements = new Set<Element>();
    readonly #prefix: string;
    readonly #id: string;

    constructor(name: string, id: string) {
        this.#prefix = markerPrefix(name);
        this.#id = id;
        // ponytail: one walk over the page per callback without an instance; share it between the
        // entries of a mountAll() if a page ever has hundreds
        this.refresh(document.querySelectorAll('*'));
    }

    refresh(arrived: Iterable<Element>): void {
        // the removed items of a list, so the set does not grow for as long as the list is there
        for (const el of this.#elements) if (!el.isConnected) this.#forget(el);
        for (const el of arrived) {
            if (!hasMarker(el, this.#prefix, this.#id)) continue;
            this.#elements.add(el);
            trackRenderedElement(el, this);
        }
    }

    isRenderedOnlyInside(root?: Node): boolean {
        return areOnlyInside(this.#elements, root);
    }

    destroy(): void {
        for (const el of this.#elements) this.#forget(el);
        forgetInstance(this);
    }

    #forget(el: Element) {
        this.#elements.delete(el);
        untrackRenderedElement(el, this);
    }
}

/** What runs for an entry: its instance, or the stand-in for a callback that returned none. */
function running(name: string, id: string): Follower | undefined {
    const { instances, plain } = store();
    return own(own(instances, name), id) ?? own(own(plain, name), id);
}

/**
 * Finds a mounted instance by its component and id.
 *
 * @param component - The class, or the name it was mounted with, e.g. `toggleGroup`.
 * @param id - The `id` the instance was rendered with.
 */
export function getInstance<T extends ComponentClass>(
    component: T,
    id: string
): InstanceType<T> | undefined;
export function getInstance<C extends Component<any, any> = Component<any, any>>(
    component: string,
    id: string
): C | undefined;
export function getInstance(component: ComponentClass | string, id: string) {
    const name = nameOf(component);
    assertComponentName(name);
    return own(own(store().instances, name), id);
}

/**
 * Mounts every instance of a component that the server rendered and that is not mounted yet, and
 * keeps doing so for markup added to the page later (HTML that a view transition, HTMX, Turbo or a
 * `fetch()` swapped in). An instance is destroyed once every element it rendered onto has left the
 * page, and mounts again when its markup comes back. The same goes for a callback that returns no
 * instance: its `signal` aborts, and it runs again. Calling `mountAll()` again replaces the callback
 * and skips what is mounted. A callback that throws is reported like any uncaught error, and the other
 * instances still mount.
 *
 * @param component - The class, which is mounted under its `componentName`. Or a camelCase name, for
 * code without a class and for a component that is rendered under another name.
 * @param callback - Creates the instance of one hydration entry and returns it. A class needs it only for
 * what the server cannot pass, such as a function.
 *
 * @example
 * ```ts
 * mountAll(Tabs);
 * mountAll(Accordion, ({ props }) =>
 *     new Accordion({ ...props, onValueChange: ({ value }) => console.log(value) }).init()
 * );
 * ```
 */
export function mountAll<T extends ComponentClass>(component: T, callback?: ClassCallback<T>): void;
export function mountAll<K extends string>(
    component: K,
    callback: MountCallback<Component<any, any>, HydrationPropsOf<K>>
): void;
export function mountAll(component: ComponentClass | string, given?: unknown): void {
    const name = nameOf(component);
    const callback = callbackOf(component, given);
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
 * @param component - The class or the name, as for `mountAll()`.
 * @param id - The `id` the instance was rendered with.
 * @param callback - As for `mountAll()`.
 * @returns The instance, or `undefined` if the callback returned none or the page has no hydration
 * data for `id`.
 */
export function mount<T extends ComponentClass>(
    component: T,
    id: string,
    callback?: ClassCallback<T>
): InstanceType<T> | undefined;
export function mount<C extends Component<any, any>, K extends string = string>(
    component: K,
    id: string,
    callback: MountCallback<C, HydrationPropsOf<K>>
): C | undefined;
export function mount(component: ComponentClass | string, id: string, given?: unknown) {
    const name = nameOf(component);
    const callback = callbackOf(component, given);
    assertComponentName(name);
    const existing = running(name, id);
    if (existing && !destroyIfLeft(existing)) return getInstance(name, id);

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
    return mountEntry(name, id, entry, callback) ?? undefined;
}

/**
 * The hydration data of a component, by instance id, or of one instance: read from the blocks of
 * the page. The record is the live one, an entry you add to it mounts like one from the server,
 * as for the components inside markup you clone.
 *
 * @param component - The class or the name of the component, e.g. `Tabs` or `ui:tabs`.
 * @param id - The id of one instance.
 */
export function getHydrationData<T extends ComponentClass | string>(
    component: T
): Record<string, HydrationEntryOf<T>>;
export function getHydrationData<T extends ComponentClass | string>(
    component: T,
    id: string
): HydrationEntryOf<T> | undefined;
export function getHydrationData(component: ComponentClass | string, id?: string) {
    readHydrationDataBlocks();
    const entries = bucket(store().entries, nameOf(component));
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
        mountEntries(name, callback, parts);
    }
}

/**
 * Without `parts`, as `mountAll()` itself does: every entry that is not mounted and whose markup
 * did not leave the page. With `parts`, for markup that arrived: only the entries whose parts are
 * in it, since the data of markup that left the page stays.
 */
function mountEntries(name: string, callback: MountCallback, parts?: PartAttributes) {
    const named = own(store().entries, name);
    if (!named) return;

    const ids = parts
        ? [...parts.keys()].filter(id => Object.hasOwn(named, id))
        : Object.keys(named);

    for (const id of ids) {
        // one instance that throws leaves the others to mount
        try {
            mountOrRefresh(name, id, named[id], callback, parts?.get(id));
        } catch (error) {
            store().failed.set(named[id], new WeakSet(document.querySelectorAll('*')));
            reportError(error);
        }
    }
}

function mountOrRefresh(
    name: string,
    id: string,
    entry: HydrationEntry,
    callback: MountCallback,
    arrived?: { names: string[]; elements: Element[] }
) {
    if (entry.autoMount === false || entry.stencil) return;
    const { states, renderers, failed } = store();
    const existing = running(name, id);

    if (arrived) {
        // ponytail: a prefix match, so a part of `toggle-group` counts for a `toggle` of the
        // same id too; match the anatomy's part names if ids ever repeat across components
        const prefix = markerPrefix(name);
        if (!arrived.names.some(attr => attr.startsWith(prefix))) return;
        if (existing) {
            if (!destroyIfLeft(existing)) {
                // more parts of a mounted instance, such as markup the parser reaches after
                // the instance mounted: they render now, not with its next state change. Not
                // the parts its own render added, which would render again and again.
                if (arrived.elements.some(el => !renderers.get(el)?.has(existing))) {
                    existing.refresh(arrived.elements);
                }
                return;
            }
        } else if (states.get(entry) === 'mounted') {
            return;
        } else if (arrived.elements.every(el => failed.get(entry)?.has(el))) {
            // the callback threw with these in the page. Some it can have added itself, so
            // another run would add more of them, again and again.
            return;
        }
    } else if (existing || states.has(entry)) {
        return;
    }

    mountEntry(name, id, entry, callback);
}

/**
 * The next page can have the id of an instance whose markup already left: the old instance goes
 * now, not a task later.
 */
function destroyIfLeft(instance: Follower): boolean {
    const record = store().records.get(instance);
    if (!record || !instance.isRenderedOnlyInside()) return false;
    destroyRecords([record], { forgetHydrationData: false });
    return true;
}

function mountEntry(name: string, id: string, entry: HydrationEntry, callback: MountCallback) {
    const { instances, plain, states, records, debug } = store();
    // a clone of a template mounts before a frame shows it, with the stencil's ids until then
    const before = debug && !clones.has(entry) ? debug.snapshotParts(name, id) : undefined;
    if (debug) debug.warnAboutTemplates(name, id);
    const outer = store().mounting;
    store().mounting = name;
    let instance;
    const markers = new Markers(name, id);
    const controller = new AbortController();
    try {
        instance = callback({
            id,
            props: entry.props as HydrationPropsOf<string>,
            autoMount: entry.autoMount !== false,
            part: (part, parent) => markers.part(part, parent),
            optionalPart: (part, parent) => markers.optionalPart(part, parent),
            parts: (part, parent) => markers.parts(part, parent),
            selector: part => markers.selector(part),
            signal: controller.signal,
        });
    } catch (error) {
        // what it had started before it threw
        controller.abort();
        throw error;
    } finally {
        store().mounting = outer;
    }
    states.set(entry, 'mounted');
    // what the next frame shows: after Zag's deferred first updates, such as a measured indicator
    if (debug && before) {
        requestAnimationFrame(() => debug.warnAboutChangedParts(name, id, before));
    }
    const follower = instance ?? new PlainMount(name, id);
    records.set(follower, { name, id, entry, instance: follower, controller });
    if (instance) bucket(instances, name)[id] = instance;
    else bucket(plain, name)[id] = follower;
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
    const { entries, states } = store();
    for (const record of records) {
        const { name, id, instance, entry } = record;
        instance.destroy();
        // also when a subclass overrides destroy() without calling super.destroy()
        release(record);
        if (forgetHydrationData) delete own(entries, name)?.[id];
        else states.set(entry, 'left');
    }
}

function release({ name, id, instance, controller }: MountRecord) {
    const { instances, plain } = store();
    for (const named of [own(instances, name), own(plain, name)]) {
        if (named?.[id] === instance) delete named[id];
    }
    controller.abort();
}

/** @internal Stops tracking an instance, so `mount()` mounts its id again. */
export function forgetInstance(instance: Follower): void {
    const { records, states } = store();
    const record = records.get(instance);
    if (!record) return;
    records.delete(instance);
    states.delete(record.entry);
    release(record);
}
