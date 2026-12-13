import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['aria-selected', 'data-selected', 'hidden'],
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        for (const el of parts('trigger')) {
            const isSelected = key(el) === selected;
            set(el, 'aria-selected', String(isSelected));
            set(el, 'data-selected', isSelected);
        }
        for (const el of parts('content')) {
            const isSelected = key(el) === selected;
            set(el, 'data-selected', isSelected);
            set(el, 'hidden', !isSelected);
        }
        // shown once the component measured the selected trigger
        for (const el of parts('indicator')) set(el, 'hidden', true);
    },
};
