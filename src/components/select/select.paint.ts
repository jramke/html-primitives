import { field, VISUALLY_HIDDEN_STYLES, visuallyHidden } from '../../paint/form';
import { collection, COLLECTION_ATTRIBUTES } from '../../paint/collection';
import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// An open Select waits for the component: its position is only known once it mounts.
export const paint: Paint = {
    control: true,
    paint(context) {
        const { props, parts } = context;
        for (const el of parts('hiddenSelect')) {
            visuallyHidden(el);
            field(el, props, null);
        }
        if (props.open ?? props.defaultOpen) return;
        const { values, labels } = collection(context);
        for (const el of parts('trigger')) {
            set(el, 'aria-expanded', 'false');
            set(el, 'aria-invalid', Boolean(props.invalid));
            set(el, 'aria-required', Boolean(props.required));
            set(el, 'data-placeholder-shown', values.length === 0);
        }
        for (const part of ['trigger', 'content', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', 'closed');
        }
        for (const el of parts('content')) set(el, 'hidden', true);
        for (const el of parts('valueText')) text(el, labels.join(', '));
    },
};

export const checks: PaintChecks = {
    attributes: [
        ...COLLECTION_ATTRIBUTES,
        'data-placeholder-shown',
        'aria-invalid',
        'aria-required',
    ],
    styles: { hiddenSelect: VISUALLY_HIDDEN_STYLES },
    texts: ['valueText'],
};
