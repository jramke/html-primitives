import { afterEach, describe, expect, it, vi } from 'vitest';
import { blueprint } from '../docs/src/blueprint';
import { snapshotParts, warnAboutChangedParts } from '../src/core/first-paint-check';
import { mountAll } from '../src';
import { toKebabCase } from '../src/core/kebab';
import { Accordion } from '../src/components/accordion/accordion';
import { Avatar } from '../src/components/avatar/avatar';
import { Checkbox } from '../src/components/checkbox/checkbox';
import { Clipboard } from '../src/components/clipboard/clipboard';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { Combobox } from '../src/components/combobox/combobox';
import { Dialog } from '../src/components/dialog/dialog';
import { Select } from '../src/components/select/select';
import { Menu } from '../src/components/menu/menu';
import { NavigationMenu } from '../src/components/navigation-menu/navigation-menu';
import { Pagination } from '../src/components/pagination/pagination';
import { NumberInput } from '../src/components/number-input/number-input';
import { PasswordInput } from '../src/components/password-input/password-input';
import { Popover } from '../src/components/popover/popover';
import { Progress } from '../src/components/progress/progress';
import { RadioGroup } from '../src/components/radio-group/radio-group';
import { RatingGroup } from '../src/components/rating-group/rating-group';
import { ScrollArea } from '../src/components/scroll-area/scroll-area';
import { Slider } from '../src/components/slider/slider';
import { Switch } from '../src/components/switch/switch';
import { Tabs } from '../src/components/tabs/tabs';
import { Toc } from '../src/components/toc/toc';
import { Toggle } from '../src/components/toggle/toggle';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';
import { Tooltip } from '../src/components/tooltip/tooltip';
import { attributesOf, normalize, renderOnServer, resetPage, type PartArgs } from './helpers';

const one: [undefined] = [undefined];
const headings = [
    { value: 'intro', depth: 2 },
    { value: 'usage', depth: 3 },
];
const options = [
    { type: 'checkbox', value: 'bold', checked: true },
    { type: 'radio', value: 'left', name: 'align', checked: false },
    { type: 'radio', value: 'right', name: 'align', checked: true },
];
const food = [
    { value: 'a', label: 'Apple', group: 'fruit' },
    { value: 'b', label: 'Banana', group: 'fruit', disabled: true },
    { value: 'c', label: 'Carrot', group: 'veg' },
];
const items = (...values: Array<Record<string, unknown>>) => values;

