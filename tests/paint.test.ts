import { afterEach, describe, expect, it } from 'vitest';
import { Accordion } from '../src/accordion';
import { Checkbox } from '../src/checkbox';
import { Collapsible } from '../src/collapsible';
import { toKebabCase } from '../src/core/kebab';
import { Dialog } from '../src/dialog';
import { Menu } from '../src/menu';
import { paintPage, paints, type Paint } from '../src/paint';
import { Popover } from '../src/popover';
import { RadioGroup } from '../src/radio-group';
import { Switch } from '../src/switch';
import { Tabs } from '../src/tabs';
import { Toggle } from '../src/toggle';
import { ToggleGroup } from '../src/toggle-group';
import { Tooltip } from '../src/tooltip';
import { renderOnServer, resetPage, type PartArgs } from './helpers';

afterEach(resetPage);

const one: [undefined] = [undefined];
const values = (...list: Array<Record<string, unknown>>) => list;

const accordionItems = values(
    { value: 'a' },
    { value: 'b', disabled: true },
    { value: 'c', disabled: true }
);

// Every paint function, in the states a page starts in.
const cases: Array<{ Ctor: any; props: Record<string, unknown>; parts: PartArgs }> = [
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
    ...[false, true].map(defaultOpen => ({
        Ctor: Collapsible,
        props: { defaultOpen },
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
            ...Object.fromEntries(
                ['item', 'itemControl', 'itemText', 'itemHiddenInput'].map(part => [
                    part,
                    values({ value: 'a' }, { value: 'b' }),
                ])
            ),
        },
    },
];

// a boolean attribute is `disabled="disabled"` from the server getters, `disabled=""` when painted
const read = (el: Element, name: string) => {
    const value = el.getAttribute(name);
    return value === name ? '' : value;
};

describe('a paint function writes what Zag writes', () => {
    it.each(cases.map(c => [`${c.Ctor.componentName} ${JSON.stringify(c.props)}`, c] as const))(
        '%s',
        (_name, { Ctor, props, parts }) => {
            const paint: Paint = paints[Ctor.componentName];
            const rendered = renderOnServer(Ctor, props, parts);
            const expected = rendered.map(({ el }) =>
                Object.fromEntries(paint.attributes.map(name => [name, read(el, name)]))
            );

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
                    if (el.getAttribute(name) !== id && name !== 'data-value' && !keys.has(name)) {
                        el.removeAttribute(name);
                    }
                }
                // a property the server getter set on an input
                if (el instanceof HTMLInputElement) el.checked = false;
            }

            // and its hydration data has no `ssr` flag: no server getter rendered it
            const block = document.querySelector('script[data-vanilla-primitives]')!;
            block.textContent = block.textContent!.replaceAll('"ssr":true', '"ssr":false');

            paintPage({ [Ctor.componentName]: paint });
            rendered.forEach(({ el, part, args }, index) => {
                const actual = Object.fromEntries(
                    paint.attributes.map(name => [name, read(el, name)])
                );
                expect(actual, `${part} ${JSON.stringify(args ?? {})}`).toEqual(expected[index]);
            });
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
        '<script type="application/json" data-vanilla-primitives>' +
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
