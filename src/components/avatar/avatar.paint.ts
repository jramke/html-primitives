import { type Paint, type PaintChecks } from '../../paint/runtime';
import { browser, show } from './avatar.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The fallback shows until the image loaded.
export const paint: Paint = {
    paint({ parts }) {
        show(parts, 'loading');
    },
    browser,
};

export const checks: PaintChecks = {
    attributes: ['hidden', 'data-state', 'data-status'],
};
