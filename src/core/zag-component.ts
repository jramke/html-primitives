import type { Machine as MachineDefinition, Service } from '@zag-js/core';
import { mergeProps, normalizeProps, type Attrs } from '@zag-js/vanilla';
import type { Collector } from './collector';
import { Component, type BaseProps, type ComponentOptions } from './component';
import { inject, provide } from './context';
import { assertComponentName, toKebabCase } from './kebab';
import { Machine } from './machine';
import { repeatParts, type Entry } from './repeat';
import { Template } from './template';
import type { ComponentClass } from './hydration-props';
import { applyTranslationRules, type TranslationRules, type WithTexts } from './translations';
import { createSsr, type SsrOptions, type SsrResult } from './ssr';

/** What `defineComponent()` needs from a Zag package: `import * as tabs from '@zag-js/tabs'`. */
export interface ZagModule {
    /** The machine definition. */
    machine: MachineDefinition<any>;
    /** Turns the running machine into its api, with a `get<Part>Props` getter per part. */
    connect: (service: any, normalize: any) => any;
    /** Splits the machine props off the others. */
    splitProps?: (props: any) => any[];
    /**
     * The names of the parts, from `createAnatomy()`. With one, `part()` and `ssr()` take only the
     * parts of the component, see `PartsOf`. `anatomy.extendWith('emptyState')` adds one.
     */
    anatomy?: { keys(): string[] };
}

/** The props of the machine of a Zag package. */
export type ZagProps<Z extends ZagModule> =
    Z['machine'] extends MachineDefinition<infer S> ? NonNullable<S['props']> : never;

/** The api of a Zag package. */
export type ZagApi<Z extends ZagModule> = ReturnType<Z['connect']>;

type ServiceOf<M> = M extends MachineDefinition<infer S> ? Service<S> : never;

type ArgsOf<F> = F extends (args: infer A, ...rest: any[]) => any ? NonNullable<A> : never;

/** The names of the parts of an api, one per `get<Part>Props` getter. */
export type PartName<Api> = {
    [K in keyof Api]: K extends `get${infer P}Props` ? Uncapitalize<P> : never;
}[keyof Api];

/**
 * The names of the parts of a Zag package: those of its anatomy, and those with a getter only, such
 * as a hidden input. Any name for a package without an anatomy.
 */
export type PartsOf<Z extends { connect: (...args: any[]) => any }> = Z extends {
    anatomy: { keys(): Array<infer P extends string> };
}
    ? P | Extract<PartName<ReturnType<Z['connect']>>, string>
    : string;

type GetterOf<P extends string> = `get${Capitalize<P>}Props`;

/**
 * The keys of the parts of an api, beyond `value` and `index`: the getter arguments that tell two
 * elements of one part apart, e.g. `{ scrollbar: ['orientation'] }`. Typed by the getters.
 */
export type PartKeys<Api> = {
    [P in PartName<Api>]?: Array<Extract<keyof ArgsOf<Api[GetterOf<P> & keyof Api]>, string>>;
};

/**
 * The texts of the parts of an api that show one, such as a value text: a function of the api and
 * the arguments of the part, e.g. `{ valueText: api => api.valueAsString }`. Typed by the api.
 */
// not a mapped type with `as`: TypeScript gives the functions in one no contextual type
export type PartTexts<Api> = {
    [P in PartName<Api>]?: (api: Api, args: Record<string, unknown>) => string;
};

/**
 * A list of parts whose entries Zag derives, such as the pages of a Pagination: the entries for the
 * api, and the part that holds them. Without `in`, the parent of the list's templates holds them.
 * See `repeat()`.
 */
export type ListOf<Api> =
    | ((api: Api) => Entry[])
    | { in: PartName<Api> | (string & {}); entries: (api: Api) => Entry[] };

