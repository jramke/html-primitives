import { field } from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The password hidden or shown, as `visible` says.
export const paint: Paint = {
    attributes: ['data-state', 'type'],
    paint({ props, parts }) {
        const visible = Boolean(props.visible ?? props.defaultVisible);
        for (const part of ['input', 'visibilityTrigger', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', visible ? 'visible' : 'hidden');
        }
        for (const el of parts('input')) field(el, props, visible ? 'text' : 'password');
        for (const el of parts('visibilityTrigger')) set(el, 'type', 'button');
    },
};
