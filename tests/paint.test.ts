import { afterEach, describe, expect, it } from 'vitest';
import { Accordion } from '../src/components/accordion/accordion';
import { Avatar } from '../src/components/avatar/avatar';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { Progress } from '../src/components/progress/progress';
import { RatingGroup } from '../src/components/rating-group/rating-group';
import { ScrollArea } from '../src/components/scroll-area/scroll-area';
import { Checkbox } from '../src/components/checkbox/checkbox';
import { CheckboxGroup } from '../src/components/checkbox-group/checkbox-group';
import { Field } from '../src/components/field/field';
import { Fieldset } from '../src/components/fieldset/fieldset';
import { Form } from '../src/components/form/form';
import { Button } from '../src/components/button/button';
import { Input } from '../src/components/input/input';
import { Textarea } from '../src/components/textarea/textarea';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { Combobox } from '../src/components/combobox/combobox';
import { toKebabCase } from '../src/core/kebab';
import { Dialog } from '../src/components/dialog/dialog';
import { Menu } from '../src/components/menu/menu';
import { Drawer } from '../src/components/drawer/drawer';
import { Editable } from '../src/components/editable/editable';
import { HoverCard } from '../src/components/hover-card/hover-card';
import { Meter } from '../src/components/meter/meter';
import { PinInput } from '../src/components/pin-input/pin-input';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Marquee } from '../src/components/marquee/marquee';
import { Clipboard } from '../src/components/clipboard/clipboard';
import { NavigationMenu } from '../src/components/navigation-menu/navigation-menu';
import { NumberInput } from '../src/components/number-input/number-input';
import { PasswordInput } from '../src/components/password-input/password-input';
import { Pagination } from '../src/components/pagination/pagination';
import { paintPage, paints } from '../src/paint';
import type { PaintChecks } from '../src/paint/runtime';
import { Popover } from '../src/components/popover/popover';
import { RadioGroup } from '../src/components/radio-group/radio-group';
import { Select } from '../src/components/select/select';
import { Slider } from '../src/components/slider/slider';
import { Switch } from '../src/components/switch/switch';
import { Tabs } from '../src/components/tabs/tabs';
import { Toggle } from '../src/components/toggle/toggle';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';
import { Tooltip } from '../src/components/tooltip/tooltip';
import { renderOnServer, resetPage, type PartArgs } from './helpers';

afterEach(resetPage);

const one: [undefined] = [undefined];
const values = (...list: Array<Record<string, unknown>>) => list;

const food = [
    { value: 'a', label: 'Apple' },
    { value: 'b', label: 'Banana', disabled: true },
    { value: 'c', label: 'Carrot' },
];
const foodParts = (extra: Record<string, unknown> = {}) => ({
    trigger: one,
    content: one,
    list: one,
    empty: one,
    indicator: one,
    hiddenSelect: one,
    ...Object.fromEntries(
        ['item', 'itemText', 'itemIndicator'].map(part => [part, food.map(item => ({ item }))])
    ),
    ...extra,
});

const accordionItems = values(
    { value: 'a' },
    { value: 'b', disabled: true },
    { value: 'c', disabled: true }
);

const fieldParts = {
    root: one,
    label: one,
    control: one,
    helperText: one,
    errorText: one,
    indicator: values({ type: 'required' }, { type: 'invalid' }),
};

