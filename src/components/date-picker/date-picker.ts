import * as zag from '@zag-js/date-picker';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import {
    fillPlaceholders,
    translation,
    type TranslationRule,
    type WithTexts,
} from '../../core/translations';
import { ZagComponent, type PartsOf } from '../../core/zag-component';
import { dispatchChange } from '../../core/dispatch-change';

type DateLike = string | zag.DateValue;

// Zag gives a preset as `Date.toDateString()`, which is English
function formatDay(date: string, locale: string | undefined): string {
    const day = new Date(date);
    return Number.isNaN(day.getTime())
        ? date
        : new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(day);
}

const presetTrigger: TranslationRule<string, [value: string[]]> =
    (text, locale) =>
    ([start = '', end = '']) =>
        fillPlaceholders(text, { start: formatDay(start, locale), end: formatDay(end, locale) });

const placeholder: TranslationRule<
    Record<'day' | 'month' | 'year', string>,
    [locale: string],
    Record<'day' | 'month' | 'year', string>
> = texts => () => texts;

const translations = {
    dayCell: translation(
        ({ valueText }: zag.DayTableCellState) => ({ date: valueText }),
        state =>
            state.unavailable
                ? 'unavailable'
                : state.firstInRange
                  ? 'rangeStart'
                  : state.lastInRange
                    ? 'rangeEnd'
                    : state.inRange
                      ? 'inRange'
                      : state.selected
                        ? 'selected'
                        : 'other'
    ),
    trigger: translation(null, (open: boolean) => (open ? 'open' : 'closed')),
    previousTrigger: translation(null, (view: zag.DateView) => view),
    nextTrigger: translation(null, (view: zag.DateView) => view),
    // named by the view it switches to
    viewTrigger: translation(
        null,
        (_view: zag.DateView, next: zag.DateView | undefined) =>
            (next as 'month' | 'year' | undefined) ?? 'last'
    ),
    presetTrigger,
    placeholder,
    weekNumberCell: translation((number: number) => ({ number })),
};

/**
 * The props of a DatePicker: Zag's, with its dates also as ISO strings (`2026-12-24`), the way they
 * travel in the hydration data.
 */
export type DatePickerProps = Partial<
    Omit<
        WithTexts<zag.Props, typeof translations>,
        'value' | 'defaultValue' | 'min' | 'max' | 'focusedValue' | 'defaultFocusedValue'
    >
> &
    BaseProps & {
        value?: DateLike[];
        defaultValue?: DateLike[];
        min?: DateLike;
        max?: DateLike;
        focusedValue?: DateLike;
        defaultFocusedValue?: DateLike;
    };

const parse = <T extends DateLike | DateLike[] | undefined>(date: T) =>
    (typeof date === 'string'
        ? zag.parse(date)
        : Array.isArray(date)
          ? date.map(d => (typeof d === 'string' ? zag.parse(d) : d))
          : date) as any;

// rendered by render() below, not by the loop over the getters
const GRID_PARTS = new Set(['table', 'tableRow', 'tableHeader', 'rangeText']);

/**
 * A DatePicker. Its grid is not in the server's markup: how many weeks a month has, its first day
 * and today depend on the locale and the browser. Its rows, cells and weekday headers are lists,
 * see `repeat()`: a `<template>` of the `tableRow` part in each table body, one of the `tableCell`
 * part in that row, and one of the `tableHeader` part in the head's row. With `inline` the calendar
 * shows in the page, without a trigger.
 */
export class DatePicker extends ZagComponent<DatePickerProps, zag.Api, PartsOf<typeof zag>> {
    static componentName = 'datePicker';
    static zag = zag;
    static translations = translations;
    static control = 'input';
    static templates = ['tableHeader', 'tableRow', 'tableCell', 'tableCellTrigger'];
    static keys = {
        view: ['view'],
        viewControl: ['view'],
        viewTrigger: ['view'],
        previousTrigger: ['view'],
        nextTrigger: ['view'],
        table: ['view'],
        tableHead: ['view'],
        tableBody: ['view'],
    };

