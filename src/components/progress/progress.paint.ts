import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
export const paint: Paint = {
    paint({ props, parts }) {
        const min: number = props.min ?? 0;
        const max: number = props.max ?? 100;
        // null is indeterminate, as in Zag
        const raw: number | null =
            props.value !== undefined
                ? props.value
                : props.defaultValue !== undefined
                  ? props.defaultValue
                  : min;
        const value = raw === null ? null : Math.min(Math.max(raw, min), max);
        const percent = value === null ? 0 : ((value - min) / (max - min)) * 100;
        const state = value === null ? 'indeterminate' : value === max ? 'complete' : 'loading';
        const options = { style: 'percent', ...props.formatOptions };
        const formatted =
            value === null
                ? 'loading...'
                : new Intl.NumberFormat(props.locale, options).format(
                      options.style === 'percent' ? percent / 100 : value
                  );

        for (const part of ['root', 'track', 'range', 'circle']) {
            for (const el of parts(part)) set(el, 'data-state', state);
        }
        for (const part of ['root', 'track', 'circle']) {
            for (const el of parts(part)) set(el, 'data-max', String(max));
        }
        for (const el of parts('root')) {
            if (value !== null) el.style.setProperty('--percent', String(percent));
        }
        for (const el of [...parts('track'), ...parts('circle')]) {
            set(el, 'aria-valuenow', value === null ? null : String(value));
            set(el, 'aria-valuetext', value === null ? null : formatted);
        }
        for (const el of parts('range')) {
            if (value === null) continue;
            el.style.setProperty(
                props.orientation === 'vertical' ? 'height' : 'width',
                `${percent}%`
            );
        }
        for (const el of parts('valueText')) text(el, formatted);
    },
};

export const checks: PaintChecks = {
    attributes: ['data-state', 'aria-valuenow', 'aria-valuetext', 'data-max'],
    styles: { root: ['--percent'], range: ['width', 'height'] },
    texts: ['valueText'],
};
