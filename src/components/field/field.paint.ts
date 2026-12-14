import { controlState, CONTROL_STATE_ATTRIBUTES } from '../../paint/form';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';

const PARTS = ['root', 'label', 'control', 'helperText', 'errorText', 'indicator'];

// The initial state before it mounts, as the field's machine renders it.
export const paint: Paint = {
    provides: props => ({
        disabled: props.disabled,
        readOnly: props.readOnly,
        required: props.required,
        invalid: props.invalid,
        name: props.name,
    }),
    paint({ props, parts, all }) {
        // a native control the server rendered with a value
        const filled = all('control').some(
            el => 'value' in el && (el as HTMLInputElement).value !== ''
        );
        for (const part of PARTS) {
            for (const el of parts(part)) {
                controlState(el, props);
                set(el, 'data-filled', filled);
            }
        }
        for (const el of parts('root')) set(el, 'data-name', props.name ?? null);
        for (const el of parts('control')) {
            set(el, 'disabled', Boolean(props.disabled));
            set(el, 'required', Boolean(props.required));
            // what a form sent before the page mounts reads from it
            if (['input', 'textarea', 'select'].includes(el.localName) && props.name) {
                set(el, 'name', props.name);
            }
            if (el.localName === 'input' || el.localName === 'textarea') {
                set(el, 'readonly', Boolean(props.readOnly));
            }
            if (props.invalid) set(el, 'aria-invalid', true);
        }
        // an error text without a `match` shows the messages of an invalid field; a narrowed one
        // waits for the validity of the control, which only the browser knows
        for (const el of parts('errorText')) {
            set(
                el,
                'hidden',
                !(props.invalid && !props.disabled && !el.hasAttribute('data-match'))
            );
        }
        for (const el of parts('indicator')) {
            const type = el.getAttribute('data-type');
            const shown =
                type === 'required' ? props.required : type === 'invalid' && props.invalid;
            set(el, 'hidden', !shown);
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['hidden', 'data-filled', 'data-name', 'readonly', ...CONTROL_STATE_ATTRIBUTES],
};
