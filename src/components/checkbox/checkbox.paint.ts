import {
    CONTROL_STATE_ATTRIBUTES,
    controlState,
    field,
    inputState,
    VISUALLY_HIDDEN_STYLES,
    visuallyHidden,
} from '../../paint/form';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const checked = props.checked ?? props.defaultChecked ?? false;
        const value =
            checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked';
        for (const part of ['root', 'control', 'indicator', 'label']) {
            for (const el of parts(part)) {
                set(el, 'data-state', value);
                controlState(el, props);
            }
        }
        for (const el of parts('indicator')) set(el, 'hidden', !checked);
        for (const el of parts('hiddenInput')) {
            set(el, 'checked', checked === true);
            field(el, props, 'checkbox', props.value ?? 'on');
            inputState(el, props);
            visuallyHidden(el);
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'checked', 'hidden', ...CONTROL_STATE_ATTRIBUTES],
    styles: { hiddenInput: VISUALLY_HIDDEN_STYLES },
};