/** What `defineComponent()` takes besides the Zag package. */
export interface DefineComponentOptions<Api, Rules extends TranslationRules = TranslationRules> {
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
    /**
     * The lists of parts the component derives from its api, by name, see `ListOf`. Every render
     * makes each hold one element per entry: it keeps the elements there and clones the missing
     * ones from the `<template>` of their part.
     */
    lists?: Record<string, ListOf<Api>>;
    /**
     * The part a surrounding Field labels and describes, the element that takes the input: e.g.
     * `hiddenInput` for a Checkbox, `trigger` for a Select. A component with one takes `disabled`,
     * `readOnly`, `required`, `invalid` and `name` from the closest Field where it sets none itself,
     * see `FieldContext`.
     */
    control?: PartName<Api>;
    /**
     * The `translations` the machine wants as functions, by name, see `translation()`: the prop takes
     * them as texts too, so any server can write them.
     */
    translations?: Rules;
}

/**
 * What a Field gives the component inside it that has a `control` part: `provide(el, 'field', …)`.
 * A component of your own that holds others, such as a group of checkboxes, provides one too, and
 * its components take the state from it and not from the Field around it.
 */
export interface FieldContext {
    /**
     * The props the component takes where it sets none itself, e.g. `disabled` and `name`. `ids` are
     * merged with its own, and a callback runs before the component's own one.
     */
    props(component: ZagComponent): Record<string, unknown>;
    /** Attributes for the `control` part, such as the field's `aria-describedby`. */
    attrs?: Attrs;
    /** Runs when the component mounted inside, or when the context reached a mounted one. */
    mounted?(component: ZagComponent): void;
    /**
     * Takes a rule only the component knows, such as a soft `maxLength`: the Field runs it on every
     * validation, see `ZagComponent.fieldConstraint()`. `null` takes it back.
     */
    constrain?(constraint: ((value: string) => unknown) | null): void;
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
type PartOf<C> = C extends Component<any, any, infer P> ? P : string;

// the arguments of the getter of part `P`, `{}` for a getter without, anything for an element of your own
type GetterArgs<Api, P extends string> =
    GetterOf<P> extends keyof Api
        ? Api[GetterOf<P>] extends (args: infer A, ...rest: any[]) => any
            ? unknown extends A
                ? {}
                : Extract<A, object>
            : never
        : any;

// the keys every part has, where its getter does not type them itself
type KeyedArgs<Args> = Args & Omit<{ value?: string; index?: number }, keyof Args>;

/** What a function of `parts` gets, see `PartFunctions`. */
export interface PartContext<Api, Args> {
    /** The arguments of the getter, such as the `value` of an item. */
    args: KeyedArgs<Args>;
    /**
     * Calls the getter and returns its props, `{}` for an element of your own. `changes` are merged
     * over `args`.
     */
    next(changes?: Partial<Args>): Attrs;
    /** The api of the machine. */
    api: Api;
    /** The instance. */
    component: ZagComponent<any, Api>;
    /** The element, in the browser. On the server there is none. */
    el?: HTMLElement;
}

/**
 * The `parts` of a component: one function around the getter of a part, typed by Zag's api. It runs
 * on every render and returns the props to spread, usually those of `next()` with changes. A
 * `children` string or number becomes the text of the element, never HTML. A name that is no part
 * of the component is an element of your own, marked like a part.
 *
 * @example
 * ```ts
 * new NavigationMenu({
 *     ...props,
 *     parts: {
 *         link: ({ args, next }) => next({ current: args.value === location.pathname }),
 *     },
 * });
 * ```
 */
export type PartFunctions<Api> = {
    [P in PartName<Api> | (string & {})]?: (
        context: PartContext<Api, GetterArgs<Api, P & string>>
    ) => Attrs;
};

/** What a component adds to a part itself, see `ZagComponent.renderPart()`. */
export interface PartDefaults {
    /** Props on top of those of the getter: `next()` returns them too. */
    props?: Attrs;
    /** The text, unless a function of `parts` returns `children`. */
    text?: string;
}

const cloneEntry = (template: HTMLTemplateElement, { value }: Entry) =>
    new Template(template, { value }).root;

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
export class ZagComponent<
    Props extends BaseProps = any,
    Api = any,
    Part extends string = string,
> extends Component<Props, Api, Part> {
    /** The Zag package the component runs. */
    static zag: ZagModule;
    /** The keys of its parts beyond `value` and `index`, see `PartKeys`. */
    static keys: Record<string, string[] | undefined> = {};
    /** The texts of its parts, see `PartTexts`. */
    static texts: Record<
        string,
        ((api: any, args: Record<string, unknown>) => string) | undefined
    > = {};
    /** The lists of parts it derives, see `ListOf`. */
    static lists: Record<string, ListOf<any>> = {};
    /** The part a surrounding Field labels and describes, see `DefineComponentOptions.control`. */
    static control?: string;
    /** The translations it takes as texts too, see `DefineComponentOptions.translations`. */
    static translations: TranslationRules = {};
    /**
     * The parts its own `render()` clones from a `<template>`, beyond those of `lists`: what a template
     * renders inside a `<template>` for it, see `contract.json`.
     */
    static templates?: string[];

    #parts: Record<string, ((context: PartContext<any, any>) => Attrs) | undefined>;
    #field: FieldContext | undefined;
    #fieldProvider: Element | undefined;
    // props the server took from the Field: not the component's own until you change them
    #inherited = new Set<string>();
    #stopField?: () => void;
    #stopProviding?: () => void;
    #started = false;

    // the arguments of each element a list placed, for its getter and its text
    #entryArgs = new WeakMap<Element, Record<string, unknown>>();

    /**
     * @param props - The props of the machine, and `parts` to change what its parts get, see
     * `PartFunctions`.
     */
    constructor(props: Props & { parts?: PartFunctions<Api> }, options?: ComponentOptions) {
        const { parts, ...machineProps } = props;
        super(machineProps as unknown as Props, options);
        this.#parts = parts ?? {};
    }

    /** The Zag package of the class. */
    get zag(): ZagModule {
        return (this.constructor as typeof ZagComponent).zag;
    }

    /**
     * Makes functions of the `translations` given as texts. Call it from an override of a component that
     * has some.
     */
    transformProps(props: Props): Props {
        const { translations, locale } = props as {
            translations?: Record<string, unknown> | null;
            locale?: string;
        };
        if (!translations) return props;
        const rules = (this.constructor as typeof ZagComponent).translations;
        return { ...props, translations: applyTranslationRules(translations, rules, locale) };
    }

    /** Builds the machine of the Zag package, with the props of a Field around it as a source. */
    initMachine(props: Props & { id: string }): Machine<any> {
        const [machineProps] = this.zag.splitProps?.(props) ?? [props];
        const machine = new Machine(this.zag.machine, machineProps);
        this.#inherited = new Set(this.inherited);
        const control = (this.constructor as typeof ZagComponent).control;
        // on the server there is no field around it: a connector passes what it gives as props
        const el =
            control &&
            typeof document !== 'undefined' &&
            (this.markers.optionalPart('root') ?? this.markers.optionalPart(control));
        if (el) {
            this.#stopField = inject<FieldContext>(el, 'field', (field, provider) =>
                this.#takeField(field, provider)
            );
        }
        // read on every render, after the props you passed and before the ones you change later
        if (control) machine.updateProps(() => this.#fieldProps());
        return machine;
    }

    /**
     * What the components inside this one take from it, for a Field or a group: implement it, and
     * `init()` provides it to them, again on every change, see `FieldContext`.
     */
    fieldContext?(): FieldContext;

    /**
     * A rule of the value only this component knows, such as a soft `maxLength`, which the Field
     * around it runs on every validation: implement it for a control with one, see
     * `FieldContext.constrain`.
     */
    fieldConstraint?(): ((value: string) => unknown) | undefined;

    /** Builds, renders and starts the component, see `Component.init()`, and joins its Field. */
    init(): this {
        super.init();
        this.#started = true;
        this.#joinField(this.#field);
        const rootEl = this.fieldContext && this.markers.optionalPart('root');
        if (rootEl) {
            const provision = provide(rootEl, 'field', this.fieldContext!());
            this.machine.subscribe(() => provision.update(this.fieldContext!()));
            this.#stopProviding = () => provision.remove();
        }
        return this;
    }

    /** What the Field or group around the component gives it, see `FieldContext`. */
    protected get field(): FieldContext | undefined {
        return this.#field;
    }

    /** @internal The context of the Field around it, set before `build()` on the server. */
    takeField(field: FieldContext): void {
        this.#field = field;
    }

    /** Changes props at runtime. Only the ones you pass change, and win over those of a Field. */
    updateProps(newProps: Partial<Props>): void {
        for (const key of Object.keys(newProps)) this.#inherited.delete(key);
        super.updateProps(newProps);
    }

    /** Stops the machine and leaves the Field around it. */
    destroy(): void {
        this.#field?.constrain?.(null);
        this.#stopField?.();
        this.#stopProviding?.();
        super.destroy();
    }

    // the props of the field the component does not set itself
    #fieldProps(): Record<string, unknown> {
        const props: Record<string, unknown> = {};
        const ownProps = this.userProps as unknown as Record<string, unknown>;
        for (const [key, value] of Object.entries(this.#field?.props(this) ?? {})) {
            const own = this.#inherited.has(key) ? undefined : ownProps[key];
            if (key === 'ids') props.ids = { ...(value as object), ...(own as object) };
            // a callback of both runs both, the component's own last
            else if (typeof own === 'function' && typeof value === 'function') {
                props[key] = (...args: unknown[]) => (value(...args), own(...args));
            } else if (own === undefined) props[key] = value;
        }
        return props;
    }

    #takeField(field: FieldContext | undefined, provider: Element | undefined) {
        const changed = provider !== this.#fieldProvider;
        if (changed) this.#field?.constrain?.(null);
        this.#field = field;
        this.#fieldProvider = provider;
        if (!this.#started) return;
        this.machine.notify();
        if (changed) this.#joinField(field);
    }

    #joinField(field: FieldContext | undefined) {
        if (!field) return;
        field.mounted?.(this);
        const constraint = this.fieldConstraint?.();
        if (constraint) field.constrain?.(constraint);
    }

