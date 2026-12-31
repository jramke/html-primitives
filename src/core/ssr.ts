import type { Attrs } from '@zag-js/vanilla';
import { toStyleString } from '@zag-js/vanilla';
import type { Collector } from './collector';
import { markerPrefix, toKebabCase } from './kebab';
import { templateAttr } from './repeat';
import type { ComponentClass } from './hydration-props';
import type { HydrationEntry } from './store';
import { partsOf, type FieldContext, type PartFunctions, type ZagComponent } from './zag-component';

/** Attributes as HTML has them: every value a string. */
export type HtmlAttrs = Record<string, string>;

/** One function per part of a Zag api: `getItemTriggerProps` becomes `itemTrigger`. */
export type PartGetters<Api> = {
    [K in keyof Api as K extends `get${infer P}Props` ? Uncapitalize<P> : never]: Api[K] extends (
        ...args: infer A
    ) => any
        ? (...args: A) => HtmlAttrs
        : never;
};

/** What `ssr()` returns: the part getters, the `id` and the api of the instance. */
export type SsrResult<Api, Part extends string = string> = PartGetters<Api> & {
    /**
     * The text of a part that declares one, such as a value text, for its content: what the
     * browser writes into it. `placeholder` while the text is empty, give the part the same as
     * `data-placeholder`. `args` are the ones of its getter, for a part there are several of.
     */
    text(
        part: Extract<keyof PartGetters<Api>, string>,
        placeholder?: string,
        args?: Record<string, unknown>
    ): string;
    /**
     * The marker of a part alone, without its first state, with its keys as `data-<key>`: for a part
     * inside a `<template>`, one that has no getter, or an element of your own, see
     * `SsrOptions.extraParts`. Throws for any other name.
     */
    part(name: Part, keys?: Record<string, string | number | boolean>): HtmlAttrs;
    /**
     * The attributes of a `<template>` that is the pattern of `part` in a list, see `repeat()`:
     * `template('item')`. `when` makes it the pattern only for the entries whose arguments, or the
     * fields of their item, have these values: `template('toast', { type: 'error' })`.
     */
    template(part: Part, when?: Record<string, string | number | boolean>): HtmlAttrs;
    /** The `id` of the instance. */
    readonly id: string;
    /** The api of the machine in its initial state, e.g. `api.valueAsString`. */
    readonly api: Api;
    /** What a component rendered `inside` it takes, for a Field or a group: see `SsrOptions.inside`. */
    readonly field?: FieldContext;
};

/**
 * Turns the props of a part into HTML attributes, with the rules of Zag's `spreadProps()`, so the
 * server writes what the client would: event handlers and `children` are dropped, a boolean is
 * the presence of the attribute (`disabled="disabled"`) except for `aria-*`, a style object becomes
 * a string.
 *
 * @param attrs - The props of a part, as a machine's `connect()` returns them.
 */
export function toHtmlAttrs(attrs: Attrs): HtmlAttrs {
    const result: HtmlAttrs = {};
    for (const [name, value] of Object.entries(attrs)) {
        if (value == null || name === 'children' || typeof value === 'function') continue;
        if (name === 'style' && typeof value === 'object') {
            const style = toStyleString(value);
            if (style) result.style = style;
        } else if (typeof value === 'boolean' && !name.includes('aria-')) {
            // its own name, not '': Astro drops `disabled=""` and other boolean attributes it knows
            if (value) result[name] = name;
        } else {
            result[name] = String(value);
        }
    }
    return result;
}

/**
 * Records the getter arguments of an item other than a string value, so the client calls the
 * getter with the same ones. A value that is no string is kept too: the attribute makes it one.
 */
function recordItem(entry: HydrationEntry, args: Record<string, unknown>): boolean {
    if (args.value == null) return false;
    const { value, ...rest } = args;
    // an argument left undefined is no argument: JSON would carry it as an empty item
    const defined = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
    const recorded = typeof value === 'string' ? defined : { ...defined, value };
    if (Object.keys(recorded).length === 0) return false;
    const key = String(value);
    entry.items ??= {};
    entry.items[key] = { ...entry.items[key], ...recorded };
    return true;
}

/** How the client treats an instance rendered on the server. */
export interface SsrOptions<Own extends string = string, Api = any> {
    /**
     * Names for elements of your own in this instance, which `part()` takes besides the parts of the
     * component: `['step']` for a button next to a Progress. The `part()` of the `mountAll()` callback
     * finds them.
     */
    extraParts?: readonly Own[];
    /**
     * The `parts` the browser gets too, for the ones that change what the server writes: functions
     * are no JSON, so pass them there again, see `PartFunctions`.
     */
    parts?: PartFunctions<Api>;
    /** `false` keeps `mountAll()` from mounting it, mount it with `mount()`. */
    autoMount?: boolean;
    /**
     * Rendered inside a `<template>`: the instance itself is never mounted, every `Template` clone
     * of it gets a copy with an id of its own.
     */
    stencil?: boolean;
    /**
     * The Field or group the component is rendered in, its `ssr()` result: the component takes its
     * state from it, as it does once mounted, see `FieldContext`.
     */
    inside?: { field?: FieldContext };
}

