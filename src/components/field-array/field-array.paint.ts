import type { Paint, PaintChecks } from '../../paint/runtime';
import { browser } from './field-array.browser';

// Everything it paints depends on the rows in the page, see the browser step.
export const paint: Paint = {
    paint() {},
    browser,
};

export const checks: PaintChecks = { attributes: ['aria-disabled', 'data-disabled', 'hidden'] };
