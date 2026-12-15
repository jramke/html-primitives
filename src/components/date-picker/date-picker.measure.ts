import { repeatParts } from '../../core/repeat';
import { flag, text } from '../../measure/dom';
import type { Measure } from '../../measure/page';
import { dayFlags, dayGrid, todayIn, type GridDay } from './date-picker.grid';

/**
 * The days of an inline calendar, from the templates of its rows and cells: they depend on today
 * and the first day of the week of the locale. The component keeps the elements and adds the rest,
 * such as the labels. The calendar of a popup builds its days when it mounts.
 */
export const measure: Measure = (parts, props) => {
    if (!props.inline) return;
    const today = todayIn(props.timeZone);
    const first = dayGrid(props, today);
    // the browser does not know the week of the locale: the component builds it
    if (!first) return;

    for (const table of parts.queryAll('table')) {
        if ((table.dataset.view ?? 'day') !== 'day') continue;
        const grid = dayGrid(props, today, Number(table.dataset.offset ?? 0))!;
        const head = parts.query('tableHead', table);
        const headRow = head && parts.query('tableRow', head);
        if (headRow) {
            repeatParts(
                headRow,
                grid.weekDays.map((day, index) => ({ part: 'tableHeader', index, args: { day } })),
                {
                    componentName: parts.componentName,
                    id: parts.id,
                    placed: (el, { args }) =>
                        text(el, (args!.day as (typeof grid.weekDays)[number]).narrow),
                }
            );
        }
        const body = parts.query('tableBody', table);
        if (!body) continue;
        const flagsOf = dayFlags(props, grid, today);
        repeatParts(
            body,
            grid.weeks.map((week, index) => ({
                part: 'tableRow',
                index,
                children: week.map(day => ({ part: 'tableCell', value: day.iso, args: { day } })),
            })),
            {
                componentName: parts.componentName,
                id: parts.id,
                placed(el, { part, args }) {
                    if (part !== 'tableCell') return;
                    const day = args!.day as GridDay;
                    const trigger = parts.query('tableCellTrigger', el) ?? el;
                    for (const [name, on] of Object.entries(flagsOf(day))) flag(trigger, name, on);
                    text(trigger, String(day.day));
                },
            }
        );
    }

    const last = dayGrid(props, today, (props.numOfMonths ?? 1) - 1)!;
    const range =
        first.rangeText === last.rangeText
            ? first.rangeText
            : `${first.rangeText} – ${last.rangeText}`;
    for (const el of parts.queryAll('rangeText')) text(el, range);
};
