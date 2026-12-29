import { readHydrationDataBlocks } from './hydration';
import { markerPrefix } from './kebab';
import { bucket, own, store, type HydrationEntry } from './store';

/** The options of a `Template`. */
export interface TemplateOptions {
    /**
     * The value of the item the clone stands for, e.g. the index of a row or the value of a list
     * item. It sets `data-value` on every part in the clone of a component outside it (the item of
     * a list the clone joins), and replaces a `[]` in the `name` prop of the components inside it
     * with `[value]`, so `items[]` becomes `items[3]`.
     */
    value?: string;
}

/**
 * Clones the content of a `<template>`, for markup that does not exist when the server renders: the
 * rows of a list built from client state, search results, previews. It must have exactly one root
 * element. A `<script>` next to that one runs once and is in no clone.
 *
 * The components inside the `<template>` are rendered on the server with `{ stencil: true }`. Every
 * clone gives them ids of their own (`<id>:1`, `<id>:2`, …) and a copy of their hydration data, so
 * `mountAll()` mounts them once the clone is in the page. A component outside the clone that owns
 * parts in it, such as a list whose items it adds, renders them after its `refresh()`.
 *
 * The clone is a `DocumentFragment`: append it directly. `root` stays a valid reference to the
 * element after the insertion emptied the fragment.
 *
 * @example
 * ```ts
 * const row = new Template(document.querySelector('template#row')!, { value: String(index) });
 * list.append(row);
 * ```
 */
// A server imports this module too, Pagination does: there is no DocumentFragment to extend there,
// and no Template is ever built.
const Fragment = (
    typeof DocumentFragment === 'undefined' ? Object : DocumentFragment
) as typeof DocumentFragment;

/** @internal The entries of clones: their markup is the stencil's, and it mounts before a frame shows it. */
export const clones = new WeakSet<HydrationEntry>();

export class Template extends Fragment {
    /** The one root element of the clone. */
    readonly root: HTMLElement;

    /**
     * @param template - The `<template>` to clone.
     * @param options - See `TemplateOptions`.
     */
    constructor(template: HTMLTemplateElement, options: TemplateOptions = {}) {
        super();
        // Astro writes the script of a component into the template too. It runs once, in the page,
        // which starts the clones when the template has the only copy.
        const beside = [...template.content.children];
        document.head.append(...beside.filter(el => el.localName === 'script'));
        const content = template.content.cloneNode(true) as DocumentFragment;
        if (content.children.length !== 1) {
            throw new Error(
                `[html-primitives] A Template needs exactly one root element, found ${content.children.length}.`
            );
        }
        this.append(content);
        this.root = this.firstElementChild as HTMLElement;
        prepareClone(this.root, options.value);
    }
}

/** A stencil found in a clone: its component, its id and the id it gets in this clone. */
interface StencilRemap {
    name: string;
    entry: HydrationEntry;
    newId: string;
}

// The clone's own part markers say which instances it holds: `data-<component>-<part>="<id>"` with
// an entry for that id. A stencil entry is copied to a new id, any other one is the owner of a part.
function prepareClone(root: HTMLElement, value: string | undefined) {
    readHydrationDataBlocks(root.ownerDocument);
    const { entries } = store();
    const prefixes = Object.keys(entries).map(name => [markerPrefix(name), name]);
    const stencils = new Map<string, { name: string; entry: HydrationEntry }>();
    const ownerParts = new Set<Element>();

    const elements = [root, ...root.querySelectorAll('*')];
    for (const el of elements) {
        for (const { name: attr, value: id } of el.attributes) {
            for (const [prefix, name] of prefixes) {
                const entry = attr.startsWith(prefix) ? own(entries[name], id) : undefined;
                if (!entry) continue;
                if (entry.stencil) stencils.set(id, { name, entry });
                else ownerParts.add(el);
            }
        }
    }

    const remaps = remapStencils(stencils);
    for (const el of elements) {
        for (const attr of el.getAttributeNames()) {
            const remap = remaps.get(el.getAttribute(attr)!);
            if (remap && attr.startsWith('data-')) el.setAttribute(attr, remap.newId);
        }
    }
    for (const { name, entry, newId } of remaps.values()) {
        const props: HydrationEntry['props'] = { ...entry.props, id: newId };
        if (value !== undefined && typeof props.name === 'string') {
            props.name = props.name.replace('[]', () => `[${value}]`);
        }
        const { stencil, ...copy } = entry;
        const clone = { ...copy, props };
        clones.add(clone);
        bucket(entries, name)[newId] = clone;
    }

    if (value !== undefined) ownerParts.forEach(el => el.setAttribute('data-value', value));
}

/**
 * The new id of every stencil in one clone: its own id with a `:<n>` suffix, the same `n` for all,
 * the lowest that none of them has taken yet.
 */
function remapStencils(stencils: Map<string, { name: string; entry: HydrationEntry }>) {
    const { entries } = store();
    let n = 1;
    while ([...stencils].some(([id, { name }]) => own(entries[name], `${id}:${n}`))) n++;
    return new Map<string, StencilRemap>(
        [...stencils].map(([id, { name, entry }]) => [id, { name, entry, newId: `${id}:${n}` }])
    );
}
