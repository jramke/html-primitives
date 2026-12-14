import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it.
export const paint: Paint = {
    paint({ props, parts }) {
        for (const part of ['root', 'legend', 'helperText', 'errorText']) {
            for (const el of parts(part)) {
                set(el, 'data-disabled', Boolean(props.disabled));
                set(el, 'data-invalid', Boolean(props.invalid));
            }
        }
        for (const el of parts('root')) set(el, 'disabled', Boolean(props.disabled));
        for (const el of parts('errorText')) set(el, 'hidden', !props.invalid);
    },
};

export const checks: PaintChecks = {
    attributes: ['hidden', 'disabled', 'data-disabled', 'data-invalid'],
};