// Every component, with every part the way a page renders it: what the server writes must be what
// the client renders on hydration, attribute for attribute.
const cases: Array<{ Ctor: any; props: Record<string, unknown>; parts: PartArgs }> = [
    {
        Ctor: Accordion,
        props: { defaultValue: ['one'] },
        parts: {
            root: one,
            ...Object.fromEntries(
                ['item', 'itemHeader', 'itemTrigger', 'itemContent', 'itemIndicator'].map(part => [
                    part,
                    items({ value: 'one' }, { value: 'two', disabled: true }),
                ])
            ),
        },
    },
    {
        Ctor: Tabs,
        props: { defaultValue: 'a' },
        parts: {
            root: one,
            list: one,
            trigger: items({ value: 'a' }, { value: 'b', disabled: true }),
            content: items({ value: 'a' }, { value: 'b' }),
        },
    },
    {
        Ctor: Collapsible,
        props: { defaultOpen: true },
        parts: { root: one, trigger: one, content: one, indicator: one },
    },
    {
        Ctor: Dialog,
        props: {},
        parts: {
            trigger: one,
            backdrop: one,
            positioner: one,
            content: one,
            title: one,
            description: one,
            closeTrigger: one,
        },
    },
    {
        Ctor: Popover,
        props: {},
        parts: {
            trigger: one,
            positioner: one,
            content: one,
            title: one,
            description: one,
            closeTrigger: one,
            arrow: one,
            arrowTip: one,
            indicator: one,
        },
    },
    {
        Ctor: Tooltip,
        props: {},
        parts: { trigger: one, positioner: one, content: one, arrow: one, arrowTip: one },
    },
    { Ctor: Toggle, props: { defaultPressed: true }, parts: { root: one, indicator: one } },
    {
        Ctor: ToggleGroup,
        props: { defaultValue: ['a'] },
        parts: { root: one, item: items({ value: 'a' }, { value: 'b', disabled: true }) },
    },
    {
        Ctor: Switch,
        props: { defaultChecked: true, name: 'on' },
        parts: { root: one, label: one, control: one, thumb: one, hiddenInput: one },
    },
    {
        Ctor: Checkbox,
        props: { defaultChecked: true },
        parts: { root: one, label: one, control: one, indicator: one, hiddenInput: one },
    },
    {
        Ctor: RadioGroup,
        props: { defaultValue: 'a' },
        parts: {
            root: one,
            label: one,
            indicator: one,
            ...Object.fromEntries(
                ['item', 'itemText', 'itemControl', 'itemHiddenInput'].map(part => [
                    part,
                    items({ value: 'a' }, { value: 'b', disabled: true }),
                ])
            ),
        },
    },
    {
        Ctor: Slider,
        props: { defaultValue: [20, 60] },
        parts: {
            root: one,
            label: one,
            valueText: one,
            control: one,
            track: one,
            range: one,
            thumb: items({ index: 0 }, { index: 1 }),
            hiddenInput: items({ index: 0 }, { index: 1 }),
            markerGroup: one,
            marker: items({ value: 0 }, { value: 50 }),
        },
    },
    {
        Ctor: NumberInput,
        props: { defaultValue: '5' },
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            incrementTrigger: one,
            decrementTrigger: one,
            valueText: one,
        },
    },
    {
        Ctor: PasswordInput,
        props: {},
        parts: { root: one, label: one, control: one, input: one, visibilityTrigger: one },
    },
    {
        Ctor: ScrollArea,
        props: {},
        parts: {
            root: one,
            viewport: one,
            content: one,
            scrollbar: items({ orientation: 'vertical' }, { orientation: 'horizontal' }),
            thumb: items({ orientation: 'vertical' }, { orientation: 'horizontal' }),
            corner: one,
        },
    },
    {
        Ctor: Clipboard,
        props: { value: 'text' },
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            trigger: one,
            indicator: items({ copied: true }, { copied: false }),
        },
    },
    {
        Ctor: NavigationMenu,
        props: {},
        parts: {
            root: one,
            list: one,
            item: items({ value: 'a' }),
            trigger: items({ value: 'a' }),
            content: items({ value: 'a' }),
            viewportPositioner: items({ align: 'end' }),
            viewport: items({ align: 'end' }),
        },
    },
    {
        Ctor: Select,
        props: {
            collection: { items: food, groupByKey: 'group' },
            defaultValue: ['a'],
            name: 'food',
        },
        parts: {
            root: one,
            label: one,
            control: one,
            trigger: one,
            indicator: one,
            clearTrigger: one,
            valueText: one,
            positioner: one,
            content: one,
            list: one,
            empty: one,
            hiddenSelect: one,
            itemGroup: items({ id: 'fruit' }, { id: 'veg' }),
            itemGroupLabel: items({ htmlFor: 'fruit' }),
            ...Object.fromEntries(
                ['item', 'itemText', 'itemIndicator'].map(part => [
                    part,
                    food.map(item => ({ item })),
                ])
            ),
        },
    },
    {
        Ctor: Combobox,
        props: { collection: { items: food }, defaultValue: ['a'], name: 'food' },
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            trigger: one,
            clearTrigger: one,
            positioner: one,
            content: one,
            list: one,
            empty: one,
            ...Object.fromEntries(
                ['item', 'itemText', 'itemIndicator'].map(part => [
                    part,
                    food.map(item => ({ item })),
                ])
            ),
        },
    },
    {
        // a dialog popup makes the trigger focusable: Zag writes a bare `data-focusable`
        Ctor: Combobox,
        props: { collection: { items: food }, popupType: 'dialog' },
        parts: { root: one, input: one, trigger: one, content: one },
    },
    {
        Ctor: Menu,
        props: {},
        parts: {
            trigger: one,
            positioner: one,
            content: one,
            separator: one,
            itemGroup: items({ id: 'edit' }),
            itemGroupLabel: items({ htmlFor: 'edit' }),
            item: items({ value: 'copy' }, { value: 'cut', disabled: true }),
            optionItem: options,
            itemText: options,
            itemIndicator: options,
        },
    },
    {
        Ctor: Toc,
        props: { items: headings },
        parts: {
            root: one,
            nav: one,
            title: one,
            list: one,
            item: headings.map(item => ({ item })),
            link: headings.map(item => ({ item })),
            indicator: one,
        },
    },
    {
        Ctor: Pagination,
        props: { count: 100, pageSize: 10, defaultPage: 1 },
        parts: {
            root: one,
            firstTrigger: one,
            previousTrigger: one,
            nextTrigger: one,
            lastTrigger: one,
            item: [1, 2, 10].map(value => ({ type: 'page', value })),
            ellipsis: items({ index: 5 }),
        },
    },
    {
        // links: the server writes the `href`s of `pageUrls` the browser writes
        Ctor: Pagination,
        props: {
            count: 30,
            pageSize: 10,
            type: 'link',
            pageUrls: { 1: '/news', 2: '/news?page=2', 3: '/news?page=3' },
        },
        parts: {
            root: one,
            nextTrigger: one,
            item: [1, 2, 3].map(value => ({ type: 'page', value })),
        },
    },
    { Ctor: Avatar, props: {}, parts: { root: one, image: one, fallback: one } },
    {
        Ctor: Progress,
        props: { defaultValue: 50 },
        parts: { root: one, label: one, track: one, range: one, valueText: one },
    },
    {
        Ctor: RatingGroup,
        props: { defaultValue: 3, count: 5 },
        parts: { root: one, label: one, control: one, item: items({ index: 1 }, { index: 4 }) },
    },
];

