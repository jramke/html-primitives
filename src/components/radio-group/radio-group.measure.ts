import { flag, placeIndicator } from '../../measure/dom';
import type { Measure } from '../../measure/page';

/** The indicator over the checked item, at the item's offset box. */
export const measure: Measure = (parts, props) => {
    const selected = props.value ?? props.defaultValue;
    const item = parts.queryAll('item').find(el => el.dataset.value === selected);
    const placed = parts.queryAll('indicator').map(indicator =>
        // vertical unless told otherwise, as Zag's default
        placeIndicator(indicator, props.orientation !== 'horizontal', () =>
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
        for (const el of parts.queryAll(part)) flag(el, 'data-indicator-pending', pending);
    }
};
