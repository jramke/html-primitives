import { state } from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// A popup calendar starts closed, an inline one open; its grid is built once it mounts.
export const paint: Paint = {
    attributes: [
        'data-state',
        'aria-expanded',
        'hidden',
        'data-empty',
        'data-placeholder-shown',
        'data-inline',
    ],
    paint({ props, parts }) {
        const open = Boolean(props.inline || (props.open ?? props.defaultOpen));
        const empty = (props.value ?? props.defaultValue ?? []).length === 0;
        for (const part of ['root', 'label', 'input']) {
            for (const el of parts(part)) set(el, 'data-state', state(open));
        }
        for (const el of parts('root')) set(el, 'data-empty', empty);
        for (const part of ['control', 'input', 'trigger']) {
            for (const el of parts(part)) set(el, 'data-placeholder-shown', empty);
        }
        for (const el of parts('content')) {
            set(el, 'hidden', !open);
            set(el, 'data-state', state(open));
            set(el, 'data-inline', Boolean(props.inline));
        }
        for (const el of parts('trigger')) {
            set(el, 'data-state', state(open));
            set(el, 'aria-expanded', String(open));
        }
    },
};
