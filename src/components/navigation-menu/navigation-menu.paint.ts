import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Closed, as a navigation menu starts: its contents and viewport hidden, its triggers collapsed.
export const paint: Paint = {
    paint({ props, parts, key }) {
        const open: string | undefined = props.value ?? props.defaultValue;
        const isOpen = (el: Element) => Boolean(open) && key(el) === open;
        for (const part of ['item', 'trigger', 'content']) {
            for (const el of parts(part)) set(el, 'data-state', isOpen(el) ? 'open' : 'closed');
        }
        for (const el of parts('trigger')) set(el, 'aria-expanded', String(isOpen(el)));
        for (const el of parts('content')) set(el, 'hidden', !isOpen(el));
        // an open one waits for the component: its viewport is measured
        for (const part of ['viewport', 'indicator']) {
            for (const el of parts(part)) {
                set(el, 'data-state', 'closed');
                set(el, 'hidden', true);
            }
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-expanded', 'hidden'],
};
