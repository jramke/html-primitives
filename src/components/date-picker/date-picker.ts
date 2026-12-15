import * as zag from '@zag-js/date-picker';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { mergeProps } from '@zag-js/vanilla';
import { repeat, type Entry } from '../../core/repeat';
import { Template } from '../../core/template';
import { ZagComponent } from '../../core/zag-component';
import { dispatchChange } from '../../core/dispatch-change';

type DateLike = string | zag.DateValue;

/**
 * The props of a DatePicker: Zag's, with its dates also as ISO strings (`2026-12-24`), the way they
 * travel in the hydration data.
 */
export type DatePickerProps = Partial<
    Omit<
        zag.Props,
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

// the grid is rendered by #renderTables(), not by the loop over the getters
const GRID_PARTS = new Set(['table', 'tableRow', 'tableHeader']);

/**
 * A DatePicker. Its grid is not in the server's markup: how many weeks a month has, its first day
 * and today depend on the locale and the browser. Its rows, cells and weekday headers are lists,
 * see `repeat()`: a `<template>` of the `tableRow` part in each table body, one of the `tableCell`
 * part in that row, and one of the `tableHeader` part in the head's row. With `inline` the calendar
 * shows in the page, without a trigger.
 */
export class DatePicker extends ZagComponent<DatePickerProps, zag.Api> {
    static componentName = 'datePicker';
    static zag = zag;
    static control = 'input';
    static keys = {
        view: ['view'],
        viewControl: ['view'],
        viewTrigger: ['view'],
        previousTrigger: ['view'],
        nextTrigger: ['view'],
        tableHead: ['view'],
        tableBody: ['view'],
    };

    transformProps(props: DatePickerProps): DatePickerProps {
        return {
            ...props,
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
                dispatchChange(this.hydrator.query('input'));
                props.onValueChange?.(details);
            },
        };
    }

    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        if (GRID_PARTS.has(part)) return null;
        return super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        const props = super.getPartProps(part, args);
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
        for (const el of this.hydrator.queryAll('rangeText')) {
            if (el.textContent !== range) el.textContent = range;
        }
        for (const table of this.hydrator.queryAll('table')) this.#renderTable(table);
    }

    // The rows and cells are lists, see `repeat()`: a row by its index, a cell by its date or its
    // value, each cloned from the template of its part, the header cells by weekday.
    #renderTable(table: HTMLElement) {
        const view = (table.dataset.view ?? 'day') as zag.DateView;
        const offset = Number(table.dataset.offset ?? 0);
        this.spreadProps(
            table,
            mergeProps(this.api.getTableProps({ view, id: offset ? String(offset) : undefined }), {
                ...(view === 'day' && {
                    'aria-label': this.api.getOffset({ months: offset }).visibleRangeText.start,
                }),
            })
        );
        const host = (placed: (el: HTMLElement, entry: Entry) => void) => ({
            componentName: this.hydrator.componentName,
            id: this.hydrator.id,
            clone: (template: HTMLTemplateElement) => new Template(template).root,
            placed,
        });
        const row = (el: HTMLElement) => this.spreadProps(el, this.api.getTableRowProps({ view }));

        const headRow = this.hydrator.query(
            'tableRow',
            this.hydrator.query('tableHead', table) ?? table
        );
        if (view === 'day' && headRow?.closest('thead')) {
            row(headRow);
            repeat(
                headRow,
                this.api.weekDays.map((day, index) => ({
                    part: 'tableHeader',
                    index,
                    args: { day },
                })),
                host((el, { args }) => {
                    const { long, narrow } = args!.day as { long: string; narrow: string };
                    this.spreadProps(
                        el,
                        mergeProps(this.api.getTableHeaderProps({ view }), { 'aria-label': long })
                    );
                    if (el.textContent !== narrow) el.textContent = narrow;
                })
            );
        }

        const body = this.hydrator.query('tableBody', table);
        if (!body) return;
        const cell = (el: HTMLElement, cellProps: Attrs, triggerProps: Attrs, label: string) => {
            this.spreadProps(el, cellProps);
            const trigger = this.hydrator.query('tableCellTrigger', el) ?? el;
            this.spreadProps(trigger, triggerProps);
            if (trigger.textContent !== label) trigger.textContent = label;
        };
        if (view === 'day') {
            const { weeks, visibleRange } = this.api.getOffset({ months: offset });
            repeat(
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
                host((el, { part, args }) => {
                    if (part === 'tableRow') return row(el);
                    const value = args!.date as zag.DateValue;
                    cell(
                        el,
                        this.api.getDayTableCellProps({ value, visibleRange }),
                        this.api.getDayTableCellTriggerProps({ value, visibleRange }),
                        String(value.day)
                    );
                })
            );
            return;
        }
        const grid =
            view === 'month'
                ? this.api.getMonthsGrid({ columns: 4, format: 'short' })
                : this.api.getYearsGrid({ columns: 4 });
        repeat(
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
            host((el, { part, args }) => {
                if (part === 'tableRow') return row(el);
                const item = args!.item as zag.TableCellProps & { label: string };
                cell(
                    el,
                    view === 'month'
                        ? this.api.getMonthTableCellProps(item)
                        : this.api.getYearTableCellProps(item),
                    view === 'month'
                        ? this.api.getMonthTableCellTriggerProps(item)
                        : this.api.getYearTableCellTriggerProps(item),
                    item.label
                );
            })
        );
    }
}
