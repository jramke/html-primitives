import { parse } from '@zag-js/date-picker';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountAll } from '../src';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Field } from '../src/components/field/field';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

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

const form = () => document.querySelector('form')!;
const submitted = () => [...new FormData(form()).entries()];
const renderForm = (content: string) => {
    document.body.innerHTML = `<form><div data-date-picker-root="d">${content}</div></form>`;
};
const INPUT = '<input data-date-picker-input="d">';

describe('what a form submits', () => {
    it('is the ISO date in every locale, one entry per date, and nothing without one', async () => {
        renderForm(INPUT);
        const picker = new DatePicker({
            id: 'd',
            name: 'trip',
            locale: 'de-DE',
            selectionMode: 'range',
            defaultValue: ['2026-12-24', '2026-12-26'],
        }).init();
        await Promise.resolve();

        expect(document.querySelector<HTMLInputElement>('[data-date-picker-input]')!.value).toBe(
            '24.12.2026'
        );
        expect(submitted()).toEqual([
            ['trip', '2026-12-24'],
            ['trip', '2026-12-26'],
        ]);

        picker.api.setValue([parse('2027-01-02')]);
        await vi.waitFor(() => expect(submitted()).toEqual([['trip', '2027-01-02']]));

        picker.updateProps({ disabled: true });
        expect(submitted()).toEqual([]);

        picker.updateProps({ disabled: false });
        expect(submitted()).toHaveLength(1);
        picker.api.clearValue();
        await vi.waitFor(() => expect(submitted()).toEqual([]));
        picker.destroy();
    });

    it('takes over the hidden input a server wrote', () => {
        renderForm(
            `${INPUT}<input type="hidden" data-date-picker-hidden-input="d" name="day" value="2026-12-24">`
        );
        const written = document.querySelector('[type="hidden"]');
        const picker = new DatePicker({
            id: 'd',
            name: 'day',
            defaultValue: ['2026-12-24'],
        }).init();

        expect(submitted()).toEqual([['day', '2026-12-24']]);
        expect([...document.querySelectorAll('[type="hidden"]')]).toEqual([written]);
        picker.destroy();
    });

    it('takes another format from formValues()', async () => {
        class UnixDatePicker extends DatePicker {
            formValues() {
                return this.api.value.map(date => String(date.toDate('UTC').getTime() / 1000));
            }
        }
        renderForm(INPUT);
        const picker = new UnixDatePicker({
            id: 'd',
            name: 'day',
            defaultValue: ['2026-12-24'],
        }).init();

        expect(submitted()).toEqual([['day', '1798070400']]);
        picker.destroy();
    });

    it('is there when the change event fires, also for a calendar without an input', async () => {
        for (const content of [INPUT, '']) {
            renderForm(content);
            const picker = new DatePicker({ id: 'd', name: 'day', inline: true }).init();
            const seen: unknown[] = [];
            form().addEventListener('change', () => seen.push(submitted()));
            picker.api.setValue([parse('2026-12-24')]);

            await vi.waitFor(() => expect(seen).toEqual([[['day', '2026-12-24']]]));
            picker.destroy();
        }
    });

    it('is the value of the Field around it', async () => {
        document.body.innerHTML = `<form><div data-field-root="f">
            <div data-date-picker-root="d">${INPUT}</div>
        </div></form>`;
        const field = new Field({ id: 'f', name: 'delivery', required: true }).init();
        const picker = new DatePicker({ id: 'd', locale: 'de-DE' }).init();
        await vi.waitFor(() =>
            expect(picker.optionalPart('input')).toHaveProperty('required', true)
        );

        picker.api.setValue([parse('2026-12-24')]);
        await vi.waitFor(() => expect(field.api.getValue()).toBe('2026-12-24'));
        picker.destroy();
        field.destroy();
    });
});

it('fills the month and year selects, and follows them', async () => {
    document.body.innerHTML = `<div data-date-picker-root="d"><div data-date-picker-content="d">
        <select data-date-picker-month-select="d"></select>
        <select data-date-picker-year-select="d"></select>
    </div></div>`;
    const picker = new DatePicker({
        id: 'd',
        inline: true,
        locale: 'de-DE',
        min: '2026-03-10',
        max: '2028-12-31',
        defaultValue: ['2026-12-24'],
    }).init();
    await Promise.resolve();

    const [months, years] = [...document.querySelectorAll('select')];
    expect(Array.from(months.options, option => option.text).slice(0, 3)).toEqual([
        'Januar',
        'Februar',
        'März',
    ]);
    expect(Array.from(months.options).filter(option => option.disabled)).toHaveLength(2);
    expect(Array.from(years.options, option => option.value)).toEqual(['2026', '2027', '2028']);
    expect([months.value, years.value]).toEqual(['12', '2026']);

    years.value = '2027';
    years.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.waitFor(() => expect(picker.api.visibleRangeText.start).toBe('Dezember 2027'));
    // every month of 2027 is in the range
    expect(Array.from(months.options).some(option => option.disabled)).toBe(false);

    picker.updateProps({ min: '2027-01-01', max: '2027-12-31' });
    expect(Array.from(years.options, option => option.value)).toEqual(['2027']);
    picker.destroy();
});

