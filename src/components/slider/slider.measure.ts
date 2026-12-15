import { styles } from '../../measure/dom';
import type { Measure } from '../../measure/page';

type Size = { width: number; height: number };

/**
 * Where the thumbs and the range sit, Zag's slider.style.ts: for the values, the direction, the
 * origin, and the size of a thumb that stays inside the track (`thumbAlignment: 'contain'`).
 */
export const measure: Measure = (parts, props) => {
    const contain = (props.thumbAlignment ?? 'contain') === 'contain';
    const thumbs = parts.queryAll('thumb');
    let size: Size | undefined =
        typeof props.thumbSize === 'number'
            ? { width: props.thumbSize, height: props.thumbSize }
            : props.thumbSize;
    if (!size && contain) {
        // measured as the component does
        const last = thumbs.at(-1);
        if (!last || (last.offsetWidth === 0 && last.offsetHeight === 0)) return;
        size = { width: last.offsetWidth, height: last.offsetHeight };
    }

    const min: number = props.min ?? 0;
    const max: number = props.max ?? 100;
    const raw = props.value ?? props.defaultValue ?? [min];
    const values: number[] = Array.isArray(raw) ? raw : [raw];
    const vertical = props.orientation === 'vertical';
    const rtl = props.dir === 'rtl';
    const extent = contain ? ((vertical ? size?.height : size?.width) ?? 0) : 0;

    const percent = (value: number) => ((value - min) / (max - min)) * 100;
    const inset = (p: number) => +(extent * (p / 100 - 0.5)).toFixed(2);
    const offset = (value: number) => {
        const p = percent(value);
        return inset(p) ? `calc(${p}% - ${inset(p)}px)` : `${p}%`;
    };
    const edge = (p: number, flip = false) => {
        const by = p === 0 || p === 100 ? 0 : inset(p);
        const at = flip ? 100 - p : p;
        if (!by) return `${at}%`;
        return flip ? `calc(${at}% + ${by}px)` : `calc(${at}% - ${by}px)`;
    };
    const origin =
        typeof props.origin === 'number'
            ? Math.min(Math.max(percent(props.origin), 0), 100)
            : props.origin === 'end'
              ? 100
              : props.origin === 'center'
                ? 50
                : 0;
    const percents = values.map(percent);
    const [from, to] =
        percents.length > 1
            ? [percents[0], percents[percents.length - 1]]
            : percents[0] < origin
              ? [percents[0], origin]
              : [origin, percents[0]];

    for (const el of parts.queryAll('root')) {
        styles(el, {
            ...Object.fromEntries(
                values.map((value, index) => [`--slider-thumb-offset-${index}`, offset(value)])
            ),
            ...(size && {
                '--slider-thumb-width': `${size.width}px`,
                '--slider-thumb-height': `${size.height}px`,
            }),
            '--slider-thumb-transform': vertical
                ? 'translateY(50%)'
                : rtl
                  ? 'translateX(50%)'
                  : 'translateX(-50%)',
            '--slider-range-start': edge(from),
            '--slider-range-end': edge(to, true),
        });
    }
    for (const el of thumbs) {
        styles(el, {
            visibility: 'visible',
            position: 'absolute',
            transform: 'var(--slider-thumb-transform)',
            [vertical ? 'bottom' : 'inset-inline-start']:
                `var(--slider-thumb-offset-${el.dataset.index ?? 0})`,
        });
    }
    const [start, end] = vertical ? ['bottom', 'top'] : rtl ? ['right', 'left'] : ['left', 'right'];
    for (const el of parts.queryAll('range')) {
        styles(el, {
            position: 'absolute',
            [start]: 'var(--slider-range-start)',
            [end]: 'var(--slider-range-end)',
        });
    }
};
