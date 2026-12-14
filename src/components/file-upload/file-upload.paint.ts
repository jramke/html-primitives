import { field, VISUALLY_HIDDEN_STYLES, visuallyHidden } from '../../paint/form';
import type { Paint, PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The file input stays out of sight, the dropzone and the trigger open it.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        for (const el of parts('hiddenInput')) {
            visuallyHidden(el);
            field(el, props, 'file');
        }
    },
};

export const checks: PaintChecks = {
    attributes: [],
    styles: { hiddenInput: VISUALLY_HIDDEN_STYLES },
};
