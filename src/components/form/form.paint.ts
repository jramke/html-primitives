import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts: ready, no status text.
export const paint: Paint = {
    paint({ parts }) {
        for (const el of parts('root')) {
            set(el, 'data-state', 'ready');
            // the fields validate, and show it, without the browser's bubbles
            set(el, 'novalidate', true);
        }
        for (const el of parts('content')) set(el, 'hidden', false);
        for (const el of parts('indicator'))
            set(el, 'hidden', el.getAttribute('data-value') !== 'ready');
        for (const part of ['errorText', 'successText']) {
            for (const el of parts(part)) set(el, 'hidden', true);
        }
    },
};

export const checks: PaintChecks = { attributes: ['data-state', 'novalidate', 'hidden'] };
