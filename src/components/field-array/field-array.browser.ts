// The triggers at the bounds and the empty state, from the rows in the page: what only the browser
// knows, also for an instance a server rendered with state.
import { set, type PaintContext } from '../../paint/runtime';

export function browser({ props, parts, all }: PaintContext): void {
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
}
