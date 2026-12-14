import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts. Its checkboxes take their checked state from its value.
export const paint: Paint = {
    control: true,
    provides: (props, checkbox) => {
        const value: string[] = props.value ?? props.defaultValue ?? [];
        const checked = value.includes(String(checkbox.value ?? 'on'));
        const max = props.maxSelectedValues;
        return {
            checked,
            name: props.name,
            disabled: props.disabled || (max != null && value.length >= max && !checked),
            readOnly: props.readOnly,
            invalid: props.invalid,
        };
    },
    paint({ props, parts }) {
        for (const part of ['root', 'label']) {
            for (const el of parts(part)) {
                set(el, 'data-disabled', Boolean(props.disabled));
                set(el, 'data-readonly', Boolean(props.readOnly));
                set(el, 'data-invalid', Boolean(props.invalid));
            }
        }
        for (const el of parts('root')) {
            set(el, 'aria-disabled', props.disabled ? true : null);
            set(el, 'aria-invalid', props.invalid ? true : null);
            set(el, 'aria-required', props.required ? true : null);
        }
    },
};

export const checks: PaintChecks = {
    attributes: [
        'data-disabled',
        'data-readonly',
        'data-invalid',
        'aria-disabled',
        'aria-invalid',
        'aria-required',
    ],
};