// Every paint function, in the states a page starts in.
const cases: Array<{ Ctor: any; props: Record<string, unknown>; parts: PartArgs }> = [
    { Ctor: Field, props: {}, parts: fieldParts },
    ...[Input, Textarea].flatMap(Ctor => {
        const control = Ctor === Input ? 'input' : 'textarea';
        const parts = { root: one, label: one, [control]: one, wordCount: one };
        const translations = { wordCount: '%count% of %max%', wordCountOver: '%over% too many' };
        return [
            { Ctor, props: {}, parts },
            { Ctor, props: { maxLength: 4, defaultValue: 'abcd', translations }, parts },
            {
                Ctor,
                props: {
                    maxLength: 2,
                    maxLengthBehavior: 'invalid',
                    defaultValue: 'abc',
                    translations,
                    required: true,
                },
                parts,
            },
            { Ctor, props: { disabled: true, readOnly: true, invalid: true }, parts },
        ];
    }),
    ...[{}, { loading: true }, { disabled: true, focusableWhenDisabled: true }].map(props => ({
        Ctor: Button,
        props,
        parts: {
            root: one,
            indicator: values({ value: 'idle' }, { value: 'loading' }, { value: 'disabled' }),
        },
    })),
    { Ctor: Field, props: { required: true, invalid: true, readOnly: true }, parts: fieldParts },
    { Ctor: Field, props: { disabled: true, invalid: true }, parts: fieldParts },
    {
        Ctor: Fieldset,
        props: { invalid: true, disabled: true },
        parts: { root: one, legend: one, helperText: one, errorText: one },
    },
    {
        Ctor: CheckboxGroup,
        props: { invalid: true, readOnly: true },
        parts: { root: one, label: one },
    },
    {
        Ctor: Form,
        props: {},
        parts: {
            root: one,
            content: one,
            errorText: one,
            successText: one,
            indicator: values({ value: 'ready' }, { value: 'submitting' }),
        },
    },
    {
        Ctor: Accordion,
        props: { defaultValue: ['a', 'c'] },
        parts: Object.fromEntries(
            ['root', 'item', 'itemHeader', 'itemTrigger', 'itemContent', 'itemIndicator'].map(
                part => [part, part === 'root' ? one : accordionItems]
            )
        ),
    },
    {
        Ctor: Accordion,
        props: { value: ['b'], disabled: true },
        parts: {
            item: values({ value: 'a' }, { value: 'b' }),
            itemTrigger: values({ value: 'a' }, { value: 'b' }),
            itemContent: values({ value: 'a' }, { value: 'b' }),
        },
    },
    ...[
        {},
        { defaultOpen: true },
        { collapsedHeight: '80px' },
        { collapsedHeight: 80, defaultOpen: true },
    ].map(props => ({
        Ctor: Collapsible,
        props,
        parts: { root: one, trigger: one, content: one, indicator: one },
    })),
    {
        Ctor: Tabs,
        props: { defaultValue: 'b' },
        parts: {
            root: one,
            list: one,
            trigger: values({ value: 'a' }, { value: 'b' }),
            content: values({ value: 'a' }, { value: 'b' }),
            indicator: one,
        },
    },
    {
        Ctor: Tabs,
        props: { defaultValue: 'a', orientation: 'vertical' },
        parts: { trigger: values({ value: 'a' }), indicator: one },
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
            closeTrigger: one,
            arrow: one,
            indicator: one,
        },
    },
    {
        Ctor: Tooltip,
        props: {},
        parts: { trigger: one, positioner: one, content: one, arrow: one },
    },
    {
        Ctor: Menu,
        props: {},
        parts: {
            trigger: one,
            positioner: one,
            content: one,
            item: values({ value: 'copy' }),
            indicator: one,
            separator: one,
        },
    },
    ...[false, true].map(defaultChecked => ({
        Ctor: Switch,
        props: { defaultChecked },
        parts: { root: one, control: one, thumb: one, label: one, hiddenInput: one },
    })),
    ...[false, true, 'indeterminate'].map(defaultChecked => ({
        Ctor: Checkbox,
        props: { defaultChecked },
        parts: { root: one, control: one, indicator: one, label: one, hiddenInput: one },
    })),
    // the state props of a form control, which change how it looks
    ...[
        {
            Ctor: Switch,
            props: {
                defaultChecked: true,
                disabled: true,
                invalid: true,
                readOnly: true,
                required: true,
            },
        },
        {
            Ctor: Checkbox,
            props: {
                defaultChecked: true,
                disabled: true,
                invalid: true,
                readOnly: true,
                required: true,
            },
        },
    ].map(({ Ctor, props }) => ({
        Ctor,
        props,
        parts: {
            root: one,
            control: one,
            label: one,
            hiddenInput: one,
            ...(Ctor === Checkbox ? { indicator: one } : { thumb: one }),
        },
    })),
    {
        Ctor: RadioGroup,
        props: { defaultValue: 'a', disabled: true, invalid: true, readOnly: true, required: true },
        parts: {
            root: one,
            label: one,
            ...Object.fromEntries(
                ['item', 'itemControl', 'itemText', 'itemHiddenInput'].map(part => [
                    part,
                    values({ value: 'a' }, { value: 'b' }),
                ])
            ),
        },
    },
    ...[
        { defaultValue: [40], disabled: true, invalid: true, readOnly: true },
        { defaultValue: [20, 60], dir: 'rtl' },
        { defaultValue: [30], origin: 'center' },
        { defaultValue: [30], origin: 'end' },
    ].map(props => ({
        Ctor: Slider,
        props,
        parts: {
            root: one,
            label: one,
            control: one,
            track: one,
            range: one,
            thumb: props.defaultValue.map((_, index) => ({ index })),
            valueText: one,
        },
    })),
    ...[false, true].map(defaultPressed => ({
        Ctor: Toggle,
        props: { defaultPressed },
        parts: { root: one, indicator: one },
    })),
    {
        Ctor: ToggleGroup,
        props: { defaultValue: ['b'] },
        parts: { root: one, item: values({ value: 'a' }, { value: 'b' }) },
    },
    {
        Ctor: RadioGroup,
        props: { defaultValue: 'b' },
        parts: {
            root: one,
            label: one,
            indicator: one,
            ...Object.fromEntries(
                ['item', 'itemControl', 'itemText', 'itemHiddenInput'].map(part => [
                    part,
                    values({ value: 'a' }, { value: 'b' }),
                ])
            ),
        },
    },
    ...[{ defaultValue: ['c', 'a'] }, {}].map(props => ({
        Ctor: Select,
        props: { collection: { items: food }, ...props },
        parts: foodParts({ valueText: one }),
    })),
    {
        // an item the collection does not hold: hidden
        Ctor: Select,
        props: { collection: { items: food.slice(0, 1) } },
        parts: { item: [{ item: food[0] }, { item: food[2] }] },
    },
    {
        Ctor: Select,
        props: { collection: { items: [] } },
        parts: { content: one, list: one, empty: one },
    },
    ...[{ defaultValue: ['a'] }, { defaultValue: ['a', 'c'], multiple: true }].map(props => ({
        Ctor: Combobox,
        props: { collection: { items: food }, ...props },
        parts: { ...foodParts({ input: one }), indicator: [], hiddenSelect: [] },
    })),
    {
        Ctor: Combobox,
        props: { collection: { items: [] } },
        parts: { content: one, list: one, empty: one },
    },
    ...[
        { defaultValue: [20, 60] },
        { defaultValue: [30], min: 10, max: 60 },
        { defaultValue: [20, 60], orientation: 'vertical' },
    ].map(props => ({
        Ctor: Slider,
        props,
        parts: {
            root: one,
            control: one,
            track: one,
            range: one,
            thumb: props.defaultValue.map((_, index) => ({ index })),
            valueText: one,
            hiddenInput: props.defaultValue.map((_, index) => ({ index })),
        },
    })),
    ...[
        { defaultValue: 40 },
        { defaultValue: 100 },
        { defaultValue: null },
        { defaultValue: 0.3, max: 1, locale: 'de-DE' },
        { value: 30, orientation: 'vertical', formatOptions: { style: 'decimal' } },
    ].map(props => ({
        Ctor: Progress,
        props,
        parts: { root: one, label: one, track: one, range: one, valueText: one },
    })),
    {
        Ctor: Avatar,
        props: {},
        parts: { root: one, image: one, fallback: one },
    },
    {
        Ctor: ScrollArea,
        props: {},
        parts: {
            root: one,
            viewport: one,
            content: one,
            scrollbar: values({ orientation: 'vertical' }, { orientation: 'horizontal' }),
            thumb: values({ orientation: 'vertical' }, { orientation: 'horizontal' }),
            corner: one,
        },
    },
    {
        Ctor: FileUpload,
        props: {},
        parts: { root: one, dropzone: one, trigger: one, hiddenInput: one },
    },
    ...[
        { count: 240, defaultPage: 7 },
        { count: 30, defaultPage: 3 },
        { count: 30, type: 'link', pageUrls: { 1: '/p/1', 2: '/p/2', 3: '/p/3' } },
    ].map(props => ({
        Ctor: Pagination,
        props,
        parts: {
            root: one,
            previousTrigger: one,
            firstTrigger: one,
            item: [1, 2, 3, 7].map(value => ({ type: 'page', value })),
            nextTrigger: one,
            lastTrigger: one,
        },
    })),
    {
        Ctor: Dialog,
        props: { defaultOpen: true },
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
        Ctor: NavigationMenu,
        props: {},
        parts: {
            root: one,
            list: one,
            item: values({ value: 'a' }, { value: 'b' }),
            trigger: values({ value: 'a' }, { value: 'b' }),
            content: values({ value: 'a' }, { value: 'b' }),
            viewportPositioner: one,
            viewport: one,
            indicator: one,
        },
    },
    ...[
        {
            defaultValue: '1250',
            locale: 'de-DE',
            formatOptions: { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 },
        },
        { defaultValue: '10', min: 0, max: 10 },
        { defaultValue: '0', min: 0, max: 10, disabled: true, invalid: true },
    ].map(props => ({
        Ctor: NumberInput,
        props,
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            incrementTrigger: one,
            decrementTrigger: one,
            valueText: one,
        },
    })),
    {
        Ctor: Clipboard,
        props: { value: 'https://example.com' },
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            trigger: one,
            indicator: values({ copied: false }, { copied: true }),
        },
    },
    ...[{}, { defaultVisible: true }].map(props => ({
        Ctor: PasswordInput,
        props,
        parts: {
            root: one,
            label: one,
            control: one,
            input: one,
            visibilityTrigger: one,
            indicator: one,
        },
    })),
    ...[{ defaultValue: ['2026-12-24'] }, { inline: true }].map(props => ({
        Ctor: DatePicker,
        props,
        parts: {
            root: one,
            label: [{ index: 0 }],
            control: one,
            input: [{ index: 0 }],
            trigger: one,
            positioner: one,
            content: one,
            view: [{ view: 'day' }],
            viewControl: [{ view: 'day' }],
            previousTrigger: [{ view: 'day' }],
            nextTrigger: [{ view: 'day' }],
            viewTrigger: [{ view: 'day' }],
            rangeText: one,
        },
    })),
    ...[{}, { side: 'top', speed: 20, spacing: '2rem', defaultPaused: true }].map(props => ({
        Ctor: Marquee,
        props,
        parts: { root: one, viewport: one, content: [{ index: 0 }, { index: 1 }], item: one },
    })),
    {
        Ctor: Drawer,
        props: {},
        parts: {
            trigger: one,
            backdrop: one,
            positioner: one,
            content: one,
            title: one,
            description: one,
            grabber: one,
            grabberIndicator: one,
            closeTrigger: one,
        },
    },
    {
        Ctor: HoverCard,
        props: {},
        parts: { trigger: one, positioner: one, content: one, arrow: one, arrowTip: one },
    },
    ...[{ defaultValue: 'Name' }, { defaultValue: '', placeholder: 'Untitled' }].map(props => ({
        Ctor: Editable,
        props,
        parts: {
            root: one,
            label: one,
            area: one,
            input: one,
            preview: one,
            control: one,
            editTrigger: one,
            submitTrigger: one,
            cancelTrigger: one,
        },
    })),
    ...[
        { defaultValue: 72, locale: 'en-US' },
        { defaultValue: 0.3, max: 1, locale: 'de-DE', formatOptions: { style: 'percent' } },
    ].map(props => ({
        Ctor: Meter,
        props,
        parts: { root: one, label: one, track: one, indicator: one, valueText: one },
    })),
    {
        Ctor: PinInput,
        props: { count: 3, defaultValue: ['1', '2', ''] },
        parts: {
            root: one,
            label: one,
            control: one,
            input: [{ index: 0 }, { index: 1 }, { index: 2 }],
            hiddenInput: one,
        },
    },
    ...[{ defaultValue: 3.5, allowHalf: true }, { defaultValue: 2 }, {}].map(props => ({
        Ctor: RatingGroup,
        props,
        parts: {
            root: one,
            control: one,
            item: [1, 2, 3, 4, 5].map(index => ({ index })),
            hiddenInput: one,
        },
    })),
];

