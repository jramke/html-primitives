import type { Machine as MachineDefinition } from '@zag-js/core';
import { normalizeProps, type Attrs } from '@zag-js/vanilla';
import type { Collector } from './collector';
import { Component, type BaseProps } from './component';
import { assertComponentName } from './kebab';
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
 * `get<Part>Props` getter of the api, onto the elements of that part. Create one with `defineComponent()`, and subclass it to
 * change what a part gets.
 */
export class ZagComponent<Props extends BaseProps = any, Api = any> extends Component<Props, Api> {
    /** The Zag package the component runs. */
    static zag: ZagModule;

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
            for (const el of this.queryAll(part)) {
                const props = this.getPartProps(part, this.getPartArgs(part, el));
                if (props) this.spreadProps(el, props);
            }
        }
    }

    /**
     * The arguments the getter of `part` gets for `el`: its `data-value` with the other arguments
     * the server recorded for that value, and its `data-index` as a number. Override it for a part
     * whose arguments come from somewhere else.
     *
     * @param part - The name of the part, e.g. `itemTrigger`.
     * @param el - The element of the part.
     */
    getPartArgs(_part: string, el: HTMLElement): Record<string, unknown> {
        const args: Record<string, unknown> = {};
        const value = el.getAttribute('data-value');
        if (value !== null) Object.assign(args, { value }, this.items[value]);
        const index = el.getAttribute('data-index');
        if (index !== null) args.index = Number(index);
        return args;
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
    zag: Z
): typeof ZagComponent<Partial<ZagProps<Z>> & BaseProps, ZagApi<Z>> {
    assertComponentName(name);
    return class extends ZagComponent<Partial<ZagProps<Z>> & BaseProps, ZagApi<Z>> {
        static componentName = name;
        static zag = zag;
    };
}
