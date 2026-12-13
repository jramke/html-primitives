import { visuallyHidden, VISUALLY_HIDDEN_STYLES } from '../../paint/helpers';
import type { Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The file input stays out of sight, the dropzone and the trigger open it.
export const paint: Paint = {
    attributes: [],
    styles: { hiddenInput: VISUALLY_HIDDEN_STYLES },
    paint({ parts }) {
        for (const el of parts('hiddenInput')) visuallyHidden(el);
    },
};