describe('the attributes the server writes are the ones the client renders', () => {
    afterEach(resetPage);

    it.each(cases.map(c => [c.Ctor.componentName, c] as const))(
        '%s',
        (_name, { Ctor, props, parts }) => {
            const rendered = renderOnServer(Ctor, props, parts);
            // Down to what the client finds an element and its item by, so every other attribute has to
            // come from the client's own render: an instance that never mounted fails here.
            // the declared keys stay too: the client reads the arguments of a part from them
            const keys = new Set(
                Object.values<string[]>(Ctor.keys)
                    .flat()
                    .map(key => `data-${toKebabCase(key)}`)
            );
            const id =
                rendered[0].ssr[
                    `data-${toKebabCase(Ctor.componentName)}-${toKebabCase(rendered[0].part)}`
                ];
            for (const { el } of rendered) {
                for (const name of el.getAttributeNames()) {
                    if (
                        el.getAttribute(name) !== id &&
                        name !== 'data-value' &&
                        name !== 'data-index' &&
                        !keys.has(name)
                    ) {
                        el.removeAttribute(name);
                    }
                }
            }
            mountAll(Ctor.componentName, data => new Ctor(data.props).init());
            for (const { part, args, el, ssr } of rendered) {
                const actual = attributesOf(el);
                // the client assigns these as properties, the server writes them as attributes
                if (el instanceof HTMLInputElement) {
                    if ('value' in ssr) actual.value = el.value;
                    if (el.checked) actual.checked = '';
                }
                expect(actual, `${part} ${JSON.stringify(args ?? {})}`).toEqual(normalize(ssr));
            }
        }
    );
});

// The docs show a blueprint per component for templates in other languages: what is left of the HTML
// of `ssr()` once it is down to the markers, the keys and the first state. It has to be enough.
describe('the blueprint of the docs mounts without a change debug() reports', () => {
    afterEach(resetPage);

    it.each(cases.map(c => [c.Ctor.componentName, c] as const))(
        '%s',
        (_name, { Ctor, props, parts }) => {
            renderOnServer(Ctor, props, parts);
            const block = document.head.querySelector('script[data-html-primitives]')!;
            const data = JSON.parse(block.textContent!);
            const html = blueprint(document.body.innerHTML, data, () => Ctor.keys);
            document.head.innerHTML = '';
            document.body.innerHTML = html;
            const id = Object.keys(data.components[Ctor.componentName])[0];

            const before = snapshotParts(Ctor.componentName, id);
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            mountAll(Ctor.componentName, entry => new Ctor(entry.props).init());
            warnAboutChangedParts(Ctor.componentName, id, before);
            expect(warn.mock.calls.flat().join('\n')).toBe('');
            warn.mockRestore();
        }
    );
});
