import { collection, COLLECTION_ATTRIBUTES } from '../../paint/collection';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    control: true,
    paint(context) {
        const { props, parts } = context;
        if (props.open ?? props.defaultOpen) return;
        const { labels } = collection(context);
        for (const part of ['input', 'trigger']) {
            for (const el of parts(part)) {
                set(el, 'aria-expanded', 'false');
                set(el, 'data-state', 'closed');
            }
        }
        for (const el of parts('content')) {
            set(el, 'hidden', true);
            set(el, 'data-state', 'closed');
        }
        // the input shows the label of the selection
        const label =
            props.inputValue ??
            props.defaultInputValue ??
            (props.multiple ? '' : (labels[0] ?? ''));
        for (const el of parts('input')) {
            set(el, 'type', 'text');
            set(el, 'value', label);
        }
    },
};

export const checks: PaintChecks = {
    attributes: [...COLLECTION_ATTRIBUTES, 'value'],
};
