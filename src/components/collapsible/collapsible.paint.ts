import { set, type Paint, type PaintChecks, state } from '../../paint/runtime';

const px = (value: unknown) => (typeof value === 'number' ? `${value}px` : (value as string));

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// With a collapsed size the closed content stays, cut to that size.
export const paint: Paint = {
    paint({ props, parts }) {
        const isOpen = Boolean(props.open ?? props.defaultOpen);
        const { collapsedHeight: height, collapsedWidth: width } = props;
        const collapsed = height != null || width != null;
        for (const part of ['root', 'trigger', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', state(isOpen));
        }
        for (const el of parts('trigger')) set(el, 'aria-expanded', String(isOpen));
        for (const el of parts('content')) {
            set(el, 'hidden', !isOpen && !collapsed);
            set(el, 'data-state', isOpen ? false : 'closed');
            set(el, 'data-has-collapsed-size', collapsed);
            if (height != null) el.style.setProperty('--collapsed-height', px(height));
            if (width != null) el.style.setProperty('--collapsed-width', px(width));
            if (isOpen) continue;
            if (collapsed) el.style.overflow = 'hidden';
            if (height != null) {
                el.style.minHeight = px(height);
                el.style.maxHeight = px(height);
            }
            if (width != null) {
                el.style.minWidth = px(width);
                el.style.maxWidth = px(width);
            }
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-expanded', 'hidden', 'data-has-collapsed-size'],
    styles: {
        content: [
            '--collapsed-height',
            '--collapsed-width',
            'overflow',
            'min-height',
            'max-height',
            'min-width',
            'max-width',
        ],
    },
};
