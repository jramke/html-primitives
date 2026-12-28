import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mergeProps, mountAll } from '../src';
import { Accordion } from '../src/components/accordion/accordion';
import { Combobox } from '../src/components/combobox/combobox';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { Form } from '../src/components/form/form';
import { Input } from '../src/components/input/input';
import { NavigationMenu } from '../src/components/navigation-menu/navigation-menu';
import { Select } from '../src/components/select/select';
import { SignaturePad } from '../src/components/signature-pad/signature-pad';
import { Tabs } from '../src/components/tabs/tabs';
import { Toc } from '../src/components/toc/toc';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes as attrs } from './helpers';

afterEach(resetPage);
beforeEach(() => {
    globalThis.URL.createObjectURL ??= () => 'blob:x';
    globalThis.URL.revokeObjectURL ??= () => {};
});

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector)!;
const texts = (selector: string) =>
    [...document.querySelectorAll(selector)].map(e => e.textContent);
const tick = () => new Promise(resolve => setTimeout(resolve));

it('changes the arguments of a getter, over those the server recorded, on every render', async () => {
    const collector = createCollector();
    const nav = NavigationMenu.ssr(collector, { id: 'n' });
    document.body.innerHTML =
        ['/a', '/b']
            .map(
                value =>
                    `<a${attrs(nav.link({ value, current: value === '/a' || undefined }))}></a>`
            )
            .join('') + collector.toScript();
    let path = '/a';
    const current = () =>
        [...document.querySelectorAll('a')].map(a => [
            a.getAttribute('aria-current'),
            a.hasAttribute('data-current'),
        ]);
    let instance!: NavigationMenu;
    mountAll('navigationMenu', ({ props }) => {
        instance = new NavigationMenu({
            ...props,
            parts: { link: ({ args, next }) => next({ current: args.value === path }) },
        }).init();
        return instance;
    });
    expect(current()).toEqual([
        ['page', true],
        [null, false],
    ]);

    path = '/b';
    instance.refresh();
    await tick();
    expect(current()).toEqual([
        [null, false],
        ['page', true],
    ]);
});

it('changes the props of a getter, in the browser and on the server', async () => {
    const collector = createCollector();
    const server = Tabs.ssr(
        collector,
        { id: 't', defaultValue: 'a' },
        { parts: { trigger: ({ args, next }) => ({ ...next(), 'data-mine': args.value }) } }
    );
    expect(server.trigger({ value: 'a' })).toMatchObject({
        'data-mine': 'a',
        'aria-selected': 'true',
    });
    // functions stay out of the hydration data
    expect(collector.toScript()).not.toContain('parts');

    document.body.innerHTML =
        '<button data-tabs-trigger="t" data-value="a"></button><button data-tabs-trigger="t" data-value="b"></button>';
    const onClick = vi.fn<() => void>();
    const tabs = new Tabs({
        id: 't',
        defaultValue: 'a',
        parts: {
            trigger: ({ args, next, api, el, component }) => {
                expect([el!.dataset.value, component.id]).toEqual([args.value, 't']);
                return mergeProps(next(), {
                    onClick,
                    onPointerEnter: () => api.setValue(args.value),
                });
            },
        },
    }).init();
    const [, b] = document.querySelectorAll('button');
    b.dispatchEvent(new Event('pointerenter'));
    await tick();
    expect(tabs.api.value).toBe('b');
    b.click();
    expect(onClick).toHaveBeenCalledOnce();
    tabs.destroy();
});

it('types the arguments by the getter', () => {
    const tabs = new Tabs({
        id: 't',
        parts: {
            // @ts-expect-error: a trigger has no such argument
            trigger: ({ next }) => next({ nope: true }),
            content: ({ args, next }) => next({ value: args.value.trim() }),
            mine: ({ args }) => ({ title: args.anything }),
        },
    });
    expect(tabs).toBeInstanceOf(Tabs);
});

