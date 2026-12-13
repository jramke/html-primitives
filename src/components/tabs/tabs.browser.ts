// What only the browser knows before tabs mounts: a page rendered with state ships only this.
import { placeIndicator } from '../../paint/indicator';
import { set, type PaintContext } from '../../paint/runtime';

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

// over the selected trigger, where the component puts it once it mounts
export function browser({ props, parts }: PaintContext): void {
    const selected = props.value ?? props.defaultValue;
    const trigger = parts('trigger').find(el => el.getAttribute('data-value') === selected);
    const placed = parts('indicator').map(indicator =>
        placeIndicator(indicator, () => (trigger ? triggerRect(indicator, trigger) : null))
    );
    // while an indicator could not be measured, to style the selected tab in its place
    const pending = placed.length > 0 && !placed.includes(true);
    for (const el of parts('trigger')) set(el, 'data-indicator-pending', pending);
}
