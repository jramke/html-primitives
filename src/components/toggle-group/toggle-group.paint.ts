import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['aria-pressed'],
    paint({ props, parts, key }) {
        const pressed = new Set<string>(props.value ?? props.defaultValue ?? []);
        for (const el of parts('item')) set(el, 'aria-pressed', String(pressed.has(key(el) ?? '')));
    },
};
