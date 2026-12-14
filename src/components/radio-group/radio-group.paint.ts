import { indicatorStyle } from '../../paint/indicator';
import {
    CONTROL_STATE_ATTRIBUTES,
    controlState,
    field,
    inputState,
    VISUALLY_HIDDEN_STYLES,
    visuallyHidden,
} from '../../paint/form';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';
import { browser } from './radio-group.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    control: true,
    paint({ props, parts, key, items }) {
        const selected = props.value ?? props.defaultValue;
        // an item is disabled with the group, or on its own
        const item = (el: Element) => ({
            ...props,
            disabled: props.disabled || items[key(el) ?? '']?.disabled,
        });
        for (const el of parts('root')) {
            controlState(el, props, ['disabled', 'invalid', 'required']);
            set(el, 'aria-disabled', props.disabled || null);
            set(el, 'aria-readonly', props.readOnly || null);
            set(el, 'aria-required', props.required || null);
        }
        for (const el of parts('label'))
            controlState(el, props, ['disabled', 'invalid', 'required']);
        for (const part of ['item', 'itemControl', 'itemText']) {
            for (const el of parts(part)) {
                set(el, 'data-state', key(el) === selected ? 'checked' : 'unchecked');
                controlState(el, item(el), ['disabled', 'invalid', 'readOnly']);
            }
        }
        for (const el of parts('itemHiddenInput')) {
            set(el, 'checked', key(el) === selected);
            field(el, props, 'radio', key(el));
            inputState(el, item(el));
            // a radio input says it only when it is invalid
            if (!props.invalid) set(el, 'aria-invalid', null);
            visuallyHidden(el);
        }
        for (const el of parts('indicator')) {
            set(el, 'hidden', true);
            // vertical unless told otherwise, as Zag's default
            indicatorStyle(el, props.orientation !== 'horizontal');
        }
    },
    browser,
};

export const checks: PaintChecks = {
    attributes: [
        'data-state',
        'checked',
        'hidden',
        'aria-disabled',
        'aria-readonly',
        'aria-required',
        ...CONTROL_STATE_ATTRIBUTES,
    ],
    styles: {
        itemHiddenInput: VISUALLY_HIDDEN_STYLES,
        indicator: ['position', 'left', 'top'],
    },
};
