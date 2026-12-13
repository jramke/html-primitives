import { repeat } from '../../core/repeat';
import { state } from '../../paint/helpers';
import { set, text, type Paint } from '../../paint/runtime';
import { dayCells, dayGrid, todayIn } from './date-picker.grid';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// A popup calendar starts closed, an inline one open. The days of an inline one are built in the
// browser, where today and the locale's first day of the week are known; a popup's once it mounts.
export const paint: Paint = {
    attributes: [
        'data-state',
        'aria-expanded',
        'hidden',
        'data-empty',
        'data-placeholder-shown',
        'data-inline',
    ],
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
    browser({ props, all }) {
        if (!props.inline) return;
        const today = todayIn(props.timeZone);
        const host = { componentName: 'datePicker', id: props.id };
        const attrs = (el: Element, attributes: Record<string, string | boolean | null>) => {
            for (const [name, value] of Object.entries(attributes)) set(el, name, value);
        };
        const row = (el: Element) =>
            attrs(el, {
                'aria-disabled': Boolean(props.disabled) || null,
                'data-disabled': Boolean(props.disabled),
                'data-view': 'day',
            });
        for (const table of all('table')) {
            if ((table.getAttribute('data-view') ?? 'day') !== 'day') continue;
            const grid = dayGrid(props, today, Number(table.getAttribute('data-offset') ?? 0));
            // the browser does not know the week of the locale: the component builds it
            if (!grid) return;
            const headRow = table.querySelector('thead [data-date-picker-table-row]');
            if (headRow) {
                row(headRow);
                repeat(
                    headRow,
                    grid.weekDays.map((day, index) => ({ part: 'tableHeader', index, args: day })),
                    {
                        ...host,
                        placed(el, { args }) {
                            attrs(el, {
                                dir: props.dir ?? 'ltr',
                                'data-view': 'day',
                                'data-disabled': Boolean(props.disabled),
                                'aria-label': String(args!.long),
                            });
                            text(el, String(args!.narrow));
                        },
                    }
                );
            }
            const body = table.querySelector('[data-date-picker-table-body]');
            if (!body) continue;
            const cells = dayCells(props, grid, today);
            repeat(
                body,
                grid.weeks.map((week, index) => ({
                    part: 'tableRow',
                    index,
                    children: week.map(day => ({
                        part: 'tableCell',
                        value: day.iso,
                        args: { day },
                    })),
                })),
                {
                    ...host,
                    placed(el, { part, args }) {
                        if (part === 'tableRow') return row(el);
                        const day = args!.day as Parameters<typeof cells>[0];
                        const { cell, trigger } = cells(day);
                        attrs(el, cell);
                        const button =
                            el.querySelector('[data-date-picker-table-cell-trigger]') ?? el;
                        attrs(button, trigger);
                        text(button, String(day.day));
                    },
                }
            );
        }
        const months = props.numOfMonths ?? 1;
        const first = dayGrid(props, today);
        const last = months > 1 ? dayGrid(props, today, months - 1) : first;
        if (!first || !last) return;
        const range =
            first.rangeText === last.rangeText
                ? first.rangeText
                : `${first.rangeText} – ${last.rangeText}`;
        for (const el of all('rangeText')) text(el, range);
    },
};
