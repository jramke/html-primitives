import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Closed; an open one waits for the component, its position is only known once it mounts.
export const paint: Paint = {
    attributes: ['data-state', 'hidden'],
    paint({ props, parts }) {
        if (props.open ?? props.defaultOpen) return;
        for (const part of ['trigger', 'content', 'arrow']) {
            for (const el of parts(part)) set(el, 'data-state', 'closed');
        }
        for (const el of parts('content')) set(el, 'hidden', true);
    },
};
