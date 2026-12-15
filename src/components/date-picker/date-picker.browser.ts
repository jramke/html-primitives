// What only the browser knows before date-picker mounts: a page rendered with state ships only this.
import { repeatParts } from '../../core/repeat';
import { set, text, type PaintContext } from '../../paint/runtime';
import { dayCells, dayGrid, todayIn } from './date-picker.grid';

// browser, where today and the locale's first day of the week are known; a popup's once it mounts.
export function browser({ props, all }: PaintContext): void {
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
            repeatParts(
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
        repeatParts(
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
                    const button = el.querySelector('[data-date-picker-table-cell-trigger]') ?? el;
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
}
