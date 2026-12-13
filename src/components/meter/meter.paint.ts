import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';

// Zag's getMeterValueState(): where the value sits against low, high and optimum
function meterState(value: number, low: number, high: number, optimum: number) {
    if (optimum < low)
        return value < low ? 'optimal' : value <= high ? 'suboptimal' : 'least-optimal';
    if (optimum > high)
        return value > high ? 'optimal' : value >= low ? 'suboptimal' : 'least-optimal';
    return value >= low && value <= high ? 'optimal' : 'suboptimal';
}

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    paint({ props, parts }) {
        const clamp = (n: number, a: number, b: number) => Math.min(Math.max(n, a), b);
        const min: number = props.min ?? 0;
        const max: number = props.max ?? 100;
        const low = clamp(props.low ?? min, min, max);
        const high = Math.max(clamp(props.high ?? max, min, max), low);
        const optimum = clamp(props.optimum ?? min + (max - min) / 2, min, max);
        const raw = Number(props.value ?? props.defaultValue ?? min);
        const value = clamp(Number.isNaN(raw) ? min : raw, min, max);
        const percent = max === min ? 0 : ((value - min) / (max - min)) * 100;
        const options = { style: 'percent', ...props.formatOptions };
        const formatted = new Intl.NumberFormat(props.locale, options).format(
            options.style === 'percent' ? percent / 100 : value
        );
        const meter = meterState(value, low, high, optimum);
        for (const part of ['root', 'track', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', meter);
        }
        for (const el of parts('root')) {
            set(el, 'aria-valuenow', String(value));
            set(el, 'aria-valuetext', formatted);
        }
        for (const el of parts('indicator')) {
            el.style.setProperty(
                props.orientation === 'vertical' ? 'height' : 'width',
                `${percent}%`
            );
        }
        for (const el of parts('valueText')) text(el, formatted);
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-valuenow', 'aria-valuetext'],
    styles: { indicator: ['width', 'height'] },
    texts: ['valueText'],
};
