import { CONTROL_STATE_ATTRIBUTES, controlState, field } from '../../paint/form';
import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';
import { browser, layout, type Size } from './slider.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    control: true,
    paint(context) {
        const { props, parts } = context;
        const size: Size | null =
            typeof props.thumbSize === 'number'
                ? { width: props.thumbSize, height: props.thumbSize }
                : (props.thumbSize ?? null);
        const values = layout(context, size);
        for (const part of ['root', 'label', 'control', 'track', 'range', 'thumb', 'valueText']) {
            for (const el of parts(part)) controlState(el, props, ['disabled', 'invalid']);
        }
        for (const el of parts('thumb')) {
            set(el, 'aria-valuenow', String(values[Number(el.getAttribute('data-index') ?? 0)]));
            set(el, 'aria-disabled', props.disabled || null);
            set(el, 'aria-invalid', props.invalid || null);
            set(el, 'aria-readonly', props.readOnly || null);
        }
        for (const el of parts('valueText')) text(el, values.join(', '));
        // one input per thumb, named `name[]` when there are several
        const name = props.name && values.length > 1 ? `${props.name}[]` : props.name;
        for (const el of parts('hiddenInput')) {
            set(el, 'hidden', true);
            field(
                el,
                props,
                'text',
                String(values[Number(el.getAttribute('data-index') ?? 0)]),
                name
            );
        }
    },
    browser,
};

export const checks: PaintChecks = {
    attributes: [
        'hidden',
        'aria-valuenow',
        'aria-disabled',
        'aria-invalid',
        'aria-readonly',
        ...CONTROL_STATE_ATTRIBUTES,
    ],
    styles: {
        root: [
            '--slider-thumb-offset-0',
            '--slider-thumb-offset-1',
            '--slider-thumb-transform',
            '--slider-range-start',
            '--slider-range-end',
        ],
        thumb: ['visibility', 'position', 'transform', 'inset-inline-start', 'bottom'],
        range: ['position', 'left', 'right', 'top', 'bottom'],
    },
    texts: ['valueText'],
};
