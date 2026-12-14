import { set, type Paint, type PaintChecks, state } from '../../paint/runtime';
import { browser } from './date-picker.browser';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// A popup calendar starts closed, an inline one open. The days of an inline one are built in the
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const open = Boolean(props.inline || (props.open ?? props.defaultOpen));
        const empty = (props.value ?? props.defaultValue ?? []).length === 0;
        for (const part of ['root', 'label', 'input']) {
            for (const el of parts(part)) set(el, 'data-state', state(open));
        }
        for (const el of parts('root')) set(el, 'data-empty', empty);
        for (const part of ['control', 'input', 'trigger']) {
            for (const el of parts(part)) set(el, 'data-placeholder-shown', empty);
        }
        // the dates of the inputs as Zag formats them, and their name
        const format = new Intl.DateTimeFormat(props.locale ?? 'en-US', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'UTC',
        });
        const dates: string[] = [...(props.value ?? props.defaultValue ?? [])].sort();
        for (const el of parts('input')) {
            const date = dates[Number(el.getAttribute('data-index') ?? 0)];
            set(el, 'name', props.name ?? null);
            set(
                el,
                'value',
                date ? format.format(new Date(`${date.slice(0, 10)}T00:00:00Z`)) : null
            );
        }
        for (const el of parts('content')) {
            set(el, 'hidden', !open);
            set(el, 'data-state', state(open));
            set(el, 'data-inline', Boolean(props.inline));
        }
        for (const el of parts('trigger')) {
            set(el, 'data-state', state(open));
            set(el, 'aria-expanded', String(open));
        }
    },
    browser,
};

export const checks: PaintChecks = {
    attributes: [
        'data-state',
        'aria-expanded',
        'hidden',
        'data-empty',
        'data-placeholder-shown',
        'data-inline',
    ],
};
