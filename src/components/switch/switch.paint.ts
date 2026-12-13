import {
    CONTROL_STATE_ATTRIBUTES,
    controlState,
    field,
    inputState,
    VISUALLY_HIDDEN_STYLES,
    visuallyHidden,
} from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['data-state', 'checked', ...CONTROL_STATE_ATTRIBUTES],
    styles: { hiddenInput: VISUALLY_HIDDEN_STYLES },
    paint({ props, parts }) {
        const checked = Boolean(props.checked ?? props.defaultChecked);
        for (const part of ['root', 'control', 'thumb', 'label']) {
            for (const el of parts(part)) {
                set(el, 'data-state', checked ? 'checked' : 'unchecked');
                controlState(el, props);
            }
        }
        for (const el of parts('hiddenInput')) {
            set(el, 'checked', checked);
            field(el, props, 'checkbox', props.value ?? 'on');
            inputState(el, props);
            visuallyHidden(el);
        }
    },
};
