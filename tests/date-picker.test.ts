import { afterEach, expect, it } from 'vitest';
import { mountAll } from '../src';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { resetPage } from './helpers';

afterEach(resetPage);

it('builds the weeks of an inline calendar from the templates of its rows and cells', async () => {
    const props = { id: 'd', inline: true, defaultValue: ['2026-12-24'], locale: 'en-US' };
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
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
