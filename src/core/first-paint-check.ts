import { markerName, toKebabCase } from './kebab';

// What decides how a part looks before and after it mounts. `style` is left out: the browser may
// serialize the same properties in another order.
const SHOWN = [
    'hidden',
    'data-state',
    'aria-expanded',
    'aria-selected',
    'aria-pressed',
    'aria-checked',
    'data-selected',
    'data-disabled',
    'data-invalid',
    'data-readonly',
    'data-required',
    'data-pressed',
    'data-highlighted',
    'data-checked',
    'aria-current',
    'disabled',
];

// What Zag measures once it mounts, such as a scroll position, what an effect of another component
// sets, such as the `inert` of a collapsed Collapsible, or what it finds by looking for a part, such
// as the helper text a Field's control is described by: no server and no paint step knows it.
const MEASURED =
    /^(data-at-|data-overflow-|data-indicator-pending$|inert$|aria-describedby$|aria-labelledby$)/;
const MEASURED_PARTS: Record<string, true | string[]> = {
    'data-scroll-area-corner': true,
    // focusable once it overflows
    'data-scroll-area-viewport': ['tabindex'],
};

type Snapshot = Map<Element, Map<string, string | null>>;

/** @internal The attributes of every part of an instance, before it mounts. */
export function snapshotParts(name: string, id: string): Snapshot {
    const prefix = `data-${markerName(name)}-`;
    const snapshot: Snapshot = new Map();
    // ponytail: scans the whole document per instance, debug only
    for (const el of document.querySelectorAll('*')) {
        const names = el.getAttributeNames();
        if (!names.some(attr => attr.startsWith(prefix) && el.getAttribute(attr) === id)) continue;
        const attributes = new Map<string, string | null>();
        for (const attr of new Set([...names, ...SHOWN])) {
            if (attr !== 'style') attributes.set(attr, el.getAttribute(attr));
        }
        snapshot.set(el, attributes);
    }
    return snapshot;
}

/**
 * @internal
 *
 * Warns about every attribute the first render changed: the page showed the instance in another
 * state before it mounted. Attributes Zag adds that the page did not have are fine, unless they
 * change how a part looks. For an instance the server getters rendered (`withState`), Zag wrote
 * every attribute already, so any attribute the mount adds or changes is reported: an attribute
 * of the template that Zag overwrites, or props that differ in the browser.
 */
export function warnAboutChangedParts(
    name: string,
    id: string,
    before: Snapshot,
    withState = false
): void {
    const changes: string[] = [];
    for (const [el, attributes] of before) {
        const part = el
            .getAttributeNames()
            .find(attr => attr.startsWith(`data-${markerName(name)}-`));
        const measured = part ? MEASURED_PARTS[part] : undefined;
        if (measured === true) continue;
        const names = withState
            ? new Set([...attributes.keys(), ...el.getAttributeNames()])
            : attributes.keys();
        for (const attr of names) {
            const value = attributes.get(attr) ?? null;
            const now = el.getAttribute(attr);
            if (
                now === value ||
                attr === 'style' ||
                MEASURED.test(attr) ||
                measured?.includes(attr)
            ) {
                continue;
            }
            if (value === null && !withState && !SHOWN.includes(attr)) continue;
            changes.push(`[${part}] ${attr}: ${show(value)} → ${show(now)}`);
        }
    }
    if (changes.length === 0) return;
    console.warn(
        `[croquis] ${name} "${id}" ` +
            (withState
                ? `changed when it mounted, though the server rendered its state. An attribute of the template that Zag overwrites, or props that differ in the browser:\n  `
                : `looked different before it mounted. Render it with ssr(), or add its paint function, so the page shows the same from the start:\n  `) +
            changes.join('\n  ')
    );
}

const show = (value: string | null) => (value === null ? '(none)' : JSON.stringify(value));

/**
 * @internal
 *
 * Warns about a `<template>` of the instance that no entry can use: one without the element of
 * its part (or the root of the component the part is, a Toaster's `toast`), or one with the same
 * part and conditions as an earlier one in the same list, which never wins.
 */
export function warnAboutTemplates(name: string, id: string): void {
    const kebab = markerName(name);
    const seen = new Map<Element | null, Set<string>>();
    const problems: string[] = [];
    for (const template of document.querySelectorAll<HTMLTemplateElement>(
        `template[data-${kebab}-template="${CSS.escape(id)}"]`
    )) {
        const part = template.getAttribute('data-template-part') ?? '';
        const when = template
            .getAttributeNames()
            .filter(attr => attr.startsWith('data-when-'))
            .sort()
            .map(attr => `${attr.slice(10)}=${template.getAttribute(attr)}`)
            .join(', ');
        const label = `template('${part}'${when ? `, { ${when} }` : ''})`;
        const kebabPart = toKebabCase(part);
        if (
            !template.content.querySelector(
                `[data-${kebab}-${kebabPart}], [data-${kebabPart}-root]`
            )
        ) {
            problems.push(`${label} has no element of the ${part} part in it`);
        }
        // a list per parent: every row of a calendar holds a template of its cells
        const list = seen.get(template.parentElement) ?? new Set<string>();
        if (list.has(label)) problems.push(`${label} comes twice: the second is never used`);
        seen.set(template.parentElement, list.add(label));
    }
    if (problems.length === 0) return;
    console.warn(`[croquis] ${name} "${id}":\n  ${problems.join('\n  ')}`);
}