const weekTemplate = (tag: string, part: string) =>
    `<template data-date-picker-template="d" data-template-part="${part}" data-when-type="week-number"><${tag} data-date-picker-${part === 'tableCell' ? 'table-cell' : 'table-header'}="d" class="week">${tag === 'th' ? 'KW' : ''}</${tag}></template>`;
const renderCalendar = (header = '', cell = '') => {
    document.body.innerHTML = `<div data-date-picker-root="d"><div data-date-picker-content="d">
        <table data-date-picker-table="d" data-view="day">
            <thead data-date-picker-table-head="d"><tr data-date-picker-table-row="d">${header}
                <template data-date-picker-template="d" data-template-part="tableHeader"><th data-date-picker-table-header="d"></th></template>
            </tr></thead>
            <tbody data-date-picker-table-body="d">
                <template data-date-picker-template="d" data-template-part="tableRow"><tr data-date-picker-table-row="d">${cell}
                    <template data-date-picker-template="d" data-template-part="tableCell"><td data-date-picker-table-cell="d"><div data-date-picker-table-cell-trigger="d"></div></td></template>
                </tr></template>
            </tbody>
        </table></div></div>`;
};

describe('showWeekNumbers', () => {
    const weeks = {
        id: 'd',
        inline: true,
        locale: 'de-DE',
        showWeekNumbers: true,
        defaultValue: ['2026-12-24'],
    };
    const firstCells = () =>
        [...document.querySelectorAll('tr')].map(row => row.querySelector(':scope > :is(th, td)')!);

    it('puts the week in front of its days, from a template of its own', async () => {
        renderCalendar(weekTemplate('th', 'tableHeader'), weekTemplate('td', 'tableCell'));
        const picker = new DatePicker(weeks).init();
        await Promise.resolve();

        expect(firstCells().map(cell => cell.textContent)).toEqual([
            'KW',
            '49',
            '50',
            '51',
            '52',
            '53',
        ]);
        expect(firstCells().every(cell => cell.className === 'week')).toBe(true);
        expect(firstCells()[1].getAttribute('role')).toBe('rowheader');
        expect(document.querySelectorAll('tbody tr:first-of-type > td')).toHaveLength(8);

        // the next month keeps one week cell per row
        picker.api.goToNext();
        await vi.waitFor(() => expect(firstCells()[1].textContent).toBe('53'));
        expect(document.querySelectorAll('td.week')).toHaveLength(
            document.querySelectorAll('tbody tr').length
        );

        picker.updateProps({ showWeekNumbers: false });
        expect(document.querySelectorAll('.week')).toHaveLength(0);
        picker.destroy();
    });

    it('uses the template of a day without one', async () => {
        renderCalendar();
        const picker = new DatePicker(weeks).init();
        await Promise.resolve();

        expect(document.querySelectorAll('thead th')).toHaveLength(8);
        expect(firstCells()[1].innerHTML).toBe('49');
        picker.destroy();
    });
});

it('names the table of each month after it, on the server as in the browser', async () => {
    const props = {
        id: 'd',
        locale: 'en-US',
        selectionMode: 'range' as const,
        numOfMonths: 2,
        defaultValue: ['2026-12-24', '2026-12-26'],
    };
    const ssr = DatePicker.ssr(createCollector(), props);
    document.body.innerHTML = `<div${toAttributes(ssr.root())}>
        <table${toAttributes(ssr.table({ view: 'day' }))}></table>
        <table${toAttributes(ssr.table({ view: 'day', id: '1' }))} data-offset="1"></table>
    </div>`;
    const labels = () =>
        [...document.querySelectorAll('table')].map(table => table.getAttribute('aria-label'));
    expect(labels()).toEqual(['December 2026', 'January 2027']);

    const picker = new DatePicker(props).init();
    await Promise.resolve();
    expect(labels()).toEqual(['December 2026', 'January 2027']);
    picker.destroy();
});
