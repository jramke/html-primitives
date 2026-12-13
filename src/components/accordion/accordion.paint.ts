import { set, type Paint, type PaintChecks, state } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    paint({ props, items, parts, key }) {
        const open = new Set<string>(props.value ?? props.defaultValue ?? []);
        const item = (el: Element) => {
            const value = key(el) ?? '';
            return {
                open: open.has(value),
                disabled: Boolean(items[value]?.disabled ?? props.disabled),
            };
        };
        for (const part of ['item', 'itemHeader', 'itemIndicator']) {
            for (const el of parts(part)) {
                const { open: isOpen, disabled } = item(el);
                set(el, 'data-state', state(isOpen));
                set(el, 'data-disabled', disabled);
            }
        }
        for (const el of parts('itemTrigger')) {
            const { open: isOpen, disabled } = item(el);
            set(el, 'data-state', state(isOpen));
            set(el, 'aria-expanded', String(isOpen));
            set(el, 'disabled', disabled);
        }
        // the item's collapsible: open content shows without a state, so no animation runs on load
        for (const el of parts('itemContent')) {
            const { open: isOpen, disabled } = item(el);
            set(el, 'hidden', !isOpen);
            set(el, 'data-state', isOpen ? false : 'closed');
            set(el, 'data-disabled', disabled);
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-expanded', 'disabled', 'data-disabled', 'hidden'],
};
