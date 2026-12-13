import { indicatorStyle, placeIndicator } from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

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

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['aria-selected', 'data-selected', 'hidden', 'data-activation-direction'],
    styles: { indicator: ['position', 'left', 'top'] },
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        // no tab was selected before: no direction to animate from
        for (const part of ['root', 'list', 'trigger', 'content', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-activation-direction', 'none');
        }
        for (const el of parts('trigger')) {
            const isSelected = key(el) === selected;
            set(el, 'aria-selected', String(isSelected));
            set(el, 'data-selected', isSelected);
        }
        for (const el of parts('content')) {
            const isSelected = key(el) === selected;
            set(el, 'data-selected', isSelected);
            set(el, 'hidden', !isSelected);
        }
        for (const el of parts('indicator')) {
            set(el, 'hidden', true);
            indicatorStyle(el, props.orientation === 'vertical');
        }
    },
    // over the selected trigger, where the component puts it once it mounts
    browser({ props, parts }) {
        const selected = props.value ?? props.defaultValue;
        const trigger = parts('trigger').find(el => el.getAttribute('data-value') === selected);
        const placed = parts('indicator').map(indicator =>
            placeIndicator(indicator, () => (trigger ? triggerRect(indicator, trigger) : null))
        );
        // while an indicator could not be measured, to style the selected tab in its place
        const pending = placed.length > 0 && !placed.includes(true);
        for (const el of parts('trigger')) set(el, 'data-indicator-pending', pending);
    },
};
