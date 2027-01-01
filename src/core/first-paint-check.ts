import { hasMarker, markerPrefix, toKebabCase } from './kebab';
import { warn } from './warn';

/**
 * @internal
 *
 * The first state a template writes: what decides how a part looks before and after it mounts, and
 * what a form submits or assistive technology reads until then.
 * `style` is left out: the browser may serialize the same properties in another order.
 */
export const SHOWN = [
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
    'checked',
    'required',
    'aria-disabled',
    'aria-invalid',
];

/** @internal What a template may leave out: an attribute that is missing looks like one that says "off". */
export const OFF = /^(false|closed|unchecked|idle)$/;
const look = (value: string | null) => (value === null || OFF.test(value) ? null : value);

// What no server knows: what Zag measures once it mounts, such as a scroll position, what an effect
// of another component sets, such as the `inert` of a collapsed Collapsible, or what it finds by
// looking for a part, such as the helper text a Field's control is described by.
const MEASURED =
    /^(data-at-|data-overflow-|data-indicator-pending$|inert$|aria-describedby$|aria-labelledby$)/;
const MEASURED_PARTS: Record<string, true | string[]> = {
    'data-scroll-area-corner': true,
    // focusable once it overflows
    'data-scroll-area-viewport': ['tabindex'],
    // shown once they are placed or loaded
    'data-tabs-indicator': ['hidden'],
    'data-radio-group-indicator': ['hidden'],
    // without a tabindex if something in the panel is focusable
    'data-tabs-content': ['tabindex'],
    // hidden with its content, once it knows that there is a viewport
    'data-popover-arrow': ['hidden'],
    'data-avatar-root': true,
    'data-avatar-image': true,
    'data-avatar-fallback': true,
};

type Snapshot = Map<Element, Map<string, string | null>>;

/** @internal The attributes of every part of an instance, before it mounts. */
export function snapshotParts(name: string, id: string): Snapshot {
    const prefix = markerPrefix(name);
    const snapshot: Snapshot = new Map();
    // ponytail: scans the whole document per instance, debug only
    for (const el of document.querySelectorAll('*')) {
        if (!hasMarker(el, prefix, id)) continue;
        const attributes = new Map<string, string | null>();
        for (const attr of new Set([...el.getAttributeNames(), ...SHOWN])) {
            if (attr !== 'style') attributes.set(attr, el.getAttribute(attr));
        }
        snapshot.set(el, attributes);
    }
    return snapshot;
}

/**
 * @internal
 *
 * Warns about every attribute the first render changed that decides how a part looks, or that the
 * page had with another value: until then the page showed the instance in another state.
 */
export function warnAboutChangedParts(name: string, id: string, before: Snapshot): void {
    const changes: string[] = [];
    for (const [el, attributes] of before) {
        const part = el.getAttributeNames().find(attr => attr.startsWith(markerPrefix(name)));
        const measured = part ? MEASURED_PARTS[part] : undefined;
        if (measured === true) continue;
        for (const [attr, value] of attributes) {
            const now = el.getAttribute(attr);
            if (look(now) === look(value) || MEASURED.test(attr) || measured?.includes(attr)) {
                continue;
            }
            // an attribute the page did not have and that does not show
            if (value === null && !SHOWN.includes(attr)) continue;
            changes.push(`[${part}] ${attr}: ${show(value)} → ${show(now)}`);
        }
    }
    if (changes.length === 0) return;
    warn(
        `${name} "${id}" looked different before it mounted. Write this state in the template, or render it with ssr(), so the page shows the same from the start:\n  ${changes.join('\n  ')}`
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
    const prefix = markerPrefix(name);
    const seen = new Map<Element | null, Set<string>>();
    const problems: string[] = [];
    for (const template of document.querySelectorAll<HTMLTemplateElement>(
        `template[${prefix}template="${CSS.escape(id)}"]`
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
        if (!template.content.querySelector(`[${prefix}${kebabPart}], [data-${kebabPart}-root]`)) {
            problems.push(`${label} has no element of the ${part} part in it`);
        }
        // a list per parent: every row of a calendar holds a template of its cells
        const list = seen.get(template.parentElement) ?? new Set<string>();
        if (list.has(label)) problems.push(`${label} comes twice: the second is never used`);
        seen.set(template.parentElement, list.add(label));
    }
    if (problems.length === 0) return;
    warn(`${name} "${id}":\n  ${problems.join('\n  ')}`);
}
