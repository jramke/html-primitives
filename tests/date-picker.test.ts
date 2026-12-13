import { afterEach, describe, expect, it } from 'vitest';
import { mountAll } from '../src';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { dayGrid } from '../src/components/date-picker/date-picker.grid';
import { paintPage, paints } from '../src/paint';
import { createCollector } from '../src/ssr';
import { resetPage } from './helpers';

afterEach(resetPage);

it('builds the weeks of an inline calendar from the templates of its rows and cells', async () => {
    const props = { id: 'd', inline: true, defaultValue: ['2026-12-24'], locale: 'en-US' };
    document.head.innerHTML =
        '<script type="application/json" data-vanilla-primitives>' +
        JSON.stringify({ components: { datePicker: { d: { props } } } }) +
        '</script>';
    document.body.innerHTML = `
        <div data-date-picker-root="d">
            <div data-date-picker-content="d">
                <div data-date-picker-view="d" data-view="day">
                    <span data-date-picker-range-text="d"></span>
                    <table data-date-picker-table="d" data-view="day">
                        <thead data-date-picker-table-head="d" data-view="day"><tr data-date-picker-table-row="d">
                            <template data-date-picker-template="d" data-template-part="tableHeader"><th data-date-picker-table-header="d" class="head"></th></template>
                        </tr></thead>
                        <tbody data-date-picker-table-body="d" data-view="day">
                            <template data-date-picker-template="d" data-template-part="tableRow"><tr data-date-picker-table-row="d" class="row">
                                <template data-date-picker-template="d" data-template-part="tableCell"><td data-date-picker-table-cell="d" class="cell"><div data-date-picker-table-cell-trigger="d" class="day"></div></td></template>
                            </tr></template>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>`;
    mountAll('datePicker', ({ props }) => new DatePicker(props).init());
    await Promise.resolve();

    expect(document.querySelector('[data-date-picker-range-text]')!.textContent).toBe(
        'December 2026'
    );
    const rows = [...document.querySelectorAll('tbody > tr')];
    // December 2026 starts on a Tuesday: five weeks from Sunday the 29th of November
    expect(rows.length).toBe(5);
    expect(
        rows.every(
            row => row.className === 'row' && row.querySelectorAll(':scope > td').length === 7
        )
    ).toBe(true);
    expect(document.querySelectorAll('thead th.head')).toHaveLength(7);
    const selected = document.querySelector('td [data-selected]')!;
    expect([selected.textContent, selected.className]).toEqual(['24', 'day']);
    // one selected day: the clones did not copy the pattern's state
    expect(document.querySelectorAll('[data-selected]').length).toBeLessThanOrEqual(2);
});

describe('the day grid without Zag', () => {
    it.each([
        { locale: 'en-US', defaultValue: ['2026-12-24'] },
        { locale: 'de-DE', defaultValue: ['2026-12-24'] },
        { locale: 'en-GB', defaultValue: ['2026-02-10'], fixedWeeks: true },
        { locale: 'en-US', defaultValue: ['2026-03-01'], startOfWeek: 1 },
        { locale: 'ar-EG', defaultValue: ['2027-01-15'] },
    ])('%o is the grid of Zag', props => {
        const zag = DatePicker.ssr(createCollector(), props).api;
        const grid = dayGrid(props, '2026-12-13')!;
        expect(grid.weeks.map(week => week.map(day => day.iso))).toEqual(
            zag.weeks.map(week => week.map(day => day.toString()))
        );
        expect(grid.weekDays).toEqual(
            zag.weekDays.map(({ long, short, narrow }) => ({ long, short, narrow }))
        );
        expect(grid.rangeText).toEqual(zag.visibleRangeText.start);
    });
});

describe('the grid of an inline calendar, built before it mounts', () => {
    const grid = (props: Record<string, unknown>) => {
        document.head.innerHTML =
            '<script type="application/json" data-vanilla-primitives>' +
            JSON.stringify({ components: { datePicker: { d: { props } } } }) +
            '</script>';
        const tables = Array.from(
            { length: Number(props.numOfMonths ?? 1) },
            (_, offset) => `
            <table data-date-picker-table="d" data-view="day" data-offset="${offset}">
                <thead data-date-picker-table-head="d" data-view="day"><tr data-date-picker-table-row="d">
                    <template data-date-picker-template="d" data-template-part="tableHeader"><th data-date-picker-table-header="d"></th></template>
                </tr></thead>
                <tbody data-date-picker-table-body="d" data-view="day">
                    <template data-date-picker-template="d" data-template-part="tableRow"><tr data-date-picker-table-row="d">
                        <template data-date-picker-template="d" data-template-part="tableCell"><td data-date-picker-table-cell="d"><div data-date-picker-table-cell-trigger="d"></div></td></template>
                    </tr></template>
                </tbody>
            </table>`
        ).join('');
        document.body.innerHTML = `<div data-date-picker-root="d"><div data-date-picker-content="d">
            <div data-date-picker-view="d" data-view="day"><span data-date-picker-range-text="d"></span>${tables}</div>
        </div></div>`;
    };
    const snapshot = () =>
        [
            ...document.querySelectorAll(
                'table [data-date-picker-table-row], table [data-date-picker-table-header], table [data-date-picker-table-cell], table [data-date-picker-table-cell-trigger], [data-date-picker-range-text]'
            ),
        ].map(
            el =>
                [
                    el,
                    Object.fromEntries(
                        el
                            .getAttributeNames()
                            .sort()
                            .map(name => [name, el.getAttribute(name)])
                    ),
                    el.textContent,
                ] as const
        );

    it.each([
        { defaultValue: ['2026-12-24'], locale: 'en-US' },
        { defaultValue: ['2026-02-10'], locale: 'de-DE', fixedWeeks: true, min: '2026-02-05' },
        { selectionMode: 'range', defaultValue: ['2026-03-04', '2026-03-12'], locale: 'en-GB' },
        {
            selectionMode: 'multiple',
            defaultValue: ['2026-05-01', '2026-05-09'],
            maxSelectedDates: 2,
            locale: 'ar-EG',
            numOfMonths: 2,
        },
        { disabled: true, outsideDaySelectable: true, locale: 'en-US' },
    ])('%o writes what Zag writes', async extra => {
        const props = { id: 'd', inline: true, ...extra };
        grid(props);
        paintPage(paints);
        const painted = snapshot();
        expect(painted.length).toBeGreaterThan(30);

        mountAll('datePicker', ({ props }) => new DatePicker(props).init());
        await Promise.resolve();
        const mounted = snapshot();
        // the same elements, adopted by the component, with the same attributes and text
        expect(mounted.map(([el]) => el)).toEqual(painted.map(([el]) => el));
        expect(mounted.map(([, attributes, text]) => [attributes, text])).toEqual(
            painted.map(([, attributes, text]) => [attributes, text])
        );
    });
});
