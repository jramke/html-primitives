import type { Machine as MachineDefinition } from '@zag-js/core';
import { normalizeProps, type Attrs } from '@zag-js/vanilla';
import type { Collector } from './collector';
import { Component, type BaseProps } from './component';
import { assertComponentName, toKebabCase } from './kebab';
import { Machine } from './machine';
import type { ComponentClass } from './mount';
import { createSsr, type SsrOptions, type SsrResult } from './ssr';

/** What `defineComponent()` needs from a Zag package: `import * as tabs from '@zag-js/tabs'`. */
export interface ZagModule {
    /** The machine definition. */
    machine: MachineDefinition<any>;
    /** Turns the running machine into its api. */
    connect: (service: any, normalize: any) => any;
    /** Splits the machine props off the others. */
    splitProps?: (props: any) => any[];
}

/** The props of the machine of a Zag package. */
export type ZagProps<Z extends ZagModule> =
    Z['machine'] extends MachineDefinition<infer S> ? NonNullable<S['props']> : never;

/** The api of a Zag package. */
export type ZagApi<Z extends ZagModule> = ReturnType<Z['connect']>;

type ArgsOf<F> = F extends (args: infer A, ...rest: any[]) => any ? NonNullable<A> : never;

/** The names of the parts of an api, one per `get<Part>Props` getter. */
export type PartName<Api> = {
    [K in keyof Api]: K extends `get${infer P}Props` ? Uncapitalize<P> : never;
}[keyof Api];

type GetterOf<P extends string> = `get${Capitalize<P>}Props`;

/**
 * The keys of the parts of an api, beyond `value` and `index`: the getter arguments that tell two
 * elements of one part apart, e.g. `{ scrollbar: ['orientation'] }`. Typed by the getters.
 */
export type PartKeys<Api> = {
    [P in PartName<Api>]?: Array<Extract<keyof ArgsOf<Api[GetterOf<P> & keyof Api]>, string>>;
};

/**
 * The texts of the parts of an api that show one, such as a value text: a function of the api,
 * e.g. `{ valueText: api => api.valueAsString }`. Typed by the api.
 */
// not a mapped type with `as`: TypeScript gives the functions in one no contextual type
export type PartTexts<Api> = { [P in PartName<Api>]?: (api: Api) => string };

/** What `defineComponent()` takes besides the Zag package. */
export interface DefineComponentOptions<Api> {
    /**
     * The keys of the parts that are told apart by more than `value` and `index`, see
     * `PartKeys`. Each is read from its `data-<key>` attribute, which Zag writes itself for most.
     */
    keys?: PartKeys<Api>;
    /**
     * The texts of parts that show one, see `PartTexts`. Every render writes it into the part,
     * or its `data-placeholder` while it is empty, and `ssr()` returns it as `text(part)`.
     */
    texts?: PartTexts<Api>;
}

/** The keys every part has. */
const DEFAULT_KEYS = ['value', 'index'];

// `index` is a number, `value` a string (a value of another type comes from the items). A boolean
// key is "true" or "false" where the server getter wrote it, and a bare attribute where Zag did
// (`data-focusable`).
function decodeKey(key: string, raw: string): unknown {
    if (key === 'index') return Number(raw);
    if (key === 'value') return raw;
    if (raw === '' || raw === 'true') return true;
    if (raw === 'false') return false;
    return raw;
}

type PropsOf<C> = C extends Component<infer P, any> ? P : never;
type ApiOf<C> = C extends Component<any, infer A> ? A : never;

const getterName = (part: string) => `get${part[0].toUpperCase()}${part.slice(1)}Props`;

/** @internal The parts of an api, one per `get<Part>Props` getter: `getItemTriggerProps` gives `itemTrigger`. */
export function partsOf(api: object): string[] {
    const parts: string[] = [];
    for (const key of Object.keys(api)) {
        const match = /^get(\w+)Props$/.exec(key);
        if (match) parts.push(match[1][0].toLowerCase() + match[1].slice(1));
    }
    return parts;
}

/**
 * A component that runs a Zag machine. Its `render()` spreads the props of every part, one per
 * `get<Part>Props` getter of the api, onto the elements of that part. Create one with
 * `defineComponent()`, and subclass it to change what a part gets.
 */
export class ZagComponent<Props extends BaseProps = any, Api = any> extends Component<Props, Api> {
    /** The Zag package the component runs. */
    static zag: ZagModule;
    /** The keys of its parts beyond `value` and `index`, see `PartKeys`. */
    static keys: Record<string, string[] | undefined> = {};
    /** The texts of its parts, see `PartTexts`. */
    static texts: Record<string, ((api: any) => string) | undefined> = {};

    /** The Zag package of the class. */
    get zag(): ZagModule {
        return (this.constructor as typeof ZagComponent).zag;
    }

    initMachine(props: Props & { id: string }): Machine<any> {
        const [machineProps] = this.zag.splitProps?.(props) ?? [props];
        return new Machine(this.zag.machine, machineProps);
    }

    initApi(): Api {
        return this.zag.connect(this.machine.service, normalizeProps);
    }