/**
 * Throws for a prop that would not arrive in the browser as it was passed: the hydration data is
 * JSON, so a function is dropped and a class instance (a `ListCollection`, a `Date`) is not itself.
 */
function assertJson(value: unknown, path: string): void {
    if (typeof value === 'function') {
        throw new Error(
            `[html-primitives] The prop \`${path}\` is a function, which the hydration data cannot carry. Pass it in the browser, in the mountAll() callback.`
        );
    }
    if (value === null || typeof value !== 'object') return;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) {
        throw new Error(
            `[html-primitives] The prop \`${path}\` is a ${proto.constructor?.name ?? 'class instance'}, which the hydration data cannot carry. Pass plain data, e.g. the wire shape of a collection.`
        );
    }
    for (const [key, item] of Object.entries(value)) assertJson(item, `${path}.${key}`);
}

/** @internal */
export function createSsr<C extends ZagComponent<any, any>>(
    Ctor: ComponentClass<C>,
    collector: Collector,
    props: Record<string, unknown>,
    { autoMount, stencil, inside, parts, extraParts = [] }: SsrOptions = {}
): SsrResult<any> {
    for (const [key, value] of Object.entries(props)) assertJson(value, key);
    const id = typeof props.id === 'string' ? props.id : collector.nextId(Ctor.componentName);
    const entry: HydrationEntry = { props: { ...props, id } };
    if (autoMount === false) entry.autoMount = false;
    if (stencil) entry.stencil = true;
    const instance = new Ctor({ ...entry.props, parts });
    if (inside?.field) instance.takeField(inside.field);
    instance.build();
    collector.add(Ctor.componentName, entry);

    const getters = partsOf(instance.api);
    // for a template nobody type checks: a typo would render a marker the browser never looks for
    const anatomy = instance.zag.anatomy?.keys();
    const known = anatomy && new Set([...anatomy, ...getters, ...extraParts]);
    const assertPart = (part: string) => {
        if (!known || known.has(part)) return;
        throw new Error(
            `[html-primitives] ${Ctor.componentName} has no part "${part}". It has: ${[...known].join(', ')}. Name an element of your own in the \`extraParts\` option of ssr().`
        );
    };

    const result: Record<string, unknown> = {
        id,
        api: instance.api,
        field: instance.fieldContext?.(),
        text: (part: string, placeholder = '', args?: Record<string, unknown>) =>
            (parts?.[part]
                ? instance.resolvePart(part, args ?? {})?.text
                : instance.textOf(part, args)) || placeholder,
        template: (part: string, when: Record<string, unknown> = {}) => {
            assertPart(part);
            const html: HtmlAttrs = {
                [templateAttr(Ctor.componentName)]: id,
                'data-template-part': part,
            };
            for (const [key, value] of Object.entries(when)) {
                html[`data-when-${toKebabCase(key)}`] = String(value);
            }
            return html;
        },
        part: (name: string, keys: Record<string, unknown> = {}) => {
            assertPart(name);
            const html: HtmlAttrs = { [instance.markers.attr(name)]: id };
            for (const [key, value] of Object.entries(keys)) {
                html[`data-${toKebabCase(key)}`] = String(value);
            }
            return html;
        },
    };
    const ownMarker = markerPrefix(Ctor.componentName);
    for (const part of getters) {
        result[part] = (args: Record<string, unknown> = {}) => {
            if (recordItem(entry, args) && collector.written) {
                console.warn(
                    `[html-primitives] ${Ctor.componentName} "${id}": ${part}() recorded the item "${String(args.value)}" after toScript(), so the browser does not get it. Write the block after the page rendered.`
                );
            }
            const html = toHtmlAttrs(instance.resolvePart(part, args)?.props ?? {});
            // the keys the client reads back, see ZagComponent.getPartArgs(): Zag writes most itself
            for (const key of instance.keysOf(part)) {
                if (args[key] != null) html[`data-${toKebabCase(key)}`] ??= String(args[key]);
            }
            // a part outside Zag's anatomy (a hidden input) has none, Zag finds it by its id
            const marked = Object.keys(html).some(
                name => name.startsWith(ownMarker) && html[name] === id
            );
            if (!marked) html[instance.markers.attr(part)] = id;
            return html;
        };
    }
    return result as SsrResult<any>;
}
