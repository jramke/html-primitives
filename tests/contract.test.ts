import { describe, expect, it } from 'vitest';
import { createAnatomy } from '@zag-js/anatomy';
import { createMachine, type Service } from '@zag-js/core';
import { contractOf, createContract, type ContractState } from '../src/contract';
import { defineComponent } from '../src/index';
import { describeWhen, findWhen, isOnIn, type Condition } from '../src/core/contract-rules';
import { Accordion } from '../src/components/accordion/accordion';
import { Button } from '../src/components/button/button';
import { Checkbox } from '../src/components/checkbox/checkbox';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Dialog } from '../src/components/dialog/dialog';
import { Editable } from '../src/components/editable/editable';
import { Menu } from '../src/components/menu/menu';
import { NumberInput } from '../src/components/number-input/number-input';
import { Pagination } from '../src/components/pagination/pagination';
import { PasswordInput } from '../src/components/password-input/password-input';
import { Progress } from '../src/components/progress/progress';
import { RatingGroup } from '../src/components/rating-group/rating-group';
import { Select } from '../src/components/select/select';
import { Slider } from '../src/components/slider/slider';
import { Tabs } from '../src/components/tabs/tabs';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';

// The contract is found by rendering each component on the server in several states: these hold
// the probing to what a template in another language has to write.
// Each contract renders hundreds of states, which takes a CI runner several seconds.
describe('the contract of a component', { timeout: 30_000 }, () => {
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
        expect(when(Editable, 'input', 'hidden')).toBe('When not `autoResize`, and not `edit`');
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
                { prop: 'collapsedWidth', not: true },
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
    });

    it('groups conditions where no flat list gives the state', () => {
        // the only trigger has no value, and one of several is expanded when it is the current one
        const types = { open: 'boolean', triggerValue: 'string | null' };
        const { trigger } = contractOf(Dialog, { props: () => types }).parts;
        expect(trigger.firstState['aria-expanded'].when).toEqual({
            any: [
                { all: [{ prop: 'open' }, { valueIn: 'triggerValue' }] },
                { all: [{ prop: 'open' }, { item: 'value', not: true }] },
            ],
        });
    });

    it('has the conditions of each value of an attribute with several', () => {
        const { root } = contractOf(Checkbox, { props: () => ({ checked: 'CheckedState' }) }).parts;
        expect(root.firstState['data-state']).toMatchObject({
            off: 'unchecked',
            oneOf: [
                {
                    value: 'checked',
                    when: {
                        all: [
                            { prop: 'checked' },
                            { prop: 'checked', is: 'indeterminate', not: true },
                        ],
                    },
                },
                {
                    value: 'indeterminate',
                    when: { any: [{ prop: 'checked', is: 'indeterminate' }] },
                },
            ],
        });
        expect(root.firstState['data-state']).not.toHaveProperty('values');
    });

    it('has no condition that a mix of props disproves', () => {
        // a half star needs the value rounded up, which no condition says
        const types = { value: 'number', allowHalf: 'boolean' };
        const states = [1.5, 2.5].map(value => ({
            props: { value, allowHalf: true },
            args: { item: [1, 2, 3, 4].map(index => ({ index })) },
        }));
        const { item } = contractOf(RatingGroup, {
            props: () => types,
            states: () => states,
        }).parts;
        expect(item.firstState['data-highlighted']).toBeDefined();
        expect(item.firstState['data-highlighted']).not.toHaveProperty('when');
    });

    it('compares numbers, and takes what the machine takes for a prop nobody passes', () => {
        const types = { value: 'number | null', defaultValue: 'number | null' };
        const states = [40, 50, 60].map(value => ({ props: { value, max: 50 } }));
        const { parts, defaults } = contractOf(Progress, {
            props: () => types,
            states: () => [{ props: { value: null } }, { props: { value: 100 } }, ...states],
        });
        const { oneOf } = parts.root.firstState['data-state'];
        expect(defaults).toEqual({ max: 100, defaultValue: 0 });
        expect(oneOf).toContainEqual({
            value: 'complete',
            when: { any: [{ prop: 'value', atLeast: 'max' }] },
        });
        // without a type `page` is a number the machine takes, and it starts on the first
        const { previousTrigger } = contractOf(Pagination).parts;
        expect(previousTrigger.firstState['data-disabled'].when).toEqual({
            any: [{ prop: 'page', is: 1 }],
        });
    });

    it('mixes a prop that does nothing alone with the ones that give it a meaning', () => {
        // `min` needs a value, and `invalid: false` wins over a value below it: three props at once
        const types = {
            value: 'number | null',
            defaultValue: 'number | null',
            min: 'number',
            max: 'number',
            invalid: 'boolean',
        };
        const { root } = contractOf(NumberInput, { props: () => types }).parts;
        const { when } = root.firstState['data-invalid'];
        const isInvalid = (props: object) =>
            !!when && isOnIn(when, { props: { ...props }, args: {} });
        expect(isInvalid({ defaultValue: 1, min: 2 })).toBe(true);
        expect(isInvalid({ defaultValue: 2, min: 2 })).toBe(false);
        expect(isInvalid({ defaultValue: 1, min: 2, invalid: false })).toBe(false);
    });

    it('names the props without a value only where the machine reads them', () => {
        const { untried } = createContract(
            [{ module: 'number-input', Ctor: NumberInput }],
            '0',
            () => ({
                props: () => ({ inputMode: 'InputMode', spinOnPress: 'Spin' }),
            })
        );
        expect(untried.numberInput).toContain('inputMode');
        expect(untried.numberInput).not.toContain('spinOnPress');
    });

    it('tries values for the props of a component without types', () => {
        const parts = createAnatomy('vote', ['option']).build();
        class Vote extends defineComponent('vote', {
            machine: createMachine<any>({ initialState: () => 'open', states: { open: {} } }),
            connect: ({ prop, scope }: any, normalize: any) => ({
                getOptionProps: ({ value }: { value: string }) =>
                    normalize.button({
                        ...parts.option.attrs(scope.id),
                        'data-value': value,
                        // strict, so the list `['a']` is not the choice `a`
                        'aria-pressed': prop('choice') === value,
                        disabled: !!prop('locked'),
                    }),
            }),
        } as any) {}
        const { option } = contractOf(Vote as any).parts;
        expect(option.firstState['aria-pressed'].when).toEqual({ any: [{ valueIn: 'choice' }] });
        expect(option.firstState.disabled.when).toEqual({ any: [{ prop: 'locked' }] });
    });

    it('finds the props of a component that does not list them', () => {
        class Vote extends defineComponent('vote', {
            machine: createMachine<{
                props: { id: string; defaultVoted?: boolean; secret?: boolean };
                state: 'open' | 'voted';
            }>({
                initialState: ({ prop }) => (prop('defaultVoted') ? 'voted' : 'open'),
                states: { open: {}, voted: {} },
            }),
            connect: ({ state, prop }) => ({
                getResultProps: () => ({ hidden: !state.matches('voted') }),
                // `secret` is read only once `defaultVoted` is set
                getNoteProps: () => ({ hidden: state.matches('voted') && !!prop('secret') }),
            }),
        }) {}
        const { result, note } = contractOf(Vote).parts;
        expect(result.firstState.hidden.when).toEqual({ any: [{ prop: 'voted', not: true }] });
        expect(note.firstState.hidden.when).toEqual({
            all: [{ prop: 'voted' }, { prop: 'secret' }],
        });

        // `c` is read only once two others are set
        const machine = createMachine<any>({ initialState: () => 'open', states: { open: {} } });
        const connect = ({ prop }: any) => ({
            getNoteProps: () => ({ hidden: !!prop('a') && !!prop('b') && !!prop('c') }),
        });
        class Deep extends defineComponent('deep', { machine, connect }) {}
        expect(contractOf(Deep).parts.note.firstState.hidden.when).toEqual({
            all: expect.arrayContaining([{ prop: 'a' }, { prop: 'b' }, { prop: 'c' }]),
        });
    });

    it('tries the names a component compares its props with, and the values you give it', () => {
        const machine = createMachine<{
            props: { id: string; size?: 'small' | 'large' | 'huge'; tone?: 'light' | 'dark' };
            state: 'open';
        }>({ initialState: () => 'open', states: { open: {} } });
        class Card extends defineComponent('card', {
            machine,
            connect: ({ prop }) => {
                const isDark = prop('tone') === 'dark';
                return {
                    getLargeProps: () => ({ hidden: prop('size') !== 'large' }),
                    getBigProps: () => ({ hidden: ['large', 'huge'].includes(prop('size')!) }),
                    getBothProps: () => ({ hidden: prop('size') === 'huge' && isDark }),
                };
            },
        }) {}
        const { large, big, both } = contractOf(Card).parts;
        expect(large.firstState.hidden.when).toEqual({
            any: [{ prop: 'size', is: 'large', not: true }],
        });
        expect(big.firstState.hidden.when).toEqual({
            any: [
                { prop: 'size', is: 'large' },
                { prop: 'size', is: 'huge' },
            ],
        });
        expect(both.firstState.hidden.when).toEqual({
            all: expect.arrayContaining([
                { prop: 'size', is: 'huge' },
                { prop: 'tone', is: 'dark' },
            ]),
        });

        const isShown = { small: false, large: true, huge: false };
        const module = {
            machine,
            connect: ({ prop }: Service<any>) => ({
                getRootProps: () => ({ hidden: isShown[prop('size') as 'small'] }),
            }),
        };
        const whenOf = (Ctor: any) => contractOf(Ctor).parts.root.firstState.hidden?.when;
        class Table extends defineComponent('table', module) {}
        expect(whenOf(Table)).toBeUndefined();
        class Given extends defineComponent('given', module, {
            contractPropValues: { size: ['small', 'large'] },
        }) {}
        expect(whenOf(Given)).toEqual({ any: [{ prop: 'size', is: 'large' }] });
        // @ts-expect-error not a value of the prop
        defineComponent('given', module, { contractPropValues: { size: ['tiny'] } });
    });

    it('drops a condition that a state found by reading the machine disproves', () => {
        class Vote extends defineComponent('vote', {
            machine: createMachine<any>({ initialState: () => 'open', states: { open: {} } }),
            connect: ({ prop }) => ({
                // nothing compares `phase` with `over`
                getOptionProps: () => ({
                    disabled: prop('disabled') || !!{ over: true }[prop('phase') as string],
                }),
            }),
        }) {}
        const when = (states?: () => ContractState[]) =>
            contractOf(Vote, { states }).parts.option.firstState.disabled.when;
        expect(when()).toEqual({ any: [{ prop: 'disabled' }] });
        expect(when(() => [{ props: { phase: 'over' } }])).toEqual({
            any: [{ prop: 'disabled' }, { prop: 'phase', is: 'over' }],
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
        // the states come last
        const shown = cases
            .slice(-states.length)
            .flatMap(({ parts }) => parts.filter(({ part }) => part === 'indicator'));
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

describe('a comparison', () => {
    const holds = (condition: Condition, props: object, args = {}) =>
        isOnIn({ any: [condition] }, { props: { ...props }, args });

    it('compares a prop, an argument or a length with a prop or a number', () => {
        expect(holds({ prop: 'value', atLeast: 'max' }, { defaultValue: 5, max: 5 })).toBe(true);
        expect(holds({ prop: 'value', above: 'max' }, { value: 5, max: 5 })).toBe(false);
        expect(holds({ item: 'value', below: 'value' }, { value: 5 }, { value: '4' })).toBe(true);
        expect(holds({ length: 'value', atMost: 2 }, { value: ['a', 'b'] })).toBe(true);
        expect(holds({ length: 'value', above: 'max' }, { value: 'abc', max: 2 })).toBe(true);
    });

    it('does not hold without a number on both sides', () => {
        expect(holds({ prop: 'value', below: 'max' }, { value: 1 })).toBe(false);
        // passed as nothing, whatever the default is
        expect(holds({ prop: 'value', below: 9 }, { value: null, defaultValue: 1 })).toBe(false);
        expect(holds({ prop: 'value', atMost: 0 }, { value: '' })).toBe(false);
    });

    it('is a sentence', () => {
        const when = {
            any: [
                { prop: 'value', atLeast: 'max' },
                { length: 'tags', above: 3 },
            ],
        };
        expect(describeWhen(when, () => false)).toBe(
            'When `value` is at least `max`, or the length of `tags` is above `3`'
        );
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
