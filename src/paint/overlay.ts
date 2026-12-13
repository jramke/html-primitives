import { set, type Paint, type PaintChecks } from './runtime';

// A closed overlay: its content and backdrop hidden, its trigger collapsed. An open one stays to
// the component, its position is only known once it mounts.
export function overlay(expanded: boolean, hidden: string[], stated: string[]): Paint {
    return {
        paint({ props, parts }) {
            if (props.open ?? props.defaultOpen) return;
            for (const part of hidden) for (const el of parts(part)) set(el, 'hidden', true);
            for (const part of [...hidden, ...stated]) {
                for (const el of parts(part)) set(el, 'data-state', 'closed');
            }
            if (expanded) for (const el of parts('trigger')) set(el, 'aria-expanded', 'false');
        },
    };
}

/** What an overlay's paint function writes. */
export const OVERLAY_CHECKS: PaintChecks = {
    attributes: ['data-state', 'aria-expanded', 'hidden'],
};
