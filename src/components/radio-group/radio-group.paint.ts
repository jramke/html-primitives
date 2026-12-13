import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['data-state', 'checked', 'hidden'],
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        for (const part of ['item', 'itemControl', 'itemText']) {
            for (const el of parts(part)) {
                set(el, 'data-state', key(el) === selected ? 'checked' : 'unchecked');
            }
        }
        for (const el of parts('itemHiddenInput')) set(el, 'checked', key(el) === selected);
        // shown once the component measured the checked item
        for (const el of parts('indicator')) set(el, 'hidden', true);
    },
};
