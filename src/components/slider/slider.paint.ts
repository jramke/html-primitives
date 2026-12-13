import { CONTROL_STATE_ATTRIBUTES, controlState, field } from '../../paint/helpers';
import { set, text, type Paint, type PaintContext } from '../../paint/runtime';

type Size = { width: number; height: number };

// Zag's slider.style.ts: where the thumbs and the range sit for the values, the direction, the
// origin, and the size of a thumb that stays inside the track (`thumbAlignment: 'contain'`)
function layout({ props, parts }: PaintContext, size: Size | null) {
    const min: number = props.min ?? 0;
    const max: number = props.max ?? 100;
    const values: number[] = props.value ?? props.defaultValue ?? [min];
    const vertical = props.orientation === 'vertical';
    const rtl = props.dir === 'rtl';
    const contain = (props.thumbAlignment ?? 'contain') === 'contain';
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

    for (const el of parts('root')) {
        values.forEach((value, index) =>
            el.style.setProperty(`--slider-thumb-offset-${index}`, offset(value))
        );
        if (size) {
            el.style.setProperty('--slider-thumb-width', `${size.width}px`);
            el.style.setProperty('--slider-thumb-height', `${size.height}px`);
        }
        el.style.setProperty(
            '--slider-thumb-transform',
            vertical ? 'translateY(50%)' : rtl ? 'translateX(50%)' : 'translateX(-50%)'
        );
        el.style.setProperty('--slider-range-start', edge(from));
        el.style.setProperty('--slider-range-end', edge(to, true));
    }
    // hidden until the thumb's size is known, so a contained thumb never sits out of place
    for (const el of parts('thumb')) {
        const index = Number(el.getAttribute('data-index') ?? 0);
        el.style.visibility = contain && !size ? 'hidden' : 'visible';
        el.style.position = 'absolute';
        el.style.transform = 'var(--slider-thumb-transform)';
        el.style.setProperty(
            vertical ? 'bottom' : 'inset-inline-start',
            `var(--slider-thumb-offset-${index})`
        );
    }
    for (const el of parts('range')) {
        el.style.position = 'absolute';
        const [start, end] = vertical
            ? ['bottom', 'top']
            : rtl
              ? ['right', 'left']
              : ['left', 'right'];
        el.style.setProperty(start, 'var(--slider-range-start)');
        el.style.setProperty(end, 'var(--slider-range-end)');
    }
    return values;
}

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: [
        'hidden',
        'aria-valuenow',
        'aria-disabled',
        'aria-invalid',
        'aria-readonly',
        ...CONTROL_STATE_ATTRIBUTES,
    ],
    styles: {
        root: [
            '--slider-thumb-offset-0',
            '--slider-thumb-offset-1',
            '--slider-thumb-transform',
            '--slider-range-start',
            '--slider-range-end',
        ],
        thumb: ['visibility', 'position', 'transform', 'inset-inline-start', 'bottom'],
        range: ['position', 'left', 'right', 'top', 'bottom'],
    },
    texts: ['valueText'],
    paint(context) {
        const { props, parts } = context;
        const size: Size | null =
            typeof props.thumbSize === 'number'
                ? { width: props.thumbSize, height: props.thumbSize }
                : (props.thumbSize ?? null);
        const values = layout(context, size);
        for (const part of ['root', 'label', 'control', 'track', 'range', 'thumb', 'valueText']) {
            for (const el of parts(part)) controlState(el, props, ['disabled', 'invalid']);
        }
        for (const el of parts('thumb')) {
            set(el, 'aria-valuenow', String(values[Number(el.getAttribute('data-index') ?? 0)]));
            set(el, 'aria-disabled', props.disabled || null);
            set(el, 'aria-invalid', props.invalid || null);
            set(el, 'aria-readonly', props.readOnly || null);
        }
        for (const el of parts('valueText')) text(el, values.join(', '));
        // one input per thumb, named `name[]` when there are several
        const name = props.name && values.length > 1 ? `${props.name}[]` : props.name;
        for (const el of parts('hiddenInput')) {
            set(el, 'hidden', true);
            field(
                el,
                props,
                'text',
                String(values[Number(el.getAttribute('data-index') ?? 0)]),
                name
            );
        }
    },
    // a contained thumb shows once its size is known, measured as the component does
    browser(context) {
        const { props, parts } = context;
        if ((props.thumbAlignment ?? 'contain') !== 'contain' || props.thumbSize) return;
        const last = parts('thumb').at(-1);
        if (!last || (last.offsetWidth === 0 && last.offsetHeight === 0)) return;
        layout(context, { width: last.offsetWidth, height: last.offsetHeight });
    },
};
