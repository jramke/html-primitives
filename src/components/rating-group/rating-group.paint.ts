import { field } from '../../paint/form';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Its items are keyed by `data-index`, from 1.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const value: number = props.value ?? props.defaultValue ?? -1;
        for (const el of parts('item')) {
            const index = Number(el.getAttribute('data-index'));
            const equal = Math.ceil(value) === index;
            set(el, 'data-highlighted', index <= value || equal);
            set(el, 'data-half', equal && Math.abs(value - index) === 0.5);
            set(el, 'data-checked', equal || (value <= 0 && index === 1));
            set(el, 'aria-checked', String(equal));
            set(el, 'aria-disabled', Boolean(props.disabled));
        }
        for (const el of parts('hiddenInput')) {
            set(el, 'hidden', true);
            field(el, props, 'text', String(value));
        }
    },
};

export const checks: PaintChecks = {
    attributes: [
        'data-highlighted',
        'data-half',
        'data-checked',
        'aria-checked',
        'aria-disabled',
        'hidden',
    ],
};