// What a paint function does not write: attributes that wire parts together or describe them for
// assistive technology, which the component writes once it mounts and which do not change how a
// part looks. Everything else Zag writes is held against the paint function, so an attribute a new
// Zag version adds fails here until a paint function writes it or it is listed.
const IGNORED = new Set([
    'id',
    'for',
    'type',
    'role',
    'dir',
    'style',
    'tabindex',
    'data-value',
    'data-index',
    'aria-controls',
    'aria-labelledby',
    'aria-describedby',
    'aria-label',
    'aria-roledescription',
    'aria-haspopup',
    'aria-orientation',
    'aria-live',
    'aria-atomic',
    'aria-hidden',
    'aria-posinset',
    'aria-setsize',
    'aria-valuemin',
    'aria-valuemax',
    'aria-multiselectable',
    'aria-autocomplete',
    'autocomplete',
    'autocorrect',
    'autocapitalize',
    'spellcheck',
    'inputmode',
    'name',
    'value',
    'data-orientation',
    'data-placement',
    'data-side',
    'data-align',
    'aria-modal',
    'data-controls',
    'data-collapsible',
    'data-collapsible-content',
    // focus: nothing has it before the page mounts
    'data-focus',
    // what a field accepts, which does not change how it looks, and a placeholder the template writes
    'pattern',
    'placeholder',
    'enterkeyhint',
    'minlength',
    'maxlength',
    'data-trigger-proxy-id',
    // measured: the browser step writes it, held against the component in its own test
    'data-indicator-pending',
]);

