import type { Component } from './component';
import type { ContextStore } from './context';
import type { MountCallback } from './mount';

/** What the server rendered for one instance: its props, and the getter arguments of its items. */
export interface HydrationEntry {
    /** The props of the machine. `id` is always set. */
    props: Record<string, unknown> & { id: string };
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
    /**
     * Rendered with the server getters (`ssr()`): its parts carry Zag's initial attributes
     * already, so painting leaves it alone.
     */
    ssr?: boolean;
}

/** The JSON of a hydration data block. */
export interface HydrationData {
    /** The entries by component name and instance id. */
    components: Record<string, Record<string, HydrationEntry>>;
}

/** @internal The selector of a hydration data block. */
export const BLOCK_SELECTOR = 'script[type="application/json"][data-croquis]';

/** @internal */
export interface MountRecord {
    name: string;
    id: string;
    entry: HydrationEntry;
    instance: Component<any, any>;
}

interface Store {
    entries: Record<string, Record<string, HydrationEntry>>;
    instances: Record<string, Record<string, Component<any, any>>>;
    mounters: Record<string, MountCallback>;
    states: WeakMap<HydrationEntry, 'mounted' | 'left'>;
    records: WeakMap<Component<any, any>, MountRecord>;
    renderers: WeakMap<Element, Set<Component<any, any>>>;
    /** Set by `provide()` and `inject()`. */
    context?: ContextStore;
    /** Set by `debug()`. */
    debug?: boolean;
    /** The name of the entry whose mount callback runs: an instance built in it is that entry's. */
    mounting?: string;
}

const KEY = Symbol.for('croquis');

// On globalThis, not in module state: a page can hold two copies of this module.
/** @internal */
export function store(): Store {
    const target = globalThis as unknown as Record<symbol, Store | undefined>;
    return (target[KEY] ??= {
        entries: Object.create(null),
        instances: Object.create(null),
        mounters: Object.create(null),
        states: new WeakMap(),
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
