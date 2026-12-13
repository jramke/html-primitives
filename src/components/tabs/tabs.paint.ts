import { indicatorStyle } from '../../paint/indicator';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';
import { browser } from './tabs.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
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
    browser,
};

export const checks: PaintChecks = {
    attributes: ['aria-selected', 'data-selected', 'hidden', 'data-activation-direction'],
    styles: { indicator: ['position', 'left', 'top'] },
};
