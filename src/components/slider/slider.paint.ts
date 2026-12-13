import { set, text, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    attributes: ['hidden'],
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
    paint({ props, parts }) {
        const min: number = props.min ?? 0;
        const max: number = props.max ?? 100;
        const values: number[] = props.value ?? props.defaultValue ?? [min];
        const percent = (value: number) => ((value - min) / (max - min)) * 100;
        const vertical = props.orientation === 'vertical';

        for (const el of parts('root')) {
            values.forEach((value, index) =>
                el.style.setProperty(`--slider-thumb-offset-${index}`, `${percent(value)}%`)
            );
            el.style.setProperty(
                '--slider-thumb-transform',
                vertical ? 'translateY(50%)' : 'translateX(-50%)'
            );
            const start = values.length > 1 ? percent(values[0]) : 0;
            el.style.setProperty('--slider-range-start', `${start}%`);
            el.style.setProperty(
                '--slider-range-end',
                `${100 - percent(values[values.length - 1])}%`
            );
        }
        // the thumbs show once the component measured them
        for (const el of parts('thumb')) {
            const index = Number(el.getAttribute('data-index') ?? 0);
            el.style.visibility = 'hidden';
            el.style.position = 'absolute';
            el.style.transform = 'var(--slider-thumb-transform)';
            el.style.setProperty(
                vertical ? 'bottom' : 'inset-inline-start',
                `var(--slider-thumb-offset-${index})`
            );
        }
        for (const el of parts('range')) {
            el.style.position = 'absolute';
            el.style.setProperty(vertical ? 'bottom' : 'left', 'var(--slider-range-start)');
            el.style.setProperty(vertical ? 'top' : 'right', 'var(--slider-range-end)');
        }
        for (const el of parts('valueText')) text(el, values.join(', '));
        for (const el of parts('hiddenInput')) set(el, 'hidden', true);
    },
};