    render(): void {
        for (const part of partsOf(this.api as object)) {
            const text = this.textOf(part);
            for (const el of this.hydrator.queryAll(part)) {
                const args = this.getPartArgs(part, el);
                if (!args) continue;
                const props = this.getPartProps(part, args);
                if (props) {
                    // a text Zag renders as `children`, such as Editable's preview: text, never HTML
                    const { children, ...rest } = props as Attrs & { children?: unknown };
                    this.spreadProps(el, rest);
                    if (typeof children === 'string' && el.textContent !== children)
                        el.textContent = children;
                }
                if (text === undefined) continue;
                // text, never `children`: Zag would write that with innerHTML
                const next = text || el.getAttribute('data-placeholder') || '';
                if (el.textContent !== next) el.textContent = next;
            }
        }
    }

    /**
     * The text of `part`, for a part that declares one, see `PartTexts`.
     *
     * @param part - The name of the part, e.g. `valueText`.
     */
    textOf(part: string): string | undefined {
        return (this.constructor as typeof ZagComponent).texts[part]?.(this.api);
    }

    /**
     * @internal
     *
     * The keys of `part`: `value`, `index` and the ones declared for it.
     */
    keysOf(part: string): string[] {
        const declared = (this.constructor as typeof ZagComponent).keys[part] ?? [];
        return [...DEFAULT_KEYS, ...declared];
    }

    /**
     * The arguments the getter of `part` gets for `el`: each of its keys from the `data-<key>` of
     * the element, or of the closest part of this instance around it, which is how an item passes
     * its value to its trigger. With a value come the other arguments the server recorded for it.
     * Override it only for a part whose arguments come from somewhere else, or to return `null`
     * for an element this instance leaves alone.
     *
     * @param part - The name of the part, e.g. `itemTrigger`.
     * @param el - The element of the part.
     */
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        const args: Record<string, unknown> = {};
        for (const key of this.keysOf(part)) {
            const raw = this.#readKey(el, `data-${toKebabCase(key)}`);
            if (raw !== null) args[key] = decodeKey(key, raw);
        }
        if (typeof args.value === 'string') Object.assign(args, this.items[args.value]);
        return args;
    }

    #readKey(el: Element, attr: string): string | null {
        for (let node: Element | null = el; node; node = node.parentElement) {
            if (node.hasAttribute(attr) && (node === el || this.hydrator.isPart(node))) {
                return node.getAttribute(attr);
            }
        }
        return null;
    }

    /**
     * The props of `part` for `args`: what the api's `get<Part>Props()` returns. Override it to change
     * what a part gets, on the client and on the server alike.
     *
     * @param part - The name of the part, e.g. `itemTrigger`.
     * @param args - The arguments of the getter.
     * @returns The props, or `undefined` for a part without a getter.
     */
    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        const getter = (this.api as Record<string, unknown>)[getterName(part)];
        return typeof getter === 'function' ? getter(args) : undefined;
    }

    /**
     * The props the server writes for `part`. Same as `getPartProps()`, override it only when the
     * client renders a part with more than its own machine (Accordion's item content).
     */
    ssrPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        return this.getPartProps(part, args);
    }

    /**
     * Renders an instance on the server: registers its props with `collector` and returns the
     * attributes of every part, to spread on your own elements.
     *
     * @param collector - Collects the hydration data of the page, see `createCollector()`.
     * @param props - The props of the machine. Without `id`, the collector makes one.
     * @param options - How the client treats the instance, e.g. `{ stencil: true }` inside a
     * `<template>`.
     *
     * @example
     * ```astro
     * ---
     * const tabs = Tabs.ssr(Astro.locals.vanillaPrimitives, { defaultValue: 'one' });
     * ---
     * <div {...tabs.root()}>
     *     <button {...tabs.trigger({ value: 'one' })}>One</button>
     * </div>
     * ```
     */
    static ssr<C extends ZagComponent<any, any>>(
        this: ComponentClass<C>,
        collector: Collector,
        props: Partial<PropsOf<C>>,
        options?: SsrOptions
    ): SsrResult<ApiOf<C>> {
        return createSsr(this, collector, props, options);
    }
}

/**
 * Turns a Zag package into a component class. The class spreads the props of every part of the
 * api, and its `ssr()` writes the same attributes on the server.
 *
 * @param name - The name of the Zag anatomy in camelCase, e.g. `tabs` or `toggleGroup`.
 * @param zag - The Zag package.
 * @param options - The keys of parts told apart by more than `value` and `index`, and the texts
 * of parts that show one.
 *
 * @example
 * ```ts
 * import * as tabs from '@zag-js/tabs';
 *
 * export class Tabs extends defineComponent('tabs', tabs) {}
 * ```
 */
export function defineComponent<Z extends ZagModule>(
    name: string,
    zag: Z,
    options: DefineComponentOptions<ZagApi<Z>> = {}
): typeof ZagComponent<Partial<ZagProps<Z>> & BaseProps, ZagApi<Z>> {
    assertComponentName(name);
    return class extends ZagComponent<Partial<ZagProps<Z>> & BaseProps, ZagApi<Z>> {
        static componentName = name;
        static zag = zag;
        static keys = (options.keys ?? {}) as Record<string, string[] | undefined>;
        static texts = (options.texts ?? {}) as Record<string, ((api: any) => string) | undefined>;
    };
}
