import { set, text, type Paint } from '../../paint/runtime';
import { collection, COLLECTION_ATTRIBUTES } from '../../paint/helpers';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// An open Select waits for the component: its position is only known once it mounts.
export const paint: Paint = {
    attributes: [...COLLECTION_ATTRIBUTES, 'data-placeholder-shown'],
    texts: ['valueText'],
    paint(context) {
        const { props, parts } = context;
        if (props.open ?? props.defaultOpen) return;
        const { values, labels } = collection(context);
        for (const el of parts('trigger')) {
            set(el, 'aria-expanded', 'false');
            set(el, 'data-placeholder-shown', values.length === 0);
        }
        for (const part of ['trigger', 'content', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', 'closed');
        }
        for (const el of parts('content')) set(el, 'hidden', true);
        for (const el of parts('valueText')) text(el, labels.join(', '));
    },
};
