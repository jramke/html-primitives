import { describe, expect, it } from 'vitest';
import { contractOf } from '../src/contract';
import { Accordion } from '../src/components/accordion/accordion';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Dialog } from '../src/components/dialog/dialog';
import { Editable } from '../src/components/editable/editable';
import { Menu } from '../src/components/menu/menu';
import { Pagination } from '../src/components/pagination/pagination';
import { Select } from '../src/components/select/select';
import { Tabs } from '../src/components/tabs/tabs';

// The contract is found by rendering each component on the server in several states: these hold
// the probing to what a template in another language has to write.
describe('the contract of a component', () => {
    it('has the marker, the keys and the item arguments of every part, from its getter', () => {
        const { parts } = contractOf(Tabs);
        expect(parts.trigger).toMatchObject({
            marker: 'data-tabs-trigger',
            keys: ['value'],
            item: ['disabled'],
        });
        expect(parts.trigger.firstState['aria-selected'].value).toBe('true');
        // a bare attribute has no value
        expect(parts.trigger.firstState['data-selected']).not.toHaveProperty('value');
        expect(Object.keys(parts.trigger.firstState).toSorted()).toEqual([
            'aria-selected',
            'data-disabled',
            'data-selected',
            'disabled',
        ]);
        expect(parts.content.firstState.hidden).toBeDefined();
        // a part without a value records no item
        expect(parts.root).not.toHaveProperty('item');
    });

    it('finds the states a machine starts in, by its default props', () => {
        expect(contractOf(Accordion).parts.itemTrigger.firstState['aria-expanded'].value).toBe(
            'true'
        );
        // the current page comes from `defaultPage`, a page is a number
        expect(contractOf(Pagination).parts.item.firstState['aria-current'].value).toBe('page');
    });

    it('names a part after the marker the server writes, with the getters of its variants', () => {
        // an option item is a menu item: `data-menu-item`, checked as a checkbox or a radio
        const menu = contractOf(Menu).parts;
        expect(menu).not.toHaveProperty('optionItem');
        expect(menu.item.keys).toEqual(['value', 'type', 'name']);
        expect(menu.item.firstState['aria-checked'].value).toBe('true');
        // the day, month and year cells are one cell of the table, built in the browser
        const picker = contractOf(DatePicker);
        expect(picker.parts).not.toHaveProperty('dayTableCellTrigger');
        expect(picker.parts.tableCellTrigger.marker).toBe('data-date-picker-table-cell-trigger');
        expect(picker.parts.tableCellTrigger).not.toHaveProperty('item');
        expect(picker.templates).toContain('tableCell');
    });

    it('says when an attribute is on, in the props a template has', () => {
        const when = (Ctor: Parameters<typeof contractOf>[0], part: string, attr: string) =>
            contractOf(Ctor).parts[part].firstState[attr].description;
        expect(when(Tabs, 'content', 'hidden')).toBe('When its value is not the `value`');
        expect(when(Accordion, 'itemTrigger', 'aria-expanded')).toBe(
            'When its value is in `value`'
        );
        expect(when(Accordion, 'itemTrigger', 'disabled')).toBe(
            'When `disabled`, or its item is `disabled`'
        );
        expect(when(Dialog, 'content', 'hidden')).toBe('When not `open`');
        expect(when(Menu, 'item', 'aria-checked')).toBe('When its item is `checked`');
        // a `default*` that is a flag
        expect(when(Editable, 'input', 'hidden')).toBe('When not `edit`');
        // on in every state the server renders
        expect(when(Tabs, 'indicator', 'hidden')).toBe('Always');
    });

    it('lists the props that go into the hydration data, not the callbacks', () => {
        const { props } = contractOf(Select, {
            props: () => ({ collection: 'ListCollection<T>', onValueChange: '(details) => void' }),
        });
        expect(props?.collection).toBe('CollectionWire');
        expect(props).not.toHaveProperty('onValueChange');
        expect(props).not.toHaveProperty('id');
    });
});
