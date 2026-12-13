import * as select from '@zag-js/select';
import { afterEach, describe, expect, it } from 'vitest';
import { getInstance, mountAll } from '../src';
import { Combobox } from '../src/components/combobox/combobox';
import { Select } from '../src/components/select/select';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes as attrs } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));

const food = [
    { value: 'a', label: 'Apple', group: 'fruit' },
    { value: 'b', label: 'Banana', group: 'fruit' },
    { value: 'c', label: 'Carrot', group: 'veg' },
];

/** A Select as a page renders it: groups with their items, and the options of the hidden select. */
function renderSelect() {
    const collector = createCollector();
    const s = Select.ssr(collector, {
        id: 's',
        name: 'food',
        collection: { items: food, groupByKey: 'group' },
    });
    const group = (id: string) =>
        `<div${attrs(s.itemGroup({ id }))}><span${attrs(s.itemGroupLabel({ htmlFor: id }))}>${id}</span>` +
        food
            .filter(item => item.group === id)
            .map(
                item =>
                    `<div${attrs(s.item({ item }))}><span${attrs(s.itemText({ item }))}>${item.label}</span></div>`
            )
            .join('') +
        '</div>';
    document.body.innerHTML =
        collector.toScript() +
        `<div${attrs(s.root())}><select${attrs(s.hiddenSelect())}><option value="">Choose</option>` +
        food.map(item => `<option value="${item.value}">${item.label}</option>`).join('') +
        `</select><div${attrs(s.content())}><div${attrs(s.list())}>${group('fruit')}${group('veg')}</div>` +
        `<div${attrs(s.empty())}>Nothing found</div></div></div>`;
    mountAll('select', ({ props }) => new Select(props).init());
    return getInstance<Select>('select', 's')!;
}

const item = (value: string) =>
    document.querySelector<HTMLElement>(`[data-select-item][data-value="${value}"]`)!;
const group = (value: string) =>
    document.querySelector<HTMLElement>(`[data-select-item-group][data-value="${value}"]`)!;

describe('Select', () => {
    it('hides what a filtered collection no longer holds, and marks an empty one', () => {
        const instance = renderSelect();
        expect(item('a').hidden).toBe(false);

        instance.updateProps({ collection: { items: [food[2]], groupByKey: 'group' } });
        expect([item('a').hidden, item('b').hidden, item('c').hidden]).toEqual([true, true, false]);
        expect([group('fruit').hidden, group('veg').hidden]).toEqual([true, false]);
        expect(document.querySelector('[data-select-content]')!.hasAttribute('data-empty')).toBe(
            false
        );

        instance.updateProps({ collection: { items: [] } });
        expect(document.querySelector('[data-select-content]')!.hasAttribute('data-empty')).toBe(
            true
        );
        expect(document.querySelector('[data-select-empty]')!.hasAttribute('data-empty')).toBe(
            true
        );
    });

    it('selects the options of the hidden select, and selects none for no value', async () => {
        const instance = renderSelect();
        const hidden = document.querySelector('select')!;
        expect(hidden.selectedIndex).toBe(-1);

        instance.api.selectValue('c');
        await tick();
        expect(hidden.value).toBe('c');
        expect(item('c').getAttribute('data-state')).toBe('checked');
    });
});

/** A Combobox as a page renders it, mounted. */
function renderCombobox(extra: Record<string, unknown>) {
    const collector = createCollector();
    const c = Combobox.ssr(collector, { id: 'c', collection: { items: food }, ...extra });
    document.body.innerHTML =
        collector.toScript() +
        `<div${attrs(c.root())}><input${attrs(c.input())}><div${attrs(c.content())}>` +
        food.map(entry => `<div${attrs(c.item({ item: entry }))}>${entry.label}</div>`).join('') +
        '</div></div>';
    mountAll('combobox', ({ props }) => new Combobox(props).init());
    return getInstance<Combobox>('combobox', 'c')!;
}
/** The name and value of every hidden input the combobox submits. */
const submitted = () =>
    [
        ...document.querySelectorAll<HTMLInputElement>('[data-combobox-root] input[type="hidden"]'),
    ].map(input => [input.name, input.value]);

describe('Combobox', () => {
    it('submits the values through hidden inputs, the input shows the label', async () => {
        const instance = renderCombobox({ name: 'food', defaultValue: ['a'], multiple: true });
        const input = document.querySelector<HTMLInputElement>('[data-combobox-input]')!;
        expect(input.hasAttribute('name')).toBe(false);
        expect(submitted()).toEqual([['food', 'a']]);

        instance.api.setValue(['a', 'c']);
        await tick();
        expect(submitted()).toEqual([
            ['food', 'a'],
            ['food', 'c'],
        ]);

        instance.api.setValue([]);
        await tick();
        expect(submitted()).toEqual([]);
    });

    it('submits nothing without a name', () => {
        renderCombobox({ defaultValue: ['a'] });
        // a positive control: the value is there, only the name is not
        expect(document.querySelector<HTMLInputElement>('[data-combobox-input]')!.value).toBe(
            'Apple'
        );
        expect(submitted()).toEqual([]);
    });
});

describe('the props of ssr()', () => {
    it('must arrive in the browser as they were passed', () => {
        const collector = createCollector();
        expect(() =>
            Select.ssr(collector, { collection: select.collection({ items: food }) as any })
        ).toThrow('ListCollection');
        expect(() => Select.ssr(collector, { onValueChange: () => {} })).toThrow('function');
        // a positive control: the wire shape passes
        expect(() => Select.ssr(collector, { collection: { items: food } })).not.toThrow();
    });
});
