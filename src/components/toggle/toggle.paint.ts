import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['aria-pressed', 'data-pressed'],
    paint({ props, parts }) {
        const pressed = Boolean(props.pressed ?? props.defaultPressed);
        for (const el of parts('root')) {
            set(el, 'aria-pressed', String(pressed));
            set(el, 'data-pressed', pressed);
        }
        for (const el of parts('indicator')) set(el, 'data-pressed', pressed);
    },
};
