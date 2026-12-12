import { destroyWithin, type ComponentClass } from '../src';
import type { ZagComponent } from '../src/core/zag-component';
import { createCollector, type HtmlAttrs } from '../src/ssr';

/** Destroys every instance and forgets everything the store holds, for the next test. */
export function resetPage(): void {
    destroyWithin(document);
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('vanilla-primitives')];
    delete window.vanillaPrimitives;
}

export type PartArgs = Record<string, Array<Record<string, unknown> | undefined>>;

export interface RenderedPart {
    part: string;
    args: Record<string, unknown> | undefined;
    el: HTMLElement;
    ssr: HtmlAttrs;
}

/**
 * Renders the parts as the server would, one element per call of a part getter, and puts the
 * hydration data block in the head.
 */
export function renderOnServer(
    Ctor: ComponentClass<ZagComponent<any, any>> & { ssr: (...args: any[]) => any },
    props: Record<string, unknown>,
    parts: PartArgs
): RenderedPart[] {
    const collector = createCollector();
    const ssr = Ctor.ssr(collector, props);
    const rendered: RenderedPart[] = [];
    for (const [part, argsList] of Object.entries(parts)) {
        for (const args of argsList) {
            const attrs: HtmlAttrs = ssr[part](args);
            const el = document.createElement(
                /input$/i.test(part) ? 'input' : /select$/i.test(part) ? 'select' : 'div'
            );
            for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
            const text = ssr.text?.(part);
            if (text) el.textContent = text;
            document.body.append(el);
            rendered.push({ part, args, el, ssr: attrs });
        }
    }
    document.head.insertAdjacentHTML('beforeend', collector.toScript());
    return rendered;
}

/** The attributes of `el`, normalized like `normalize()` does. */
export function attributesOf(el: Element): HtmlAttrs {
    return normalize(
        Object.fromEntries([...el.attributes].map(({ name, value }) => [name, value]))
    );
}

/**
 * `attrs` as one form, where the server and the client write the same thing differently: a
 * boolean attribute as `disabled="disabled"` or `disabled=""`, and the declarations of `style`
 * in another order (the client's `spreadProps()` sets each property on its own).
 */
export function normalize(record: HtmlAttrs): HtmlAttrs {
    const attrs = Object.fromEntries(
        Object.entries(record).map(([name, value]) => [name, value === name ? '' : value])
    );
    if (attrs.style === undefined) return attrs;
    const { style } = document.createElement('div');
    style.cssText = attrs.style;
    const declarations = Array.from(
        style,
        property => `${property}: ${style.getPropertyValue(property)}`
    );
    return { ...attrs, style: declarations.toSorted().join('; ') };
}

/** `attrs` as they appear in an HTML opening tag, with a leading space. */
export function toAttributes(attrs: HtmlAttrs): string {
    return Object.entries(attrs)
        .map(([name, value]) => ` ${name}="${value.replaceAll('"', '&quot;')}"`)
        .join('');
}
