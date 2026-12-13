import { set, type Paint, type PaintChecks, state } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Open or closed: a dialog needs no position, so an open one shows from the start too.
export const paint: Paint = {
    paint({ props, parts }) {
        const open = Boolean(props.open ?? props.defaultOpen);
        for (const part of ['backdrop', 'content']) {
            for (const el of parts(part)) {
                set(el, 'hidden', !open);
                set(el, 'data-state', state(open));
            }
        }
        for (const el of parts('trigger')) {
            set(el, 'data-state', state(open));
            set(el, 'aria-expanded', String(open));
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-expanded', 'hidden'],
};
