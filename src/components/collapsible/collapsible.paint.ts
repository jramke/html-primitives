import { set, type Paint } from '../../paint/runtime';
import { state } from '../../paint/helpers';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['data-state', 'aria-expanded', 'hidden'],
    paint({ props, parts }) {
        const isOpen = Boolean(props.open ?? props.defaultOpen);
        for (const part of ['root', 'trigger', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', state(isOpen));
        }
        for (const el of parts('trigger')) set(el, 'aria-expanded', String(isOpen));
        for (const el of parts('content')) {
            set(el, 'hidden', !isOpen);
            set(el, 'data-state', isOpen ? false : 'closed');
        }
    },
};
