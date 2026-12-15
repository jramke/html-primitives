import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as its machine renders it.
export const paint: Paint = {
    paint({ props, parts }) {
        const disabled = Boolean(props.disabled || props.loading);
        const focusable = Boolean(props.focusableWhenDisabled);
        const state = props.loading ? 'loading' : disabled ? 'disabled' : 'idle';
        for (const el of parts('root')) {
            set(el, 'disabled', disabled && !focusable);
            set(el, 'aria-disabled', disabled && focusable ? 'true' : null);
            set(el, 'data-disabled', disabled);
            set(el, 'data-loading', Boolean(props.loading));
        }
        for (const el of parts('indicator'))
            set(el, 'hidden', el.getAttribute('data-value') !== state);
    },
};

export const checks: PaintChecks = {
    attributes: ['disabled', 'aria-disabled', 'data-disabled', 'data-loading', 'hidden'],
};