// what a paint function writes, from the `checks` next to it
const checksOf = async (name: string): Promise<PaintChecks> => {
    const file = `../src/components/${toKebabCase(name)}/${toKebabCase(name)}.paint.ts`;
    return (await import(/* @vite-ignore */ new URL(file, import.meta.url).href)).checks;
};

// what a form sends, so a form sent before the page mounts sends what it would after
const FORM = new Set(['input', 'select', 'textarea']);
const SUBMITTED = new Set(['name', 'value', 'type']);

// a boolean attribute is `disabled="disabled"` from the server getters, `disabled=""` when painted
const read = (el: Element, name: string) => {
    const value = el.getAttribute(name);
    return value === name ? '' : value;
};

describe('a paint function writes what Zag writes', () => {
    it.each(cases.map(c => [`${c.Ctor.componentName} ${JSON.stringify(c.props)}`, c] as const))(
        '%s',
        async (_name, { Ctor, props: caseProps, parts }) => {
            const paint = paints[Ctor.componentName];
            const check = await checksOf(Ctor.componentName);
            // a name and a form, which a component without inputs ignores
            const props = { name: 'n', form: 'f', ...caseProps };
            const rendered = renderOnServer(Ctor, props, parts);
            const prefix = `data-${toKebabCase(Ctor.componentName)}-`;
            // every attribute Zag writes, unless it only wires parts together (see IGNORED)
            const written = (el: HTMLElement) =>
                el
                    .getAttributeNames()
                    .filter(
                        name =>
                            (!IGNORED.has(name) ||
                                (FORM.has(el.localName) && SUBMITTED.has(name))) &&
                            !name.startsWith(prefix)
                    );
            const names = new Map(rendered.map(({ el }) => [el, written(el)]));
            const snapshot = (el: HTMLElement, part: string) => ({
                ...Object.fromEntries(
                    [...new Set([...check.attributes, ...(names.get(el) ?? [])])].map(name => [
                        name,
                        read(el, name),
                    ])
                ),
                ...Object.fromEntries(
                    (check.styles?.[part] ?? []).map(name => [
                        name,
                        el.style.getPropertyValue(name),
                    ])
                ),
                ...(check.texts?.includes(part) ? { text: el.textContent } : {}),
            });
            const expected = rendered.map(({ el, part }) => snapshot(el, part));

            // down to what a server without state writes: markers and keys
            const id =
                rendered[0].ssr[
                    `data-${toKebabCase(Ctor.componentName)}-${toKebabCase(rendered[0].part)}`
                ];
            const keys = new Set(
                Object.values<string[]>(Ctor.keys)
                    .flat()
                    .map(key => `data-${toKebabCase(key)}`)
            );
            for (const { el } of rendered) {
                for (const name of el.getAttributeNames()) {
                    if (
                        el.getAttribute(name) !== id &&
                        !['data-value', 'data-index'].includes(name) &&
                        !keys.has(name)
                    ) {
                        el.removeAttribute(name);
                    }
                }
                // a property the server getter set on an input, and the text it wrote
                if (el instanceof HTMLInputElement) el.checked = false;
                if (check.texts?.length) el.textContent = '';
            }

            // and its hydration data has no `ssr` flag: no server getter rendered it
            const block = document.querySelector('script[data-croquis]')!;
            block.textContent = block.textContent!.replaceAll('"ssr":true', '"ssr":false');

            paintPage({ [Ctor.componentName]: paint });
            // what differs, part by part: what Zag wrote → what the paint function wrote
            const differences = rendered.flatMap(({ el, part, args }, index) => {
                const painted: Record<string, unknown> = snapshot(el, part);
                const zag: Record<string, unknown> = expected[index];
                return Object.keys({ ...zag, ...painted })
                    .filter(key => painted[key] !== zag[key])
                    .map(
                        key =>
                            `${part} ${JSON.stringify(args ?? {})} ${key}: ${JSON.stringify(zag[key])} → ${JSON.stringify(painted[key])}`
                    );
            });
            if (differences.length)
                console.log(differences.map(d => `DIFF ${Ctor.componentName} ${d}`).join('\n'));
            expect(differences).toEqual([]);
        }
    );
});

