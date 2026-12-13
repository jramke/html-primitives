// What only the browser knows before radio-group mounts: a page rendered with state ships only this.
import { placeIndicator } from '../../paint/indicator';
import { set, type PaintContext } from '../../paint/runtime';

// over the checked item, measured as the component does: the item's offset box
export function browser({ props, parts }: PaintContext): void {
    const selected = props.value ?? props.defaultValue;
    const item =
        selected == null
            ? undefined
            : parts('item').find(el => el.getAttribute('data-value') === selected);
    const placed = parts('indicator').map(indicator =>
        placeIndicator(indicator, () =>
            item
                ? {
                      x: item.offsetLeft,
                      y: item.offsetTop,
                      width: item.offsetWidth,
                      height: item.offsetHeight,
                  }
                : null
        )
    );
    // while an indicator of a checked item could not be measured
    const pending = item !== undefined && placed.length > 0 && !placed.includes(true);
    for (const part of ['item', 'itemControl', 'itemText']) {
        for (const el of parts(part)) set(el, 'data-indicator-pending', pending);
    }
}
