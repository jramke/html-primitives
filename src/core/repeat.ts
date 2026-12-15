// Lists of parts whose entries Zag derives: one element per entry, built from the `<template>` of
// its part. No Zag import: the paint step runs it too.

import { hasMarker, markerPrefix, toKebabCase } from './kebab';

/** One entry of a list: a part, its key, the arguments of its getter and the entries inside it. */
export interface Entry {
    /** The part the entry renders, e.g. `item`. */
    part: string;
    /** Its key, written as `data-value`. */
    value?: string;
    /** Its key when it has no value, written as `data-index`. */
    index?: number;
    /** The arguments of its getter; a template's condition is matched against them. */
    args?: Record<string, unknown>;
    /** Its text, written into an element `repeat()` creates for it; one already there keeps its own. */
    text?: string;
    /** The entries inside it, placed into its `into` part or into the part itself. */
    children?: Entry[];
    /** The part of this entry that holds `children`. */
    into?: string;
}

/** What `repeat()` needs to know of the instance whose list it renders. */
export interface RepeatHost {
    /** The camelCase name of the component, e.g. `pagination`. */
    componentName: string;
    /** The id of the instance. */
    id: string;
    /** Clones the content of a template, with ids of its own for the components inside. */
    clone?(template: HTMLTemplateElement, entry: Entry): Element;
    /** Called for each element of an entry, new or kept, e.g. to remember its arguments. */
    placed?(el: HTMLElement, entry: Entry): void;
}

// an element can have a value and an index, an entry is found by its value, else its index
const keysOf = (part: string, value?: string | null, index?: number | string | null) => {
    const keys: string[] = [];
    if (value != null) keys.push(`${part}\nv:${value}`);
    if (index != null) keys.push(`${part}\ni:${index}`);
    return keys.length ? keys : [part];
};

/** The element of an entry's part, and what is moved for it: the element itself or a wrapper around it. */
interface Placed {
    part: string;
    unit: Element;
    el: HTMLElement;
}

/** The marker of a template: `data-<component>-template="<id>"`. */
export function templateAttr(componentName: string): string {
    return `${markerPrefix(componentName)}template`;
}

/**
 * Whether an argument fits a condition: `error` or `=error` is equal, `!=0` is not equal, `>3`,
 * `>=3`, `<3` and `<=3` compare numbers as numbers and anything else as text, as ISO dates. A
 * missing argument fits only `!=`. Start a value that begins with one of the signs with `=`.
 */
export function fitsCondition(actual: unknown, condition: string): boolean {
    const [sign] = condition.match(/^(!=|>=|<=|>|<|=)?/)!;
    const expected = condition.slice(sign.length);
    if (actual == null) return sign === '!=';
    const value = String(actual);
    if (sign === '!=') return value !== expected;
    if (sign === '' || sign === '=') return value === expected;
    const numbers =
        value.trim() !== '' && expected.trim() !== '' && !isNaN(+value) && !isNaN(+expected);
    const order = numbers ? +value - +expected : value < expected ? -1 : value > expected ? 1 : 0;
    return sign === '>'
        ? order > 0
        : sign === '>='
          ? order >= 0
          : sign === '<'
            ? order < 0
            : order <= 0;
}

/**
 * The template of an entry among `templates`: the one for its part whose conditions fit its
 * arguments, the one with the most conditions when several fit. A condition is a
 * `data-when-<arg>` on the template, compared with the argument, or with the field of its `item`,
 * see `fitsCondition()`: `template('row', { index: '>=3' })`.
 */
export function templateFor(
    templates: HTMLTemplateElement[],
    entry: Entry
): HTMLTemplateElement | undefined {
    let best: HTMLTemplateElement | undefined;
    let bestCount = -1;
    for (const template of templates) {
        if (template.getAttribute('data-template-part') !== entry.part) continue;
        const conditions = template
            .getAttributeNames()
            .filter(name => name.startsWith('data-when-'));
        const fits = conditions.every(name => {
            const key = name
                .slice('data-when-'.length)
                .replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
            const args = entry.args ?? {};
            const item = args.item as Record<string, unknown> | undefined;
            const actual = key in args ? args[key] : item?.[key];
            return fitsCondition(actual, template.getAttribute(name) ?? '');
        });
        if (fits && conditions.length > bestCount) {
            best = template;
            bestCount = conditions.length;
        }
    }
    return best;
}

/**
 * Makes `parent` hold one element per entry, in order, before the first template in it:
 *
 * - an element already there for an entry is kept, found by its part and its key anywhere in the
 *   list, so an item rendered flat moves into its group;
 * - a missing one is cloned from the template of its part;
 * - an element whose entry is gone is removed, or hidden when no template could make it again, so
 *   what the server rendered is never lost.
 *
 * A part and its key name an element across the whole list, so give a nested entry a value, such as a
 * date. Entries with the same key get the elements with that key in their order.
 *
 * @returns The element of the part of each top-level entry, in order.
 */
