import { set, type Paint, type PaintChecks } from '../../paint/runtime';
import { repeatParts } from '../../core/repeat';
import { contentEntries } from './marquee.copies';
import { browser, layout } from './marquee.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Its copies: two contents, or with `autoFill` as many as fill the root, once it is measured.
export const paint: Paint = {
    paint(context) {
        const { props, parts, all } = context;
        const speed = Math.max(0.001, props.speed ?? 50);
        layout(context, 2000 / speed);
        for (const el of parts('root')) {
            set(el, 'data-state', (props.paused ?? props.defaultPaused) ? 'paused' : 'idle');
            set(el, 'data-paused', Boolean(props.paused ?? props.defaultPaused));
        }
        // the first content is the original, every other one a copy
        for (const el of parts('content'))
            set(el, 'data-clone', el.getAttribute('data-index') !== '0');
        const [viewport] = all('viewport');
        if (!props.autoFill && viewport) {
            repeatParts(viewport, contentEntries(2), { componentName: 'marquee', id: props.id });
        }
    },
    browser,
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'data-paused', 'data-clone'],
    styles: {
        root: [
            'display',
            'flex-direction',
            'position',
            'overflow',
            '--marquee-duration',
            '--marquee-spacing',
            '--marquee-delay',
            '--marquee-loop-count',
            '--marquee-translate',
        ],
    },
};