it('writes `children` as the text of a part, before the one of the component', () => {
    const props = {
        id: 's',
        multiple: true,
        collection: { items: people },
        defaultValue: ['ada', 'bob'],
    };
    const count = ({ api, next }: any) => ({ ...next(), children: `${api.value.length} <b>` });
    const collector = createCollector();
    expect(Select.ssr(collector, props).text('valueText')).toBe('Ada, Bob');
    expect(Select.ssr(collector, props, { parts: { valueText: count } }).text('valueText')).toBe(
        '2 <b>'
    );

    document.body.innerHTML = '<span data-select-value-text="s" data-placeholder="None"></span>';
    const select = new Select({ ...props, parts: { valueText: count } }).init();
    expect($('span').textContent).toBe('2 <b>');
    expect($('span').children).toHaveLength(0);
    select.destroy();

    const empty = new Select({
        ...props,
        parts: { valueText: ({ next }) => ({ ...next(), children: '' }) },
    }).init();
    expect($('span').textContent).toBe('None');
    empty.destroy();
});

const people = [
    { value: 'ada', label: 'Ada', email: 'ada@example.com' },
    { value: 'bob', label: 'Bob', email: 'bob@example.com' },
];

it('fills your own elements in the items a Combobox clones', async () => {
    const collector = createCollector();
    const c = Combobox.ssr(
        collector,
        { id: 'c', collection: { items: [people[0]] } },
        { extraParts: ['itemEmail'] }
    );
    const row = (item: string, text: string) =>
        `<div${item}><span${attrs(c.part('itemText'))}>${text}</span><small${attrs(c.part('itemEmail'))}></small></div>`;
    document.body.innerHTML =
        `<div${attrs(c.list())}>${row(attrs(c.item({ item: people[0] })), 'Ms. Ada')}` +
        `<template${attrs(c.template('item'))}>${row(attrs(c.part('item')), '')}</template></div>` +
        collector.toScript();
    let combobox!: Combobox;
    mountAll('combobox', ({ props }) => {
        combobox = new Combobox({
            ...props,
            parts: {
                itemEmail: ({ args, next }) => {
                    expect(next()).toEqual({});
                    return { title: args.item.label, children: args.item.email };
                },
            },
        }).init();
        return combobox;
    });
    expect(texts('small')).toEqual(['ada@example.com']);

    combobox.updateProps({ collection: { items: people } });
    await tick();
    expect(texts('small')).toEqual(['ada@example.com', 'bob@example.com']);
    expect($('[data-value="bob"] small').title).toBe('Bob');
    // the label of a cloned item is filled, the text of the server stays
    expect(texts('span')).toEqual(['Ms. Ada', 'Bob']);

    combobox.updateProps({ collection: { items: [people[0], { ...people[1], label: 'Rob' }] } });
    await tick();
    expect(texts('span')).toEqual(['Ms. Ada', 'Rob']);
});

it('leaves an item text alone that holds more than a text', () => {
    document.body.innerHTML =
        '<div data-select-item="s" data-value="ada"><span data-select-item-text="s"><svg></svg></span></div>';
    const select = new Select({ id: 's', collection: { items: people } }).init();
    expect($('span').innerHTML).toBe('<svg></svg>');
    select.destroy();
});

