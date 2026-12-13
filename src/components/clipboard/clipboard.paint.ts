import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Not copied yet: the indicator of the copied state hidden, the input read-only.
export const paint: Paint = {
    paint({ props, parts }) {
        // keyed by `copied` in the markup: data-copied="true" for the copied one
        for (const el of parts('indicator'))
            set(el, 'hidden', el.getAttribute('data-copied') === 'true');
        for (const el of parts('input')) {
            set(el, 'readonly', true);
            set(el, 'value', props.value ?? props.defaultValue ?? '');
            set(el, 'data-readonly', 'true');
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['hidden', 'readonly', 'data-readonly'],
};