export function repeatParts(parent: Element, entries: Entry[], host: RepeatHost): HTMLElement[] {
    const prefix = markerPrefix(host.componentName);
    const marker = (part: string) => `${prefix}${toKebabCase(part)}`;
    const find = (root: Element, part: string): HTMLElement | null =>
        (root.getAttribute(marker(part)) === host.id
            ? root
            : root.querySelector(
                  `[${marker(part)}="${CSS.escape(host.id)}"]`
              )) as HTMLElement | null;
    // what is placed for an element: itself, or its wrapper up to the list or a part around it
    const unitOf = (el: Element) => {
        let unit = el;
        while (
            unit.parentElement &&
            unit.parentElement !== parent &&
            !hasMarker(unit.parentElement, prefix, host.id)
        ) {
            unit = unit.parentElement;
        }
        return unit;
    };

    const parts = new Set<string>();
    const collect = (list: Entry[]) =>
        list.forEach(entry => (parts.add(entry.part), entry.children && collect(entry.children)));
    collect(entries);
    // and the parts of its templates, so an empty list still clears what it held
    for (const template of parent.querySelectorAll(
        `template[${templateAttr(host.componentName)}="${CSS.escape(host.id)}"]`
    )) {
        parts.add(template.getAttribute('data-template-part') ?? '');
    }
    // the elements there that no entry took yet, and every one of them by its keys
    const left = new Set<Placed>();
    const byKey = new Map<string, Placed[]>();
    for (const part of parts) {
        for (const el of parent.querySelectorAll<HTMLElement>(
            `[${marker(part)}="${CSS.escape(host.id)}"]`
        )) {
            if (el.closest('template')) continue;
            const found: Placed = { part, unit: unitOf(el), el };
            left.add(found);
            const [value, index] = [el.getAttribute('data-value'), el.getAttribute('data-index')];
            for (const key of keysOf(part, value, index)) {
                if (!byKey.has(key)) byKey.set(key, []);
                byKey.get(key)!.push(found);
            }
        }
    }

    const place = (container: Element, list: Entry[]): HTMLElement[] => {
        const own = `[${templateAttr(host.componentName)}="${CSS.escape(host.id)}"]`;
        const templates = [
            ...container.querySelectorAll<HTMLTemplateElement>(`:scope > template${own}`),
        ];
        const placed: Array<Placed & { entry: Entry }> = [];
        for (const entry of list) {
            const [key] = keysOf(entry.part, entry.value, entry.index);
            let found = byKey.get(key)?.find(candidate => left.delete(candidate));
            if (!found) {
                const template = templateFor(templates, entry);
                if (!template?.content.firstElementChild) continue;
                const unit = host.clone
                    ? host.clone(template, entry)
                    : (template.content.firstElementChild.cloneNode(true) as Element);
                const el = find(unit, entry.part);
                if (!el) continue;
                if (entry.value !== undefined) el.setAttribute('data-value', entry.value);
                else if (entry.index !== undefined)
                    el.setAttribute('data-index', String(entry.index));
                if (entry.text !== undefined) el.textContent = entry.text;
                found = { part: entry.part, unit, el };
            }
            // shown again, if an earlier call hid it
            found.unit.removeAttribute('hidden');
            placed.push({ ...found, entry });
        }

        // in order, before the templates, moving only what is not in place
        let cursor: Element | null =
            [...container.children].find(child => placed.some(p => p.unit === child)) ??
            templates[0] ??
            null;
        for (const { unit } of placed) {
            if (unit === cursor) cursor = cursor.nextElementSibling;
            else if (cursor) container.insertBefore(unit, cursor);
            else container.append(unit);
        }

        for (const { el, entry } of placed) {
            host.placed?.(el, entry);
            if (entry.children) {
                const into = entry.into ? find(el, entry.into) : el;
                if (into) place(into, entry.children);
            }
        }
        return placed.map(({ el }) => el);
    };

    const result = place(parent, entries);
    // what no entry asks for any more: gone, unless no template could make it again
    const templateParts = new Set(
        [
            ...parent.querySelectorAll(
                `template[${templateAttr(host.componentName)}="${CSS.escape(host.id)}"]`
            ),
        ].map(t => t.getAttribute('data-template-part'))
    );
    for (const { part, unit } of left) {
        if (templateParts.has(part)) unit.remove();
        else unit.setAttribute('hidden', '');
    }
    return result;
}
