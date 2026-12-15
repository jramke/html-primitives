import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';
import { formatCountText, getOverLimit } from './input.count';

const LIMIT = ['data-max-length-behavior', 'data-at-limit', 'data-over-limit'];

/** @internal The paint function of Input and Textarea, as their machines render the first state. */
export function textControlPaint(control: 'input' | 'textarea'): Paint {
    return {
        control: true,
        paint({ props, parts, all }) {
            // what the server rendered into the control, else the props
            const el = all(control)[0];
            const rendered =
                control === 'input' ? el?.getAttribute('value') : el?.textContent || null;
            const value: string = rendered ?? props.value ?? props.defaultValue ?? '';
            const max: number | undefined = props.maxLength;
            const behavior = props.maxLengthBehavior ?? 'block';
            const over = getOverLimit(value.length, max, behavior);
            const invalid = props.invalid ?? (behavior === 'invalid' && over > 0);
            const limits = (target: Element) => {
                set(target, LIMIT[0], max == null ? null : behavior);
                set(target, LIMIT[1], max != null && value.length === max);
                set(target, LIMIT[2], over > 0);
            };
            const state = (target: Element) => {
                set(target, 'data-invalid', Boolean(invalid));
                set(target, 'data-disabled', Boolean(props.disabled));
                set(target, 'data-readonly', Boolean(props.readOnly));
            };
            for (const target of parts('root')) {
                state(target);
                limits(target);
            }
            for (const target of parts(control)) {
                state(target);
                limits(target);
                set(target, 'name', props.name ?? null);
                if (control === 'input') set(target, 'value', value);
                set(target, 'disabled', Boolean(props.disabled));
                set(target, 'readonly', Boolean(props.readOnly));
                set(target, 'required', Boolean(props.required));
                set(target, 'maxlength', behavior === 'block' && max != null ? String(max) : null);
                set(target, 'aria-invalid', invalid ? 'true' : null);
            }
            for (const target of parts('label')) {
                set(target, 'data-invalid', Boolean(invalid));
                set(target, 'data-disabled', Boolean(props.disabled));
                set(target, 'data-required', Boolean(props.required));
            }
            for (const target of parts('wordCount')) {
                limits(target);
                set(target, 'aria-hidden', 'true');
                text(target, formatCountText(props.translations, value.length, max, over) ?? '');
            }
        },
    };
}

/** @internal */
export const textControlChecks: PaintChecks = {
    attributes: [
        ...LIMIT,
        'data-invalid',
        'data-disabled',
        'data-readonly',
        'data-required',
        'disabled',
        'readonly',
        'required',
        'maxlength',
        'aria-invalid',
        'aria-hidden',
    ],
    texts: ['wordCount'],
};
