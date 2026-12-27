import { repeatParts, type Entry, type RepeatHost } from './repeat';
import { Template } from './template';

/**
 * Makes `parent` hold one element per entry, in order: the elements there stay, matched by their
 * part and their key (`data-value` or `data-index`), the missing ones are clones of the
 * `<template>` of their part, the rest leave. A template is marked with `template(part, when?)`
 * of the server getters, and `when` picks it for the entries whose arguments match. The clones
 * are `Template`s: the components inside get ids of their own and mount once they are in the page.
 *
 * @param parent - The element that holds the list and its templates.
 * @param entries - One per element, see `Entry`.
 * @param host - The `componentName` and `id` of the instance the parts belong to.
 * @returns The element of each entry's part, in order.
 *
 * @example
 * ```ts
 * mountAll('ruleList', ({ id, part }) => {
 *     const entries = rules.map((title, index) => ({ part: 'row', index, text: title }));
 *     repeat(part('list')!, entries, { componentName: 'ruleList', id });
 * });
 * ```
 */
export function repeat(parent: Element, entries: Entry[], host: RepeatHost): HTMLElement[] {
    return repeatParts(parent, entries, {
        clone: (template, entry) =>
            new Template(template, {
                value: entry.value ?? (entry.index !== undefined ? String(entry.index) : undefined),
            }).root,
        ...host,
    });
}
