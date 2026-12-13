import { set, type Paint, type PaintChecks } from '../../paint/runtime';

const styles = (el: HTMLElement, declarations: Record<string, string>) => {
    for (const [name, value] of Object.entries(declarations)) el.style.setProperty(name, value);
};

const SCROLLBAR = {
    vertical: { top: '0px', bottom: 'var(--corner-height)', 'inset-inline-end': '0px' },
    horizontal: {
        'inset-inline-start': '0px',
        'inset-inline-end': 'var(--corner-width)',
        bottom: '0px',
    },
};

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Its layout: the viewport scrolls, the scrollbars lie over it instead of below the content.
export const paint: Paint = {
    paint({ parts }) {
        for (const el of parts('root')) el.style.position = 'relative';
        // scrolled to the start, until the component measured it
        for (const el of parts('viewport')) {
            el.style.overflow = 'auto';
            set(el, 'data-at-top', true);
            set(el, 'data-at-left', true);
        }
        for (const el of parts('content')) el.style.minWidth = 'fit-content';
        for (const el of parts('scrollbar')) {
            const orientation =
                el.getAttribute('data-orientation') === 'horizontal' ? 'horizontal' : 'vertical';
            styles(el, {
                position: 'absolute',
                'touch-action': 'none',
                'user-select': 'none',
                ...SCROLLBAR[orientation],
            });
        }
        for (const el of parts('thumb')) {
            if (el.getAttribute('data-orientation') === 'horizontal')
                el.style.width = 'var(--thumb-width)';
            else el.style.height = 'var(--thumb-height)';
        }
        for (const el of parts('corner')) {
            set(el, 'data-state', 'hidden');
            styles(el, {
                position: 'absolute',
                bottom: '0px',
                'inset-inline-end': '0px',
                width: 'var(--corner-width)',
                height: 'var(--corner-height)',
            });
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['data-at-top', 'data-at-left', 'data-state'],
    styles: {
        root: ['position'],
        viewport: ['overflow'],
        content: ['min-width'],
        scrollbar: [
            'position',
            'touch-action',
            'user-select',
            'top',
            'bottom',
            'inset-inline-start',
            'inset-inline-end',
        ],
        thumb: ['width', 'height'],
        corner: ['position', 'bottom', 'inset-inline-end', 'width', 'height'],
    },
};
