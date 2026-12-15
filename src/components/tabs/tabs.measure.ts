import { flag, placeIndicator } from '../../measure/dom';
import type { Measure } from '../../measure/page';

// Zag's getTriggerRect(): the trigger's offset from the indicator's offset parent, scroll and
// borders on the way included
function triggerRect(indicator: HTMLElement, trigger: HTMLElement) {
    const container = indicator.offsetParent ?? trigger.offsetParent;
    let x = 0;
    let y = 0;
    let node: HTMLElement | null = trigger;
    while (node && node !== container) {
        x += node.offsetLeft;
        y += node.offsetTop;
        const parent = node.offsetParent as HTMLElement | null;
        for (
            let el: HTMLElement | null = node.parentElement;
            el && el !== parent;
            el = el.parentElement
        ) {
            x -= el.scrollLeft;
            y -= el.scrollTop;
        }
        if (parent && parent !== container) {
            x += parent.clientLeft - parent.scrollLeft;
            y += parent.clientTop - parent.scrollTop;
        }
        node = parent;
    }
    return { x, y, width: trigger.offsetWidth, height: trigger.offsetHeight };
}

/** The indicator over the selected trigger. */
export const measure: Measure = (parts, props) => {
    const selected = props.value ?? props.defaultValue;
    const triggers = parts.queryAll('trigger');
    const trigger = triggers.find(el => el.dataset.value === selected);
    const placed = parts
        .queryAll('indicator')
        .map(indicator =>
            placeIndicator(indicator, props.orientation === 'vertical', () =>
                trigger ? triggerRect(indicator, trigger) : null
            )
        );
    // while an indicator could not be measured, to style the selected tab in its place
    const pending = placed.length > 0 && !placed.includes(true);
    for (const el of triggers) flag(el, 'data-indicator-pending', pending);
};
