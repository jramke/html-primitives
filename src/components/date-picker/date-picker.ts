import * as zag from '@zag-js/date-picker';
import type { Attrs } from '@zag-js/vanilla';
import type { BaseProps } from '../../core/component';
import { mergeProps } from '@zag-js/vanilla';
import { ZagComponent } from '../../core/zag-component';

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
 * and today depend on the locale and the browser. Render one row with one cell in each table body,
 * and one header cell in the day table's head: the component clones them, with your classes, as
 * often as the view needs. With `inline` the calendar shows in the page, without a trigger.
 */
export class DatePicker extends ZagComponent<DatePickerProps, zag.Api> {
    static componentName = 'datePicker';
    static zag = zag;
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
        const head = this.hydrator.query('tableHead', table);
        const body = this.hydrator.query('tableBody', table);
        if (!body) return;

        if (view === 'day') {
            const { weeks, visibleRange } = this.api.getOffset({ months: offset });
            if (head) {
                const [row] = fit(head, 1);
                this.spreadProps(row, this.api.getTableRowProps({ view }));
                fit(row, this.api.weekDays.length).forEach((cell, i) => {
                    const day = this.api.weekDays[i];
                    this.spreadProps(
                        cell,
                        mergeProps(this.api.getTableHeaderProps({ view }), {
                            'aria-label': day.long,
                        })
                    );
                    if (cell.textContent !== day.narrow) cell.textContent = day.narrow;
                });
            }
            fit(body, weeks.length).forEach((row, w) => {
                this.spreadProps(row, this.api.getTableRowProps({ view }));
                fit(row, weeks[w].length).forEach((cell, d) => {
                    const value = weeks[w][d];
                    this.#renderCell(
                        cell,
                        this.api.getDayTableCellProps({ value, visibleRange }),
                        this.api.getDayTableCellTriggerProps({ value, visibleRange }),
                        String(value.day)
                    );
                });
            });
            return;
        }

        const grid =
            view === 'month'
                ? this.api.getMonthsGrid({ columns: 4, format: 'short' })
                : this.api.getYearsGrid({ columns: 4 });
        fit(body, grid.length).forEach((row, r) => {
            this.spreadProps(row, this.api.getTableRowProps({ view }));
            fit(row, grid[r].length).forEach((cell, c) => {
                const item = grid[r][c];
                this.#renderCell(
                    cell,
                    view === 'month'
                        ? this.api.getMonthTableCellProps(item)
                        : this.api.getYearTableCellProps(item),
                    view === 'month'
                        ? this.api.getMonthTableCellTriggerProps(item)
                        : this.api.getYearTableCellTriggerProps(item),
                    item.label
                );
            });
        });
    }

    #renderCell(cell: HTMLElement, cellProps: Attrs, triggerProps: Attrs, label: string) {
        this.spreadProps(cell, cellProps);
        const trigger =
            (cell.firstElementChild as HTMLElement | null) ??
            cell.appendChild(document.createElement('div'));
        this.spreadProps(trigger, triggerProps);
        if (trigger.textContent !== label) trigger.textContent = label;
    }
}

/**
 * Makes `parent` hold `count` element children: it keeps the ones there, clones the first for the
 * missing ones, so they get its classes, and removes the rest.
 */
function fit(parent: Element, count: number): HTMLElement[] {
    const children = Array.from(parent.children) as HTMLElement[];
    for (const child of children.slice(count)) child.remove();
    const pattern = children[0];
    return Array.from({ length: count }, (_, i) => {
        if (children[i]) return children[i];
        const el =
            (pattern?.cloneNode(true) as HTMLElement | undefined) ?? document.createElement('div');
        // the classes stay, what the component spreads goes: a copied `data-selected` would stick
        for (const node of [el, ...el.querySelectorAll('*')]) {
            for (const { name } of [...node.attributes]) {
                if (
                    name.startsWith('data-') ||
                    name.startsWith('aria-') ||
                    name === 'id' ||
                    name === 'tabindex'
                ) {
                    node.removeAttribute(name);
                }
            }
        }
        parent.append(el);
        return el;
    });
}
