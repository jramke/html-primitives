import { set, type Paint, type PaintContext } from '../../paint/runtime';
import { repeat } from '../../core/repeat';
import { contentCount, contentEntries } from './marquee.copies';

const styles = (el: HTMLElement, declarations: Record<string, string>) => {
    for (const [name, value] of Object.entries(declarations)) el.style.setProperty(name, value);
};

// Zag's getMarqueeTranslate(): the way the content moves
function translate(side: string, dir: string) {
    if (side === 'top') return '-100%';
    if (side === 'bottom') return '100%';
    return (side === 'start' && dir === 'ltr') || (side === 'end' && dir === 'rtl')
        ? '-100%'
        : '100%';
}

function layout({ props, parts }: PaintContext, duration: number) {
    const side: string = props.side ?? 'start';
    const dir: string = props.dir ?? 'ltr';
    const vertical = side === 'top' || side === 'bottom';
    for (const el of parts('root')) {
        styles(el, {
            display: 'flex',
            'flex-direction': vertical ? 'column' : 'row',
            position: 'relative',
            overflow: 'hidden',
            contain: 'layout style paint',
            '--marquee-duration': `${duration}s`,
            '--marquee-spacing': props.spacing ?? '1rem',
            '--marquee-delay': `${props.delay ?? 0}s`,
            '--marquee-loop-count':
                (props.loopCount ?? 0) === 0 ? 'infinite' : String(props.loopCount),
            '--marquee-translate': translate(side, dir),
        });
    }
}

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// Its copies: two contents, or with `autoFill` as many as fill the root, once it is measured.
export const paint: Paint = {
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
            repeat(viewport, contentEntries(2), { componentName: 'marquee', id: props.id });
        }
    },
    // the copies that fill the root and the duration, as the component measures them
    browser(context) {
        const { props, all } = context;
        const [root] = all('root');
        const contents = all('content');
        if (!root || !contents[0]) return;
        const vertical = props.side === 'top' || props.side === 'bottom';
        const rootSize = vertical ? root.clientHeight : root.clientWidth;
        const contentSize = vertical ? contents[0].clientHeight : contents[0].clientWidth;
        if (rootSize === 0 || contentSize === 0) return;
        const count = contentCount(Boolean(props.autoFill), rootSize, contentSize);
        const [viewport] = all('viewport');
        if (viewport)
            repeat(viewport, contentEntries(count), { componentName: 'marquee', id: props.id });
        const speed = Math.max(0.001, props.speed ?? 50);
        layout(context, props.autoFill ? (contentSize * (count - 1)) / speed : contentSize / speed);
    },
};