it('a paint function leaves an open overlay to the component', () => {
    const rendered = renderOnServer(Dialog, { defaultOpen: true }, { content: one });
    rendered[0].el.removeAttribute('data-state');
    paintPage(paints);
    expect(rendered[0].el.hasAttribute('hidden')).toBe(false);
    expect(rendered[0].el.hasAttribute('data-state')).toBe(false);
});

it("leaves an instance the server getters rendered: its attributes are Zag's already", () => {
    const block = (ssr: boolean) =>
        '<script type="application/json" data-croquis>' +
        JSON.stringify({
            components: { tabs: { t: { props: { id: 't', defaultValue: 'a' }, ssr } } },
        }) +
        '</script>';
    const markup = '<div data-tabs-content="t" data-value="b">B</div>';

    // a positive control: without the flag, the content of the other tab is hidden
    document.body.innerHTML = block(false) + markup;
    paintPage(paints);
    expect(document.querySelector<HTMLElement>('[data-tabs-content]')!.hidden).toBe(true);

    document.body.innerHTML = block(true) + markup;
    paintPage(paints);
    expect(document.querySelector<HTMLElement>('[data-tabs-content]')!.hidden).toBe(false);
});

describe('what only the browser knows', () => {
    // jsdom has no layout: each element gets a box from its data-box attribute
    const box = (
        name: 'offsetLeft' | 'offsetTop' | 'offsetWidth' | 'offsetHeight',
        index: number
    ) =>
        Object.defineProperty(HTMLElement.prototype, name, {
            configurable: true,
            get(this: HTMLElement) {
                return Number(this.dataset.box?.split(' ')[index] ?? 0);
            },
        });
    afterEach(() => {
        for (const name of [
            'offsetLeft',
            'offsetTop',
            'offsetWidth',
            'offsetHeight',
            'offsetParent',
        ]) {
            delete (HTMLElement.prototype as any)[name];
        }
    });

    it('places the tab indicator where the component puts it, for an instance with state too', async () => {
        box('offsetLeft', 0);
        box('offsetTop', 1);
        box('offsetWidth', 2);
        box('offsetHeight', 3);
        Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
            configurable: true,
            get(this: HTMLElement) {
                return this.hasAttribute('data-tabs-list')
                    ? null
                    : this.closest('[data-tabs-list]');
            },
        });
        const rendered = renderOnServer(
            Tabs,
            { id: 't', defaultValue: 'b' },
            { list: one, trigger: values({ value: 'a' }, { value: 'b' }), indicator: one }
        );
        const [list, a, b, indicator] = rendered.map(({ el }) => el);
        list.append(a, b, indicator);
        a.dataset.box = '0 0 40 30';
        b.dataset.box = '48 0 64 30';
        // the server getters cannot measure
        expect(indicator.hidden).toBe(true);

        paintPage(paints);
        expect(indicator.hidden).toBe(false);
        const painted = ['--left', '--top', '--width', '--height'].map(name =>
            indicator.style.getPropertyValue(name)
        );
        expect(painted).toEqual(['48px', '0px', '64px', '30px']);

        new Tabs({ id: 't', defaultValue: 'b' }).init();
        await Promise.resolve();
        expect(indicator.hidden).toBe(false);
        expect(
            ['--left', '--top', '--width', '--height'].map(name =>
                indicator.style.getPropertyValue(name)
            )
        ).toEqual(painted);
    });

    it('shows the avatar image once it loaded, before the component mounts', () => {
        const rendered = renderOnServer(Avatar, { id: 'a' }, { image: one, fallback: one });
        const img = document.createElement('img');
        for (const name of rendered[0].el.getAttributeNames()) {
            img.setAttribute(name, rendered[0].el.getAttribute(name)!);
        }
        rendered[0].el.replaceWith(img);
        const fallback = rendered[1].el;
        // still loading
        Object.defineProperty(img, 'complete', { configurable: true, value: false });

        paintPage(paints);
        expect([img.hidden, fallback.hidden]).toEqual([true, false]);

        Object.defineProperty(img, 'complete', { value: true });
        Object.defineProperty(img, 'naturalWidth', { value: 32 });
        Object.defineProperty(img, 'naturalHeight', { value: 32 });
        img.dispatchEvent(new Event('load'));
        expect([img.hidden, fallback.hidden]).toEqual([false, true]);
        expect(img.dataset.state).toBe('visible');
        expect(
            rendered[0].el.closest('[data-avatar-root]')?.getAttribute('data-status') ?? 'loaded'
        ).toBe('loaded');
    });
});

