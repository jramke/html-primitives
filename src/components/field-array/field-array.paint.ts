import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts: the triggers at the bounds, the empty state.
export const paint: Paint = {
    paint({ props, parts, all }) {
        const rows = all('item').length;
        const full = props.maxItems != null && rows >= props.maxItems;
        const least = rows <= (props.minItems ?? 0);
        for (const el of parts('addTrigger')) {
            set(el, 'aria-disabled', full ? true : null);
            set(el, 'data-disabled', full);
        }
        for (const el of parts('removeTrigger')) {
            set(el, 'aria-disabled', least ? true : null);
            set(el, 'data-disabled', least);
        }
        for (const el of parts('emptyState')) set(el, 'hidden', rows > 0);
    },
};

export const checks: PaintChecks = { attributes: ['aria-disabled', 'data-disabled', 'hidden'] };
