import type { Component } from './component';
import type { ContextStore } from './context';
import type * as checks from './first-paint-check';
import type { MountCallback } from './mount';

/** What the server rendered for one instance: its props, and the getter arguments of its items. */
export interface HydrationEntry<Props = Record<string, unknown> & { id: string }> {
    /** The props of the machine. `id` is always set. */
    props: Props;
    /**
     * The getter arguments of each item other than its value, by the value, e.g.
     * `{ "two": { "disabled": true } }`.
     */
    items?: Record<string, Record<string, unknown>>;
    /**
     * The names of the `props` the server took from the Field or group around the instance, which
     * keeps deciding them: without the list they count as the instance's own and win over it.
     */
    inherited?: string[];
    /** `false` keeps `mountAll()` from mounting the instance, `mount()` still does. */
    autoMount?: boolean;
    /**
     * Rendered inside a `<template>`: never mounted itself. `Template` copies it to a new id for
     * every clone.
     */
    stencil?: boolean;
}

/**
 * Values the server gives to every script of the page, once instead of per component. Any JSON goes in.
 * `locale` and `dir` are also the default of the component props with these names.
 *
 * Name yours for TypeScript:
 *
 * ```ts
 * import type {} from 'html-primitives';
 *
 * declare module 'html-primitives' {
 *     interface Globals {
 *         currency?: string;
 *     }
 * }
 * ```
 */
export interface Globals {
    /** The language of the page as a BCP 47 tag, e.g. `de-DE`. */
    locale?: string;
    /** The direction of the text. */
    dir?: 'ltr' | 'rtl';
    [name: string]: unknown;
}

/** The JSON of a hydration data block. */
export interface HydrationData {
    /** The entries by component name and instance id. */
    components: Record<string, Record<string, HydrationEntry>>;
    /** See `Globals`. */
    globals?: Globals;
}

/** @internal The selector of a hydration data block. */
export const BLOCK_SELECTOR = 'script[type="application/json"][data-html-primitives]';

/**
 * @internal
 *
 * What follows the page and goes when its markup leaves: a component, or the stand-in for a mount
 * callback that returned none, see `PlainMount`.
 */
export interface Follower {
    /** See `Component.isRenderedOnlyInside()`. */
    isRenderedOnlyInside(root?: Node): boolean;
    /** More parts of it arrived. */
    refresh(arrived: Iterable<Element>): void;
    destroy(): void;
}

/** @internal */
export interface MountRecord {
    name: string;
    id: string;
    entry: HydrationEntry;
    instance: Follower;
    /** Aborts the `signal` its mount callback got. */
    controller: AbortController;
}

interface Store {
    entries: Record<string, Record<string, HydrationEntry>>;
    /** Replaced by every block with globals, never changed: a component keeps the ones it started with. */
    globals: Globals;
    instances: Record<string, Record<string, Component<any, any>>>;
    /** The stand-ins for the callbacks that returned no instance, which `getInstance()` does not find. */
    plain: Record<string, Record<string, Follower>>;
    mounters: Record<string, MountCallback>;
    states: WeakMap<HydrationEntry, 'mounted' | 'left'>;
    /** The elements of the page when the mount callback of an entry threw. */
    failed: WeakMap<HydrationEntry, WeakSet<Element>>;
    records: WeakMap<Follower, MountRecord>;
    renderers: WeakMap<Element, Set<Follower>>;
    /** Set by `provide()` and `inject()`. */
    context?: ContextStore;
    /**
     * Set by `debug()`, with what it checks on every mount: not imported by `mount.ts`, so a
     * production build without `debug()` leaves the checks out.
     */
    debug?:
        | false
        | Pick<typeof checks, 'snapshotParts' | 'warnAboutChangedParts' | 'warnAboutTemplates'>;
    /** The name of the entry whose mount callback runs: an instance built in it is that entry's. */
    mounting?: string;
}

const KEY = Symbol.for('html-primitives');

// On globalThis, not in module state: a page can hold two copies of this module.
/** @internal */
export function store(): Store {
    const target = globalThis as unknown as Record<symbol, Store | undefined>;
    return (target[KEY] ??= {
        entries: Object.create(null),
        globals: {},
        instances: Object.create(null),
        plain: Object.create(null),
        mounters: Object.create(null),
        states: new WeakMap(),
        failed: new WeakMap(),
        records: new WeakMap(),
        renderers: new WeakMap(),
    });
}

/** @internal The bucket of `name` in `record`, created without a prototype. */
export function bucket<T>(record: Record<string, Record<string, T>>, name: string) {
    return (record[name] ??= Object.create(null) as Record<string, T>);
}

/** @internal An own value only: an id named like an `Object.prototype` member is a key like any other. */
export function own<T>(record: Record<string, T> | undefined, key: string): T | undefined {
    return record && Object.hasOwn(record, key) ? record[key] : undefined;
}
