import type { Attrs } from '@zag-js/vanilla';
import { areOnlyInside, trackRenderedElement, untrackRenderedElement } from './observe';
import { Markers } from './markers';
import type { Machine } from './machine';
import { forgetInstance, getInstance } from './mount';
import { spreadProps, spreadTextControlProps } from './spread-props';
import { getGlobals } from './hydration';
import { own, store, type Globals, type HydrationEntry } from './store';

/** The props every component takes: an `id` that is unique within the page. */
export interface BaseProps {
    /** Unique within the page. It is the value of every part attribute of the instance. */
    id?: string;
}

/** What a component gets besides its props. */
export interface ComponentOptions {
    /** The document the component renders into. The global `document` by default. */
    document?: Document;
}

/**
 * Base class of every component. A subclass builds its machine in `initMachine()`, connects it in
 * `initApi()` and spreads the props of its parts onto the DOM in `render()`. Call `init()` once to
 * start it. For a Zag machine, `defineComponent()` writes all three for you.
 *
 * @example
 * ```ts
 * class Counter extends Component<CounterProps, CounterApi> {
 *     static componentName = 'counter';
 *
 *     initMachine(props: CounterProps) {
 *         return new Machine(counter.machine, props);
 *     }
 *
 *     initApi() {
 *         return counter.connect(this.machine.service, normalizeProps);
 *     }
 *
 *     render() {
 *         const rootEl = this.optionalPart('root');
 *         if (rootEl) this.spreadProps(rootEl, this.api.getRootProps());
 *     }
 * }
 * ```
 */
export abstract class Component<
    Props extends BaseProps = any,
    Api = any,
    Part extends string = string,
