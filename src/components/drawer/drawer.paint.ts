import { state } from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Open or closed, like a dialog: it needs no position.
export const paint: Paint = {
    attributes: ['data-state', 'aria-expanded', 'hidden', 'data-swipe-direction'],
    paint({ props, parts }) {
        const open = Boolean(props.open ?? props.defaultOpen);
        for (const part of ['backdrop', 'positioner', 'content']) {
            for (const el of parts(part)) {
                set(el, 'hidden', !open);
                set(el, 'data-state', state(open));
            }
        }
        for (const part of ['positioner', 'content']) {
            for (const el of parts(part))
                set(el, 'data-swipe-direction', props.swipeDirection ?? 'down');
        }
        for (const el of parts('trigger')) {
            set(el, 'data-state', state(open));
            set(el, 'aria-expanded', String(open));
        }
    },
};