it('reaches the days a DatePicker renders, and your own elements in them', async () => {
    document.body.innerHTML = `
        <span data-date-picker-range-text="d"></span>
        <table data-date-picker-table="d" data-view="day">
            <thead data-date-picker-table-head="d"><tr data-date-picker-table-row="d">
                <template data-date-picker-template="d" data-template-part="tableHeader"><th data-date-picker-table-header="d"></th></template>
            </tr></thead>
            <tbody data-date-picker-table-body="d">
                <template data-date-picker-template="d" data-template-part="tableRow"><tr data-date-picker-table-row="d">
                    <template data-date-picker-template="d" data-template-part="tableCell"><td data-date-picker-table-cell="d"><div data-date-picker-table-cell-trigger="d"></div><i data-date-picker-price="d"></i></td></template>
                </tr></template>
            </tbody>
        </table>`;
    const picker = new DatePicker({
        id: 'd',
        inline: true,
        defaultValue: ['2026-12-24'],
        locale: 'en-US',
        parts: {
            dayTableCellTrigger: ({ args, next }) => ({
                ...next(),
                'data-holiday': args.value.toString() === '2026-12-25' ? '' : undefined,
            }),
            tableHeader: ({ next }) => {
                const props = next();
                return { ...props, children: props['aria-label'].slice(0, 2) };
            },
            rangeText: () => ({ children: 'Now' }),
            price: ({ args }) => ({ children: args.date.day * 10 }),
        },
    }).init();
    await tick();
    expect(texts('[data-holiday]')).toEqual(['25']);
    expect($('[data-holiday]').getAttribute('role')).toBe('button');
    expect(texts('th')).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);
    expect($('span').textContent).toBe('Now');
    expect($('[data-holiday] + i').textContent).toBe('250');
    picker.destroy();
});

it('reaches the files a FileUpload renders, and your own elements in them', () => {
    document.body.innerHTML = `
        <ul data-file-upload-item-group="f" data-type="accepted">
            <template data-file-upload-template="f" data-template-part="item"><li data-file-upload-item="f">
                <b data-file-upload-item-name="f"></b><i data-file-upload-kind="f"></i><u data-file-upload-item-error="f"></u>
            </li></template>
        </ul>`;
    const upload = new FileUpload({
        id: 'f',
        defaultAcceptedFiles: [new File(['a'], 'a.txt', { type: 'text/plain' })],
        parts: {
            itemName: ({ args, next }) => ({ ...next(), children: args.file.name.toUpperCase() }),
            itemError: ({ args, next }) => ({ ...next(), title: String(args.errors.length) }),
            kind: ({ args }) => ({ children: args.file.type }),
        },
    }).init();
    expect($('b').textContent).toBe('A.TXT');
    expect($('i').textContent).toBe('text/plain');
    expect([$('u').title, $('u').hidden]).toEqual(['0', true]);
    upload.destroy();
});

it('keeps a closed content of an Accordion in the page, on the server and in the browser', () => {
    const parts = {
        itemContent: ({ next }: any) => ({ ...next(), hidden: undefined }),
    };
    const accordion = Accordion.ssr(createCollector(), { id: 'a' }, { parts });
    const html = attrs(accordion.itemContent({ value: 'one' }));
    expect(html).not.toContain('hidden');
    expect(html).toContain('data-state="closed"');

    document.body.innerHTML = `<div${html}></div>`;
    const instance = new Accordion({ id: 'a', parts }).init();
    expect($('div').hidden).toBe(false);
    instance.destroy();
});

it('reaches the parts that components render on their own', () => {
    document.body.innerHTML = `
        <input data-input-input="i">
        <div data-form-error-text="f">Default</div>
        <a data-toc-link="t" data-value="one"></a>
        <svg data-signature-pad-segment="s"></svg>`;
    const input = new Input({
        id: 'i',
        defaultValue: 'x',
        parts: { input: ({ next }) => ({ ...next(), title: 'mine' }) },
    }).init();
    expect([$('input').title, $<HTMLInputElement>('input').value]).toEqual(['mine', 'x']);
    const form = new Form({
        id: 'f',
        parts: { errorText: ({ next }) => ({ ...next(), children: 'Mine' }) },
    }).init();
    expect($('[data-form-error-text]').textContent).toBe('Mine');
    const toc = new Toc({
        id: 't',
        items: [{ value: 'one', depth: 2 }],
        parts: { link: ({ args, next }) => ({ ...next(), title: String(args.item.depth) }) },
    }).init();
    expect($('a').title).toBe('2');
    const pad = new SignaturePad({
        id: 's',
        defaultPaths: ['M0 0'],
        parts: { segmentPath: ({ args, next }) => ({ ...next(), 'data-path': args.path }) },
    }).init();
    expect($('path').getAttribute('data-path')).toBe('M0 0');
    for (const instance of [input, form, toc, pad]) instance.destroy();
});
