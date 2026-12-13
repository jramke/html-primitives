import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['data-state', 'checked', 'hidden'],
    paint({ props, parts }) {
        const checked = props.checked ?? props.defaultChecked ?? false;
        const value =
            checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked';
        for (const part of ['root', 'control', 'indicator', 'label']) {
            for (const el of parts(part)) set(el, 'data-state', value);
        }
        for (const el of parts('indicator')) set(el, 'hidden', !checked);
        for (const el of parts('hiddenInput')) set(el, 'checked', checked === true);
    },
};
