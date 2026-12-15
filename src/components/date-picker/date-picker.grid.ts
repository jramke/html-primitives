// The day grid of a DatePicker without Zag, for the measuring script: the weeks of the visible month for
// the locale's first day of the week, the names of the weekdays and the month. Held against Zag's
// api in tests/date-picker.test.ts.

const DAY = 86_400_000;

/** One day of the grid: its ISO date, its number, and whether it is outside the visible range. */
export interface GridDay {
    iso: string;
    day: number;
    outside: boolean;
}

/** The day grid of the visible month. */
export interface DayGrid {
    weeks: GridDay[][];
    weekDays: Array<{ long: string; short: string; narrow: string }>;
    rangeText: string;
    /** The date the keyboard starts on, as `YYYY-MM-DD`. */
    focused: string;
}

const iso = (date: Date) => date.toISOString().slice(0, 10);
const isoOf = (value: unknown) => (typeof value === 'string' ? value.slice(0, 10) : undefined);

// the first day of the week for the locale, 0 for Sunday, and its weekend, 1 for Monday; null
// where the browser cannot say
function weekInfo(locale: string): { firstDay: number; weekend: number[] } | null {
    const intl = new Intl.Locale(locale) as any;
    const info = intl.getWeekInfo ? intl.getWeekInfo() : intl.weekInfo;
    return info?.firstDay ? info : null;
}

/** @internal Today where the person looking at it is, or in `timeZone`, as `YYYY-MM-DD`. */
export function todayIn(timeZone?: string): string {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: string) => parts.find(p => p.type === type)!.value;
    return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * @internal
 *
 * The grid Zag's `api.weeks`, `api.weekDays` and `api.visibleRangeText` describe, or `null` where
 * the browser does not know the first day of the week of the locale.
 *
 * @param today - Today in the browser, as `YYYY-MM-DD`.
 * @param offset - The months after the first visible one, for a calendar of several months.
 */
export function dayGrid(props: Record<string, any>, today: string, offset = 0): DayGrid | null {
    const locale: string = props.locale ?? 'en-US';
    const first =
        typeof props.startOfWeek === 'number' ? props.startOfWeek : weekInfo(locale)?.firstDay;
    if (first == null) return null;
    const [min, max] = [isoOf(props.min), isoOf(props.max)];
    let focused =
        isoOf(props.focusedValue ?? props.defaultFocusedValue) ??
        [...(props.value ?? props.defaultValue ?? [])].map(isoOf).toSorted()[0] ??
        today;
    if (min && focused < min) focused = min;
    if (max && focused > max) focused = max;
    const [year, month] = focused.split('-').map(Number);
    const start = Date.UTC(year, month - 1 + offset, 1);
    const end = Date.UTC(year, month + offset, 0);
    const days = new Date(end).getUTCDate();
    const lead = (new Date(start).getUTCDay() - (first % 7) + 7) % 7;
    const count = props.fixedWeeks ? 6 : Math.ceil((lead + days) / 7);
    const from = start - lead * DAY;

    const weeks = Array.from({ length: count }, (_, w) =>
        Array.from({ length: 7 }, (_, d) => {
            const time = from + (w * 7 + d) * DAY;
            const date = new Date(time);
            return { iso: iso(date), day: date.getUTCDate(), outside: time < start || time > end };
        })
    );
    const name = (options: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    const [long, short, narrow] = (['long', 'short', 'narrow'] as const).map(weekday =>
        name({ weekday })
    );
    const weekDays = Array.from({ length: 7 }, (_, d) => {
        const date = new Date(from + d * DAY);
        return { long: long.format(date), short: short.format(date), narrow: narrow.format(date) };
    });
    return {
        weeks,
        weekDays,
        rangeText: name({ month: 'long', year: 'numeric' }).format(new Date(start)),
        focused,
    };
}

/**
 * @internal
 *
 * What a stylesheet reads from a day, before anyone hovers or picks a date: the bare attributes Zag
 * writes on its trigger that are on. A day is unavailable only outside `min` and `max`: an
 * `isDateUnavailable` function does not come with the props.
 */
export function dayFlags(
    props: Record<string, any>,
    grid: DayGrid,
    today: string
): (day: GridDay) => Record<string, boolean> {
    const weekend = weekInfo(props.locale ?? 'en-US')?.weekend ?? [6, 7];
    const range = props.selectionMode === 'range';
    const values = [...(props.value ?? props.defaultValue ?? [])].map(isoOf).toSorted();
    const [min, max] = [isoOf(props.min), isoOf(props.max)];
    const full =
        props.selectionMode === 'multiple' &&
        props.maxSelectedDates != null &&
        values.length >= props.maxSelectedDates;
    return ({ iso, outside }) => {
        const unavailable = Boolean((min && iso < min) || (max && iso > max));
        const selected = values.includes(iso);
        const disabled =
            unavailable || (outside && !props.outsideDaySelectable) || (full && !selected);
        return {
            'data-today': iso === today,
            'data-selected': selected,
            'data-disabled': disabled,
            'data-selectable': !disabled,
            'data-unavailable': unavailable,
            'data-outside-range': outside,
            'data-focus': iso === grid.focused && (!outside || Boolean(props.outsideDaySelectable)),
            'data-range-start': range && values[0] === iso,
            'data-range-end': range && values[1] === iso,
            'data-in-range':
                range && values.length > 1 && values[0]! <= iso && iso <= values.at(-1)!,
            'data-weekend': weekend.includes(new Date(`${iso}T00:00:00Z`).getUTCDay() || 7),
        };
    };
}
