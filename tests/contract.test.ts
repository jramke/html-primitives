import { describe, expect, it } from 'vitest';
import { contractOf, createContract, type ContractState } from '../src/contract';
import { findWhen } from '../src/core/contract-rules';
import { Accordion } from '../src/components/accordion/accordion';
import { Button } from '../src/components/button/button';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Dialog } from '../src/components/dialog/dialog';
import { Editable } from '../src/components/editable/editable';
import { Menu } from '../src/components/menu/menu';
import { NumberInput } from '../src/components/number-input/number-input';
import { Pagination } from '../src/components/pagination/pagination';
import { PasswordInput } from '../src/components/password-input/password-input';
import { Select } from '../src/components/select/select';
import { Slider } from '../src/components/slider/slider';
import { Tabs } from '../src/components/tabs/tabs';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';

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
            'aria-disabled',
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
            'When its item is `disabled`, by itself or by the `disabled` prop'
        );
        expect(when(Dialog, 'content', 'hidden')).toBe('When not `open`');
        expect(when(Menu, 'item', 'aria-checked')).toBe('When its item is `checked`');
        // a `default*` that is a flag
        expect(when(Editable, 'input', 'hidden')).toBe('When not `edit`');
        // on in every state the server renders
        expect(when(Tabs, 'indicator', 'hidden')).toBe('Always');
    });

    it('says the same as conditions a server evaluates', () => {
        const { parts } = contractOf(Accordion);
        expect(parts.itemContent.firstState.hidden.when).toEqual({
            any: [{ valueIn: 'value', not: true }],
        });
        expect(parts.itemTrigger.firstState.disabled.when).toEqual({
            any: [{ item: 'disabled', prop: 'disabled' }],
        });
        // the items of a disabled ToggleGroup are, whatever they say
        expect(contractOf(ToggleGroup).parts.item.firstState.disabled.when).toEqual({
            any: [{ prop: 'disabled' }, { item: 'disabled' }],
        });
        // a closed Collapsible with a collapsed height still shows
        const types = { open: 'boolean', collapsedHeight: 'number | string' };
        const { content } = contractOf(Collapsible, { props: () => types }).parts;
        expect(content.firstState.hidden.when).toEqual({
            all: [
                { prop: 'collapsedHeight', not: true },
                { prop: 'open', not: true },
            ],
        });
    });

    it('has what Zag writes while an attribute is off', () => {
        const { itemTrigger, itemContent } = contractOf(Accordion).parts;
        expect(itemTrigger.firstState['data-state']).toMatchObject({
            value: 'open',
            off: 'closed',
        });
        // an open content says nothing, so its open animation does not run on load
        expect(itemContent.firstState['data-state']).toMatchObject({
            value: 'closed',
            when: { any: [{ valueIn: 'value', not: true }] },
        });
        expect(itemContent.firstState['data-state']).not.toHaveProperty('off');
        // two values, neither of them a word for off
        const { input } = contractOf(PasswordInput).parts;
        expect(input.firstState['data-state']).toMatchObject({ value: 'visible', off: 'hidden' });
    });

    it('has no condition for a state no condition gives', () => {
        // below, at or above the value
        const { marker } = contractOf(Slider, { props: () => ({ value: 'number[]' }) }).parts;
        expect(marker.firstState['data-state'].values).toContain('over-value');
        expect(marker.firstState['data-state']).not.toHaveProperty('when');
        // one trigger without a value, or one of several
        const { trigger } = contractOf(Dialog).parts;
        expect(trigger.firstState['aria-expanded']).not.toHaveProperty('when');
    });

    it('has no condition that a mix of props disproves', () => {
        // `invalid` alone turns it on, and so does a value outside of `min` and `max`
        const types = { defaultValue: 'number', min: 'number', max: 'number', invalid: 'boolean' };
        const { input } = contractOf(NumberInput, { props: () => types }).parts;
        expect(input.firstState['data-invalid']).toBeDefined();
        expect(input.firstState['data-invalid']).not.toHaveProperty('when');
    });

    it('drops a condition that a state found by reading the machine disproves', () => {
        const when = (states?: () => ContractState[]) =>
            contractOf(Button, { states }).parts.root.firstState['data-disabled'].when;
        expect(when()).toEqual({ any: [{ prop: 'disabled' }] });
        expect(when(() => [{ props: { loading: true } }])).toEqual({
            any: [{ prop: 'disabled' }, { prop: 'loading' }],
        });
    });

    it('renders a part with the arguments a state names, and refuses a state that does not render', () => {
        const states = ['idle', 'loading'].map(state => ({
            props: {},
            args: { indicator: [{ value: state }] },
        }));
        const { cases } = createContract([{ module: 'button', Ctor: Button }], '0', () => ({
            states: () => states,
        })).cases;
        const shown = cases
            .flatMap(({ parts }) => parts)
            .filter(({ args }) =>
                states.some(({ args: own }) => own.indicator[0].value === args.value)
            );
        expect(shown.map(({ args, attributes }) => [args.value, attributes.hidden])).toEqual([
            ['idle', undefined],
            ['loading', ''],
        ]);
        const unknown = { props: { collection: 1 } };
        expect(() => contractOf(Select, { states: () => [unknown] })).toThrow('no state for');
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

describe('findWhen()', () => {
    const a = { prop: 'a' };
    const b = { prop: 'b' };
    const rows = (on: (a: boolean, b: boolean) => boolean) =>
        [false, true].flatMap(one =>
            [false, true].map(two => ({ props: { a: one, b: two }, args: {}, on: on(one, two) }))
        );

    it('finds the conditions of which one or all have to hold', () => {
        expect(
            findWhen(
                rows(one => one),
                [a, b]
            )
        ).toEqual({ any: [a] });
        expect(
            findWhen(
                rows((one, two) => one || two),
                [a, b]
            )
        ).toEqual({ any: [a, b] });
        expect(
            findWhen(
                rows((one, two) => one && two),
                [a, b]
            )
        ).toEqual({ all: [a, b] });
        expect(
            findWhen(
                rows(() => true),
                [a, b]
            )
        ).toEqual({ all: [] });
    });

    it('finds none where a row is left that they get wrong', () => {
        expect(
            findWhen(
                rows((one, two) => one !== two),
                [a, b]
            )
        ).toBeUndefined();
    });
});
