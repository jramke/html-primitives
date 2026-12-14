import { markerName, toKebabCase } from './kebab';

/**
 * Finds the parts of one instance. Every part carries `data-<component>-<part>="<id>"`, so a lookup
 * searches the whole document by default, which also finds content that sits away from the root.
 * A component has one as `this.hydrator`, a `mountAll()` callback gets one from `createHydrator()`.
 *
 * @example
 * ```ts
 * mountAll('rowList', ({ createHydrator }) => {
 *     const parts = createHydrator();
 *     parts.query('trigger')?.addEventListener('click', () => …);
 * });
 * ```
 */
export class Hydrator {
    readonly #doc: Document | undefined;

    /**
     * @param componentName - The camelCase name of the component, e.g. `toggleGroup`.
     * @param id - The `id` of the instance.
     * @param doc - The document to search. The global `document` by default.
     */
    constructor(
        readonly componentName: string,
        readonly id: string,
        doc?: Document
    ) {
        this.#doc = doc;
    }

    /** The document the parts are searched in. */
    get doc(): Document {
        return this.#doc ?? document;
    }

    /** The attribute that marks `part`, e.g. `data-toggle-group-item`. */
    attr(part: string): string {
        return `data-${markerName(this.componentName)}-${toKebabCase(part)}`;
    }

    /** The CSS selector of every element of `part` that belongs to this instance. */
    selector(part: string): string {
        return `[${this.attr(part)}="${CSS.escape(this.id)}"]`;
    }

    /**
     * The first element of `part`.
     *
     * @param part - The camelCase name of the part, e.g. `itemTrigger`.
     * @param parent - Where to search, the whole document by default.
     */
    query<T extends Element = HTMLElement>(part: string, parent: ParentNode = this.doc): T | null {
        return parent.querySelector<T>(this.selector(part));
    }

    /** Every element of `part`, see `query()`. */
    queryAll<T extends Element = HTMLElement>(part: string, parent: ParentNode = this.doc): T[] {
        return Array.from(parent.querySelectorAll<T>(this.selector(part)));
    }

    /**
     * Marks an element as `part` of this instance, for an element created in the browser.
     *
     * @param element - The element to mark.
     * @param part - The camelCase name of the part.
     * @param value - Sets `data-value`, for a part that exists once per item.
     */
    stamp(element: Element, part: string, value?: string): void {
        element.setAttribute(this.attr(part), this.id);
        if (value !== undefined) element.setAttribute('data-value', value);
    }

    /** Whether `el` is a part of this instance, not one of another component it also belongs to. */
    isPart(el: Element): boolean {
        const prefix = `data-${markerName(this.componentName)}-`;
        return el
            .getAttributeNames()
            .some(name => name.startsWith(prefix) && el.getAttribute(name) === this.id);
    }
}
