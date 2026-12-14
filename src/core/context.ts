// A value a component gives to every component inside one of its elements, such as a Field's state
// to its control. It follows the DOM, not the order of mounting: a provider that mounts later still
// reaches the components inside it.

import { store } from './store';

/** What `provide()` returns. */
export interface Provision<T> {
    /** Hands a new value to every component inside that took the previous one. */
    update(value: T): void;
    /** Takes the value back: the components inside get the next provider around them, or none. */
    remove(): void;
}

interface Consumer {
    el: Element;
    listener: (value: any, provider: Element | undefined) => void;
    current?: Element;
}

/** @internal */
export interface ContextStore {
    providers: Map<string, Map<Element, unknown>>;
    consumers: Map<string, Set<Consumer>>;
}

function context(): ContextStore {
    return (store().context ??= { providers: new Map(), consumers: new Map() });
}

// the closest element around `el` that provides `key`, `el` itself excluded
function closest(key: string, el: Element): Element | undefined {
    const providers = context().providers.get(key);
    if (!providers?.size) return undefined;
    for (let node = el.parentElement; node; node = node.parentElement) {
        if (providers.has(node)) return node;
    }
    return undefined;
}

function resolve(key: string, consumer: Consumer, force = false) {
    const next = closest(key, consumer.el);
    if (next === consumer.current && !force) return;
    consumer.current = next;
    consumer.listener(next ? context().providers.get(key)!.get(next) : undefined, next);
}

function notifyInside(key: string, el: Element) {
    for (const consumer of context().consumers.get(key) ?? []) {
        if (el.contains(consumer.el) && consumer.el !== el)
            resolve(key, consumer, consumer.current === el);
    }
}

/**
 * Gives `value` to every component inside `el` that injects `key`, see `inject()`.
 *
 * @param el - The element whose descendants get the value, e.g. the root of a Field.
 * @param key - What the value is, e.g. `field`.
 * @param value - The value.
 */
export function provide<T>(el: Element, key: string, value: T): Provision<T> {
    const { providers } = context();
    if (!providers.has(key)) providers.set(key, new Map());
    providers.get(key)!.set(el, value);
    notifyInside(key, el);
    return {
        update(next) {
            providers.get(key)!.set(el, next);
            for (const consumer of context().consumers.get(key) ?? []) {
                if (consumer.current === el) consumer.listener(next, el);
            }
        },
        remove() {
            if (!providers.get(key)?.delete(el)) return;
            for (const consumer of context().consumers.get(key) ?? []) {
                if (consumer.current === el) resolve(key, consumer, true);
            }
        },
    };
}

/**
 * Takes the value of the closest element around `el` that provides `key`, see `provide()`.
 * `listener` runs at once, and again whenever that value changes or another provider becomes the
 * closest one. It gets the value, `undefined` when there is none, and the element that provides it.
 *
 * @param el - The element of the component, usually its root.
 * @param key - What the value is, e.g. `field`.
 * @param listener - Gets the value.
 * @returns A function that stops listening.
 */
export function inject<T>(
    el: Element,
    key: string,
    listener: (value: T | undefined, provider: Element | undefined) => void
): () => void {
    const { consumers } = context();
    if (!consumers.has(key)) consumers.set(key, new Set());
    const consumer: Consumer = { el, listener };
    consumers.get(key)!.add(consumer);
    resolve(key, consumer, true);
    return () => consumers.get(key)?.delete(consumer);
}