    /** Connects the machine with the `connect` of the Zag package. */
    initApi(): Api {
        return this.zag.connect(this.machine.service, normalizeProps);
    }

    /** Renders the lists, then spreads the props of every part onto its elements. */
    render(): void {
        this.renderLists();
        for (const part of partsOf(this.api as object)) this.#renderElements(part);
        this.#renderOwnElements();
    }

    #renderElements(part: string, parent?: ParentNode) {
        for (const el of this.markers.parts(part, parent)) {
            const args = this.getPartArgs(part, el);
            if (args) this.renderPart(part, args, el);
        }
    }

    // the elements of your own, which only `parts` knows
    #renderOwnElements(parent?: ParentNode) {
        for (const part of Object.keys(this.#parts)) {
            if (!(getterName(part) in (this.api as object))) this.#renderElements(part, parent);
        }
    }

    /**
     * Renders one element of a part: its props, with what `parts` makes of them, and its text. A
     * component that renders a part itself calls it, so `parts` reaches that part too.
     *
     * @param part - The name of the part, e.g. `itemTrigger`.
     * @param args - The arguments of its getter.
     * @param el - The element.
     * @param defaults - What the component adds to the getter.
     */
    renderPart(
        part: string,
        args: Record<string, unknown>,
        el: HTMLElement,
        defaults?: PartDefaults
    ): void {
        const resolved = this.resolvePart(part, args, el, defaults);
        if (!resolved) return;
        this.spreadProps(el, resolved.props);
        if (resolved.text === undefined) return;
        // text, never `children`: Zag would write that with innerHTML
        const next = resolved.text || el.getAttribute('data-placeholder') || '';
        if (el.textContent !== next) el.textContent = next;
    }

    /**
     * What `part` gets for `args`, in the browser and, without `el`, on the server: the props of
     * `getPartProps()` with what `parts` makes of them, and the text.
     *
     * @returns `undefined` for a part without a getter that nothing else gives props or a text.
     */
    resolvePart(
        part: string,
        args: Record<string, unknown>,
        el?: HTMLElement,
        defaults: PartDefaults = {}
    ): { props: Attrs; text?: string } | undefined {
        // the text is of the arguments the getter got
        let used = args;
        const next = (changes?: Record<string, unknown>) => {
            used = { ...args, ...changes };
            const props = el ? this.getPartProps(part, used, el) : this.ssrPartProps(part, used);
            return props && defaults.props
                ? mergeProps(props, defaults.props)
                : (props ?? defaults.props);
        };
        const own = Object.hasOwn(this.#parts, part) ? this.#parts[part] : undefined;
        const result = own
            ? own({
                  args,
                  api: this.api,
                  component: this,
                  el,
                  next: changes => next(changes) ?? {},
              })
            : next();
        if (!result && defaults.text === undefined) return undefined;
        // `children` is a text Zag renders, such as Editable's preview, or one of `parts`
        const { children, ...props } = result ?? {};
        const text =
            typeof children === 'string' || typeof children === 'number'
                ? String(children)
                : (this.textOf(part, used) ?? defaults.text);
        return { props, text };
    }

    /**
     * The text of `part`, for a part that declares one, see `PartTexts`.
     *
     * @param part - The name of the part, e.g. `valueText`.
     */
    textOf(part: string, args: Record<string, unknown> = {}): string | undefined {
        return (this.constructor as typeof ZagComponent).texts[part]?.(this.api, args);
    }

    /**
     * Makes every list of the component hold one element per entry, see `ListOf` and `repeat()`.
     * `render()` calls it first, so the getters then reach every element of a list.
     */
    renderLists(): void {
        const lists = (this.constructor as typeof ZagComponent).lists;
        for (const list of Object.values(lists)) {
            const entries = typeof list === 'function' ? list(this.api) : list.entries(this.api);
            const parent =
                typeof list === 'function'
                    ? this.#listParent(entries)
                    : this.markers.optionalPart(list.in);
            if (!parent) continue;
            this.#repeat(parent, entries);
        }
    }

    /**
     * `repeat()` for parts of this instance, for a list whose elements `render()` fills itself.
     *
     * @param placed - Gets the element of every entry, new or kept.
     */
    protected renderList(
        parent: Element,
        entries: Entry[],
        placed: (el: HTMLElement, entry: Entry) => void
    ): void {
        this.#repeat(parent, entries, placed);
        // `render()` ran before these elements were there
        this.#renderOwnElements(parent);
    }

    #repeat(
        parent: Element,
        entries: Entry[],
        placed?: (el: HTMLElement, entry: Entry) => void
    ): void {
        const { componentName, id } = this.markers;
        repeatParts(parent, entries, {
            componentName,
            id,
            clone: cloneEntry,
            placed: (el, entry) => {
                this.#entryArgs.set(el, entry.args ?? {});
                placed?.(el, entry);
            },
        });
    }

    // where a list without `in` lives: around its templates, or around its first element
    #listParent(entries: Entry[]): Element | null {
        const parts = new Set(entries.map(entry => entry.part));
        const template = this.markers
            .parts<HTMLTemplateElement>('template')
            .find(t => parts.has(t.getAttribute('data-template-part') ?? ''));
        if (template) return template.parentElement;
        const [first] = entries;
        return first ? (this.markers.optionalPart(first.part)?.parentElement ?? null) : null;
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
        // the arguments of the entry the element belongs to, when a list placed it, unless a part
        // on the way has a value of its own: an item of another list inside the entry
        let key: string | null = null;
        for (let node: Element | null = el; node; node = node.parentElement) {
            const entryArgs = this.#entryArgs.get(node);
            if (entryArgs) {
                const own = key === null || key === node.getAttribute('data-value');
                return own ? { ...args, ...entryArgs } : args;
            }
            if (key === null && (node === el || this.markers.isPart(node))) {
                key = node.getAttribute('data-value');
            }
        }
        return args;
    }

    #readKey(el: Element, attr: string): string | null {
        for (let node: Element | null = el; node; node = node.parentElement) {
            if (node.hasAttribute(attr) && (node === el || this.markers.isPart(node))) {
                return node.getAttribute(attr);
            }
        }
        return null;
    }

    /**
     * The props of `part` for `args`: what the api's `get<Part>Props()` returns. Override it to change
     * what a part of your component gets, in the browser and in `ssr()` alike. It runs before the
     * props reach the element, on every render, so nothing is written twice. To change a part of one
     * instance, pass `parts` instead, see `PartFunctions`.
     *
     * @param part - The name of the getter, e.g. `itemTrigger` for `getItemTriggerProps()`.
     * @param args - The arguments of the getter.
     * @param el - The element, in the browser: Zag gives an `<a>` of a Toolbar's item part its
     *   own getter.
     * @returns The props, or `undefined` for a part without a getter.
     *
     * @example
     * ```ts
     * class HoverTabs extends Tabs {
     *     getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
     *         const props = super.getPartProps(part, args, el);
     *         if (part !== 'trigger' || !props) return props;
     *         return mergeProps(props, { onPointerEnter: () => this.api.setValue(String(args.value)) });
     *     }
     * }
     * ```
     */
    getPartProps(
        part: string,
        args: Record<string, unknown>,
        _el?: HTMLElement
    ): Attrs | undefined {
        const getter = (this.api as Record<string, unknown>)[getterName(part)];
        // on the api: the Form hands itself to `onSubmit` from there
        const props = typeof getter === 'function' ? getter.call(this.api, args) : undefined;
        const attrs = this.#field?.attrs;
        return props && attrs && part === (this.constructor as typeof ZagComponent).control
            ? mergeProps(props, attrs)
            : props;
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
     * const tabs = Tabs.ssr(Astro.locals.collector, { defaultValue: 'one' });
     * ---
     * <div {...tabs.root()}>
     *     <button {...tabs.trigger({ value: 'one' })}>One</button>
     * </div>
     * ```
     */
    static ssr<C extends ZagComponent<any, any>, const Own extends string = never>(
        this: ComponentClass<C>,
        collector: Collector,
        props: Partial<PropsOf<C>>,
        options?: SsrOptions<Own, ApiOf<C>>
    ): SsrResult<ApiOf<C>, PartOf<C> | Own> {
        return createSsr(this, collector, props, options);
    }
}

/**
 * Turns a Zag package, or a machine of your own, into a component class. The class spreads the props
 * of every part of the api, and its `ssr()` writes the same attributes on the server.
 *
 * @param name - The name of the component in camelCase, e.g. `tabs` or `toggleGroup`. For a Zag package
 * it is the name of its anatomy.
 * @param zag - The Zag package, or an object with a `machine` and a `connect()`, which gets its types
 * from the machine.
 * @param options - The keys of parts told apart by more than `value` and `index`, and the texts
 * of parts that show one.
 *
 * @example
 * ```ts
 * import * as tabs from '@zag-js/tabs';
 *
 * export class Tabs extends defineComponent('tabs', tabs) {}
 * ```
 *
 * @example
 * ```ts
 * export class Like extends defineComponent('like', {
 *     machine: createMachine<LikeSchema>({ … }),
 *     connect: ({ state, send }) => ({
 *         getTriggerProps: () => ({
 *             'aria-pressed': state.matches('liked'),
 *             onClick: () => send({ type: 'TOGGLE' }),
 *         }),
 *     }),
 * }) {}
 * ```
 */
// `machine` and `connect` on their own, so TypeScript knows the machine when it gets to `connect`
export function defineComponent<
    M extends MachineDefinition<any>,
    C extends (service: ServiceOf<M>, normalize: typeof normalizeProps) => any,
    Rest extends Omit<ZagModule, 'machine' | 'connect'>,
    Z extends ZagModule = { machine: M; connect: C } & Rest,
    Rules extends TranslationRules = {},
>(
    name: string,
    zag: { machine: M; connect: C } & Rest,
    options: DefineComponentOptions<ZagApi<Z>, Rules> = {}
): typeof ZagComponent<WithTexts<Partial<ZagProps<Z>>, Rules> & BaseProps, ZagApi<Z>, PartsOf<Z>> {
    assertComponentName(name);
    return class extends ZagComponent<
        WithTexts<Partial<ZagProps<Z>>, Rules> & BaseProps,
        ZagApi<Z>,
        PartsOf<Z>
    > {
        static componentName = name;
        static zag = zag as unknown as Z;
        static keys = (options.keys ?? {}) as Record<string, string[] | undefined>;
        static texts = (options.texts ?? {}) as Record<
            string,
            ((api: any, args: Record<string, unknown>) => string) | undefined
        >;
        static lists = (options.lists ?? {}) as Record<string, ListOf<any>>;
        static control = options.control as string | undefined;
        static translations = options.translations ?? {};
    };
}
