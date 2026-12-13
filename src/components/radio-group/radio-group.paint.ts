import {
    CONTROL_STATE_ATTRIBUTES,
    controlState,
    field,
    indicatorStyle,
    inputState,
    placeIndicator,
    VISUALLY_HIDDEN_STYLES,
    visuallyHidden,
} from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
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
    // over the checked item, measured as the component does: the item's offset box
    browser({ props, parts }) {
        const selected = props.value ?? props.defaultValue;
        const item =
            selected == null
                ? undefined
                : parts('item').find(el => el.getAttribute('data-value') === selected);
        const placed = parts('indicator').map(indicator =>
            placeIndicator(indicator, () =>
                item
                    ? {
                          x: item.offsetLeft,
                          y: item.offsetTop,
                          width: item.offsetWidth,
                          height: item.offsetHeight,
                      }
                    : null
            )
        );
        // while an indicator of a checked item could not be measured
        const pending = item !== undefined && placed.length > 0 && !placed.includes(true);
        for (const part of ['item', 'itemControl', 'itemText']) {
            for (const el of parts(part)) set(el, 'data-indicator-pending', pending);
        }
    },
};
