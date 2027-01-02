import * as zag from '@zag-js/date-picker';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import {
    fillPlaceholders,
    translation,
    type TranslationRule,
    type WithTexts,
} from '../../core/translations';
import type { Entry } from '../../core/repeat';
import { ZagComponent, type PartsOf } from '../../core/zag-component';
import { dispatchChange } from '../../core/dispatch-change';
import { syncHiddenInputs } from '../../core/hidden-inputs';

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

// what a template for the cells of `showWeekNumbers` asks for: `data-when-type="week-number"`
const WEEK_NUMBER = 'week-number';

/**
 * A DatePicker. Its grid is not in the server's markup: how many weeks a month has, its first day
 * and today depend on the locale and the browser. Its rows, cells and weekday headers are lists,
 * see `repeat()`: a `<template>` of the `tableRow` part in each table body, one of the `tableCell`
 * part in that row, and one of the `tableHeader` part in the head's row. The week numbers of
 * `showWeekNumbers` take a template of their own, for the `type` `week-number`, or the one of a day.
 * The `monthSelect` and `yearSelect` get their options here too. With `inline` the calendar shows in
 * the page, without a trigger.
 *
 * The input shows the date in the format of the locale, so the form gets it from hidden inputs the
 * root receives, one per date, see `formValues()`.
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
            // Field and a form learn of a change from. It waits for the render, so a listener
            // finds the new date in the form.
            onValueChange: details => {
                queueMicrotask(() =>
                    dispatchChange(this.optionalPart('input') ?? this.optionalPart('root'))
                );
                props.onValueChange?.(details);
            },
        };
    }

    /**
     * What the form submits, one entry per selected date: its ISO string, `2026-12-24`. Override it for a
     * server that reads another format.
     */
    formValues(): string[] {
        return this.api.value.map(String);
    }

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (GRID_PARTS.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        const props = super.getPartProps(part, args, el);
        if (part === 'input' && props) {
            // it holds the text of the locale, the hidden inputs submit the date
            const { name, ...rest } = props;
            return rest;
        }
        if (part === 'table' && props && (args.view ?? 'day') === 'day') {
            // Zag names every table after all visible months, and a range after the first and the last
            // one, also when it is the same. The `id` of a further month is its offset.
            const { start } = this.api.getOffset({ months: Number(args.id) || 0 }).visibleRangeText;
            return { ...props, 'aria-label': start };
        }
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
        const { month, year } = this.api.visibleRange.start;
        this.#renderOptions('monthSelect', this.api.getMonths(), month);
        this.#renderOptions('yearSelect', this.api.getYears(), year);
        syncHiddenInputs(this, this.formValues());
    }

    // it only writes what changed, as a select may be open
    #renderOptions(part: 'monthSelect' | 'yearSelect', options: zag.Cell[], selected: number) {
        for (const select of this.parts<HTMLSelectElement>(part)) {
            select.options.length = Math.min(select.options.length, options.length);
            options.forEach(({ label, value, disabled = false }, index) => {
                const option =
                    select.options[index] ??
                    select.appendChild(select.ownerDocument.createElement('option'));
                if (option.value !== String(value)) option.value = String(value);
                if (option.text !== label) option.text = label;
                if (option.disabled !== disabled) option.disabled = disabled;
            });
            // Zag only writes it when the month changes, not when the options do
            if (select.value !== String(selected)) select.value = String(selected);
        }
    }

    // The rows and cells are lists, see `repeat()`: a row by its index, a cell by its date or its
    // value, each cloned from the template of its part, the header cells by weekday.
    #renderTable(table: HTMLElement) {
        const view = (table.dataset.view ?? 'day') as zag.DateView;
        const offset = Number(table.dataset.offset ?? 0);
        this.renderPart('table', { view, id: offset ? String(offset) : undefined }, table);
        const row = (el: HTMLElement) => this.renderPart('tableRow', { view }, el);

        // the first cell of a row, when there are week numbers
        const weekNumber = (part: string, value: string, args?: Record<string, unknown>) =>
            this.api.showWeekNumbers ? [{ part, value, args: { type: WEEK_NUMBER, ...args } }] : [];
        const headRow = this.optionalPart(
            'tableRow',
            this.optionalPart('tableHead', table) ?? table
        );
        if (view === 'day' && headRow?.closest('thead')) {
            row(headRow);
            this.renderList(
                headRow,
                [
                    ...weekNumber('tableHeader', WEEK_NUMBER),
                    ...this.api.weekDays.map((day, index) => ({
                        part: 'tableHeader',
                        index,
                        args: { day },
                    })),
                ],
                (el, { args }: Entry) => {
                    if (!args!.day) return this.renderPart('weekNumberHeaderCell', { view }, el);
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
                    children: [
                        ...weekNumber('tableCell', `week-${index}`, { weekIndex: index, week }),
                        ...week.map(date => ({
                            part: 'tableCell',
                            value: date.toString(),
                            args: { date },
                        })),
                    ],
                })),
                (el, { part, args }: Entry) => {
                    if (part === 'tableRow') return row(el);
                    if (!args!.date) {
                        const text = String(this.api.getWeekNumber(args!.week as zag.DateValue[]));
                        return this.renderPart('weekNumberCell', args!, el, { text });
                    }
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
