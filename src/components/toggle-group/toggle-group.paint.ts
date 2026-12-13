import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    paint({ props, parts, key }) {
        const pressed = new Set<string>(props.value ?? props.defaultValue ?? []);
        for (const el of parts('item')) {
            const isPressed = pressed.has(key(el) ?? '');
            set(el, 'aria-pressed', String(isPressed));
            set(el, 'data-pressed', isPressed);
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['aria-pressed', 'data-pressed'],
};