> {
    /**
     * The name of the component in camelCase (`toggleGroup`). Its kebab form starts every part
     * attribute: `data-toggle-group-item`. Not `name`: every class has its own `Function.prototype.name`, which
     * would shadow an inherited `static name`.
     */
    static componentName: string;

    #machine?: Machine<any>;
    #markers?: Markers;
    #globals?: Globals;
    #api?: Api;
    #userProps?: Props & { id: string };
    // as you passed them, before `transformProps()`
    #props: Props;
    readonly #options: ComponentOptions;

    constructor(props: Props, options: ComponentOptions = {}) {
        this.#props = props;
        this.#options = options;
    }

    /**
     * The getter arguments of the items other than their value, by value, as the server recorded
     * them in the hydration data of this instance.
     */
    get items(): NonNullable<HydrationEntry['items']> {
        return own(own(store().entries, this.#entryName), this.userProps.id)?.items ?? {};
    }

    /**
     * @internal
     *
     * The props the server took from the Field around it, see `HydrationEntry.inherited`.
     */
    get inherited(): string[] {
        return own(own(store().entries, this.#entryName), this.userProps.id)?.inherited ?? [];
    }

    #entryName = '';

    /**
     * The name of its hydration data: the one it was mounted with, `ui:tabs` for a Tabs of a
     * collection, else its `componentName`. Set by `init()`.
     */
    get entryName(): string {
        return this.#entryName || this.getName();
    }

    /**
     * Another mounted instance of the same component, by id: for a component that composes
     * instances of itself, such as the submenus of a Menu.
     */
    protected getPeerInstance<C extends Component<any, any>>(id: string): C | undefined {
        return getInstance<C>(this.entryName, id);
    }

    /** Created by `init()`: reading it earlier throws. */
    get machine(): Machine<any> {
        return this.#requireInit(this.#machine, 'machine');
    }

    /** Created by `init()`: reading it earlier throws. */
    get api(): Api {
        return this.#requireInit(this.#api, 'api');
    }

    /** @internal Finds and marks the parts, by any name. */
    // not from `init()`: it only takes the name and the id, so the parts are there before the machine is
    get markers(): Markers {
        const { id } = this.#props;
        if (!this.#markers && !id) {
            throw new Error(`${this.getName()}: the \`id\` prop is required.`);
        }
        return (this.#markers ??= new Markers(this.getName(), id!, this.#options.document));
    }

    /**
     * The first element of a part of this instance, anywhere in the document. Throws when there is
     * none: `optionalPart()` is for a part that can be missing. Works before `init()` too, and so do
     * `optionalPart()`, `parts()` and `selector()`.
     *
     * @param name - The camelCase name of the part, e.g. `itemTrigger`. A component that knows its
     * parts takes only those, see `PartsOf`.
     * @param parent - Where to search, the whole document by default.
     */
    part<T extends Element = HTMLElement>(name: Part, parent?: ParentNode): T {
        return this.markers.part<T>(name, parent);
    }

    /**
     * The first element of a part of this instance, or `null` when there is none, see `part()`. Also
     * for a `render()` of your own, which can run once more after the elements left the page.
     */
    optionalPart<T extends Element = HTMLElement>(name: Part, parent?: ParentNode): T | null {
        return this.markers.optionalPart<T>(name, parent);
    }

    /** Every element of a part of this instance, see `part()`. */
    parts<T extends Element = HTMLElement>(name: Part, parent?: ParentNode): T[] {
        return this.markers.parts<T>(name, parent);
    }

    /**
     * The CSS selector of a part of this instance, for `closest()` and `matches()`. The same part of
     * another instance doesn't match.
     *
     * @example
     * ```ts
     * const row = document.activeElement?.closest<HTMLElement>(list.selector('item'));
     * ```
     */
    selector(name: Part): string {
        return this.markers.selector(name);
    }

    /**
     * What `transformProps()` made of the props, the ones `updateProps()` changed included. Created
     * by `init()`: reading it earlier throws.
     */
    get userProps(): Props & { id: string } {
        return this.#requireInit(this.#userProps, 'userProps');
    }

    /** The globals of the page as they were when the component started, on the server too, see `Globals`. */
    get globals(): Globals {
        return (this.#globals ??= getGlobals());
    }

    /** @internal The globals of the collector, set before `build()` on the server. */
    takeGlobals(globals: Globals): void {
        this.#globals = globals;
    }

    // `props` is only read when there is a default for it: `contract.json` lists the props a component reads
    #withGlobals(): Props {
        const props: Record<string, unknown> = {};
        for (const name of ['locale', 'dir']) {
            const value = this.globals[name];
            if (value != null && (this.#props as Record<string, unknown>)[name] === undefined) {
                props[name] = value;
            }
        }
        return Object.keys(props).length > 0
            ? ({ ...this.#props, ...props } as Props)
            : this.#props;
    }

    /** The `id` of the instance. */
    get id(): string {
        return this.markers.id;
    }

    #requireInit<T>(value: T | undefined, member: string): T {
        if (value === undefined) {
            throw new Error(
                `${this.getName()}: \`${member}\` was accessed before init(). Call init() first.`
            );
        }
        return value;
    }

    /** Creates the machine from the props. Called once by `init()`. */
    abstract initMachine(props: Props & { id: string }): Machine<any>;
    /** Connects the machine to its api. Called by `init()` and again after every state change. */
    abstract initApi(): Api;
    /** Spreads the props of every part onto its element. Called after every state change. */
    abstract render(): void;

    /**
     * Override to adjust the props before anything else sees them, e.g. to wrap a callback prop.
     * Runs first in `init()` and on every `updateProps()`, each time with all props.
     */
    transformProps(props: Props): Props {
        return props;
    }

    /**
     * @internal
     *
     * Builds the props, machine and api without touching the DOM, for `init()` and for rendering on
     * the server.
     */
    build(): this {
        const { id } = this;
        const props = this.transformProps(this.#withGlobals());
        if (props.id !== id) {
            throw new Error(
                `${this.getName()}: transformProps() changed the \`id\` from "${id}" to "${props.id}". Pass the \`id\` to the constructor.`
            );
        }
        this.#userProps = props as Props & { id: string };
        this.#entryName = store().mounting ?? this.getName();
        this.#machine = this.initMachine(this.#userProps);
        this.#api = this.initApi();
        return this;
    }

    /**
     * Builds the machine and api, renders once and starts the machine. Call it once after
     * constructing.
     *
     * @returns The instance itself.
     */
    // Not in the constructor on purpose: the hooks are overridden by subclasses, whose own field
    // initializers only run after `super()` returns.
    init(): this {
        this.build();
        this.render();
        this.machine.subscribe(() => {
            this.#api = this.initApi();
            this.#forgetDetachedElements();
            this.render();
        });
        this.machine.start();
        return this;
    }

    /** Renders again with no prop change behind it, e.g. after you changed the DOM yourself. */
    refresh(): void {
        this.machine.notify();
    }

    /** Changes props at runtime. Only the ones you pass change, the others stay. */
    updateProps(newProps: Partial<Props>): void {
        const previous = this.userProps as unknown as Record<string, unknown>;
        this.#props = { ...this.#props, ...newProps };
        this.#userProps = this.transformProps(this.#withGlobals()) as Props & { id: string };
        // what you passed and what `transformProps()` derives from it: the machine keeps the rest,
        // which its api may have changed since
        const changed = Object.entries(this.#userProps).filter(
            ([key, value]) => key in newProps || previous[key] !== value
        );
        this.machine.updateProps(Object.fromEntries(changed));
    }

    /** Stops the machine and forgets the instance: `mount()` mounts its id again. */
    destroy(): void {
        this.machine.stop();
        this.#renderedElements.forEach(el => this.#forgetRenderedElement(el));
        forgetInstance(this);
    }

    /** The `componentName` of the class. */
    getName(): string {
        return (this.constructor as typeof Component).componentName;
    }

    /** Applies the attributes and event handlers of a part's props to its element. */
    spreadProps(node: HTMLElement, attrs: Attrs): void {
        this.#rendersOnto(node);
        spreadProps(node, attrs, this.machine.scope.id);
    }

    /** `spreadTextControlProps()`: for a text control that mirrors what the user typed. */
    spreadTextControlProps(node: HTMLInputElement | HTMLTextAreaElement, attrs: Attrs): void {
        this.#rendersOnto(node);
        spreadTextControlProps(node, attrs, this.machine.scope.id);
    }

    // Every element the instance rendered onto, so it can be destroyed once all of them left the
    // page. That covers a component without a root element (Dialog) like any other.
    #renderedElements = new Set<Element>();

    #rendersOnto(el: Element) {
        if (this.#renderedElements.has(el)) return;
        this.#renderedElements.add(el);
        trackRenderedElement(el, this);
    }

    #forgetRenderedElement(el: Element) {
        this.#renderedElements.delete(el);
        untrackRenderedElement(el, this);
    }

    // A removed item of a list, so the set does not grow for the life of the instance. Not while
    // every part is detached: that instance is about to be destroyed.
    #forgetDetachedElements() {
        const detached = [...this.#renderedElements].filter(el => !el.isConnected);
        if (detached.length < this.#renderedElements.size) {
            detached.forEach(el => this.#forgetRenderedElement(el));
        }
    }

    /**
     * @internal
     *
     * Without `root`: whether every element the instance rendered onto has left the page. With
     * `root`: whether the ones still in the page are all inside `root`. False for an instance that
     * has no element to tell.
     */
    isRenderedOnlyInside(root?: Node): boolean {
        return areOnlyInside(this.#renderedElements, root);
    }
}
