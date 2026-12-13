// The day grid of a DatePicker without Zag, for the paint step: the weeks of the visible month for
// the locale's first day of the week, the names of the weekdays and the month. Held against Zag's
// api in tests/date-picker.test.ts.

const DAY = 86_400_000;

/** One day of the grid: its ISO date, its number, and whether it belongs to another month. */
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
}

const iso = (date: Date) => date.toISOString().slice(0, 10);

// the first day of the week for the locale, 0 for Sunday; null where the browser cannot say
function firstDayOfWeek(locale: string, startOfWeek: unknown): number | null {
    if (typeof startOfWeek === 'number') return startOfWeek;
    const info = (Intl.Locale.prototype as any).getWeekInfo
        ? (new Intl.Locale(locale) as any).getWeekInfo()
        : (new Intl.Locale(locale) as any).weekInfo;
    return info?.firstDay ? info.firstDay % 7 : null;
}

/**
 * @internal
 *
 * The grid Zag's `api.weeks`, `api.weekDays` and `api.visibleRangeText` describe, or `null` where
 * the browser does not know the first day of the week of the locale.
 *
 * @param today - Today in the browser, as `YYYY-MM-DD`.
 */
export function dayGrid(props: Record<string, any>, today: string): DayGrid | null {
    const locale: string = props.locale ?? 'en-US';
    const first = firstDayOfWeek(locale, props.startOfWeek);
    if (first === null) return null;
    const focused: string =
        props.focusedValue ??
        props.defaultFocusedValue ??
        (props.value ?? props.defaultValue)?.[0] ??
        today;
    const [year, month] = focused.split('-').map(Number);
    const start = Date.UTC(year, month - 1, 1);
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const lead = (new Date(start).getUTCDay() - first + 7) % 7;
    const count = props.fixedWeeks ? 6 : Math.ceil((lead + days) / 7);
    const from = start - lead * DAY;

    const weeks = Array.from({ length: count }, (_, w) =>
        Array.from({ length: 7 }, (_, d) => {
            const date = new Date(from + (w * 7 + d) * DAY);
            return {
                iso: iso(date),
                day: date.getUTCDate(),
                outside: date.getUTCMonth() !== month - 1,
            };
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
    };
}