    transformProps(props: DatePickerProps): DatePickerProps {
        return {
            ...super.transformProps(props),
            value: parse(props.value),
            defaultValue: parse(props.defaultValue),
            min: parse(props.min),
            max: parse(props.max),
            focusedValue: parse(props.focusedValue),
            defaultFocusedValue: parse(props.defaultFocusedValue),
            // today for the person looking at it, not in UTC
            timeZone: props.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
            // Zag writes a date picked in the calendar into the input without an event, which a
            // Field and a form learn of a change from
            onValueChange: details => {
                dispatchChange(this.optionalPart('input'));
                props.onValueChange?.(details);
            },
        };
    }

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (GRID_PARTS.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        const props = super.getPartProps(part, args, el);
        // an inline calendar is never placed: the floating styles would push it off-screen
        if (part === 'positioner' && this.api.inline && props) {
            const { style: _style, ...rest } = props;
            return rest;
        }
        return props;
    }

    render(): void {
        super.render();
        const { start, end } = this.api.visibleRangeText;
        const range = start === end ? start : `${start} – ${end}`;
        for (const el of this.parts('rangeText')) {
            this.renderPart('rangeText', {}, el, { text: range });
        }
        for (const table of this.parts('table')) this.#renderTable(table);
    }

    // The rows and cells are lists, see `repeat()`: a row by its index, a cell by its date or its
    // value, each cloned from the template of its part, the header cells by weekday.
    #renderTable(table: HTMLElement) {
        const view = (table.dataset.view ?? 'day') as zag.DateView;
        const offset = Number(table.dataset.offset ?? 0);
        const label =
            view === 'day'
                ? this.api.getOffset({ months: offset }).visibleRangeText.start
                : undefined;
        const tableArgs = { view, id: offset ? String(offset) : undefined };
        this.renderPart('table', tableArgs, table, { props: { 'aria-label': label } });
        const row = (el: HTMLElement) => this.renderPart('tableRow', { view }, el);

        const headRow = this.optionalPart(
            'tableRow',
            this.optionalPart('tableHead', table) ?? table
        );
        if (view === 'day' && headRow?.closest('thead')) {
            row(headRow);
            this.renderList(
                headRow,
                this.api.weekDays.map((day, index) => ({
                    part: 'tableHeader',
                    index,
                    args: { day },
                })),
                (el, { args }) => {
                    const { long, narrow } = args!.day as { long: string; narrow: string };
                    this.renderPart('tableHeader', { view, ...args }, el, {
                        props: { 'aria-label': long },
                        text: narrow,
                    });
                }
            );
        }

        const body = this.optionalPart('tableBody', table);
        if (!body) return;
        // Zag has a getter per view: `dayTableCell` and `dayTableCellTrigger`
        const cell = (el: HTMLElement, args: Record<string, unknown>, text: string) => {
            this.renderPart(`${view}TableCell`, args, el);
            const trigger = this.optionalPart('tableCellTrigger', el) ?? el;
            this.renderPart(`${view}TableCellTrigger`, args, trigger, { text });
        };
        if (view === 'day') {
            const { weeks, visibleRange } = this.api.getOffset({ months: offset });
            this.renderList(
                body,
                weeks.map((week, index) => ({
                    part: 'tableRow',
                    index,
                    children: week.map(date => ({
                        part: 'tableCell',
                        value: date.toString(),
                        args: { date },
                    })),
                })),
                (el, { part, args }) => {
                    if (part === 'tableRow') return row(el);
                    const value = args!.date as zag.DateValue;
                    cell(el, { value, visibleRange }, String(value.day));
                }
            );
            return;
        }
        const grid =
            view === 'month'
                ? this.api.getMonthsGrid({ columns: 4, format: 'short' })
                : this.api.getYearsGrid({ columns: 4 });
        this.renderList(
            body,
            grid.map((cells, index) => ({
                part: 'tableRow',
                index,
                children: cells.map(item => ({
                    part: 'tableCell',
                    value: String(item.value),
                    args: { item },
                })),
            })),
            (el, { part, args }) => {
                if (part === 'tableRow') return row(el);
                const item = args!.item as zag.TableCellProps & { label: string };
                cell(el, { ...item }, item.label);
            }
        );
    }
}