it('builds the pages of a Pagination from its templates, which the component keeps', async () => {
    const props = { id: 'p', count: 240, pageSize: 10, defaultPage: 7 };
    document.head.innerHTML =
        '<script type="application/json" data-croquis>' +
        JSON.stringify({ components: { pagination: { p: { props } } } }) +
        '</script>';
    document.body.innerHTML = `
        <nav data-pagination-root="p">
            <ul>
                <template data-pagination-template="p" data-template-part="item"><li><button data-pagination-item="p"></button></li></template>
                <template data-pagination-template="p" data-template-part="ellipsis"><li><span data-pagination-ellipsis="p">…</span></li></template>
            </ul>
        </nav>`;
    paintPage(paints);
    const shown = () => [...document.querySelectorAll('li')].map(li => li.textContent!.trim());
    const painted = [...document.querySelectorAll('li')];
    expect(shown()).toEqual(['1', '…', '6', '7', '8', '…', '24']);
    expect(document.querySelector('[aria-current="page"]')!.textContent).toBe('7');

    const pagination = new Pagination(props).init();
    await Promise.resolve();
    expect(
        pagination.api.pages.map(page => (page.type === 'page' ? String(page.value) : '…'))
    ).toEqual(shown());
    // the same elements: nothing was rebuilt
    expect([...document.querySelectorAll('li')]).toEqual(painted);
});
