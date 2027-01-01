import { afterEach, describe, expect, it, vi } from 'vitest';
import { debug, getInstance, mountAll, mountWithin, type MountCallback } from '../src';
import { Markers } from '../src/core/markers';
import { Accordion } from '../src/components/accordion/accordion';
import { Avatar } from '../src/components/avatar/avatar';
import { Checkbox } from '../src/components/checkbox/checkbox';
import { Clipboard } from '../src/components/clipboard/clipboard';
import { Collapsible } from '../src/components/collapsible/collapsible';
import { Dialog } from '../src/components/dialog/dialog';
import { NavigationMenu } from '../src/components/navigation-menu/navigation-menu';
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
import { Toggle } from '../src/components/toggle/toggle';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';
import { Tooltip } from '../src/components/tooltip/tooltip';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

afterEach(resetPage);

const attrs = toAttributes;

/** The markup of two tabs as a page would render it, with the hydration data block in front. */
function tabsMarkup(id: string) {
    const collector = createCollector();
    const tabs = Tabs.ssr(collector, { id, defaultValue: 'a' });
    return (
        collector.toScript() +
        `<div${attrs(tabs.root())}><div${attrs(tabs.list())}>` +
        `<button${attrs(tabs.trigger({ value: 'a' }))}>A</button>` +
        `<button${attrs(tabs.trigger({ value: 'b' }))}>B</button></div>` +
        `<div${attrs(tabs.content({ value: 'a' }))}>A</div>` +
        `<div${attrs(tabs.content({ value: 'b' }))}>B</div></div>`
    );
}

const tick = () => new Promise(resolve => setTimeout(resolve));

describe('the hydration data block', () => {
    it('cannot be closed or commented out by a prop', () => {
        const collector = createCollector();
        const label = '</script><img src=x onerror=alert(1)><!--';
        Tabs.ssr(collector, { id: 'x', translations: { label } } as any);
        document.body.innerHTML = collector.toScript();

        const scripts = document.body.querySelectorAll('script');
        expect(scripts).toHaveLength(1);
        expect(document.body.querySelector('img')).toBeNull();
        expect(JSON.parse(scripts[0].textContent!).components.tabs.x.props.translations.label).toBe(
            label
        );
    });
});

describe('a collector', () => {
    it('warns about an item recorded after toScript(), which its block does not carry', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubEnv('NODE_ENV', 'development');
        const collector = createCollector();
        const accordion = Accordion.ssr(collector, { id: 'faq' });
        accordion.item({ value: 'one', disabled: true });
        // a positive control: recorded before, no warning
        expect(warn).not.toHaveBeenCalled();

        collector.toScript();
        accordion.item({ value: 'two', disabled: true });
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('after toScript()'));
        warn.mockRestore();
        vi.unstubAllEnvs();
    });
});

describe('mountAll', () => {
    it('mounts what the server rendered once, and the tabs then switch on click', async () => {
        document.body.innerHTML = tabsMarkup('t');
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        const instance = getInstance<Tabs>('tabs', 't');
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        expect(getInstance('tabs', 't')).toBe(instance);

        document.querySelector<HTMLElement>('[data-value="b"][role="tab"]')!.click();
        // Zag handles an event a microtask later
        await tick();
        expect(instance!.api.value).toBe('b');
        expect(
            document.querySelector('[role="tabpanel"][data-value="a"]')!.hasAttribute('hidden')
        ).toBe(true);
        expect(
            document.querySelector('[role="tabpanel"][data-value="b"]')!.hasAttribute('hidden')
        ).toBe(false);
    });

    it('mounts a fragment that arrives later with its own block, and destroys it when it leaves', async () => {
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        const fragment = document.createElement('div');
        fragment.innerHTML = tabsMarkup('later');
        document.body.append(fragment);

        expect(getInstance('tabs', 'later')).toBeUndefined();
        await tick();
        const instance = getInstance('tabs', 'later');
        expect(instance).toBeDefined();
        expect(document.querySelector('script[data-html-primitives]')).toBeNull();

        fragment.remove();
        await tick();
        await tick();
        expect(getInstance('tabs', 'later')).toBeUndefined();

        // the hydration data stays, so the same markup mounts again when it comes back
        document.body.append(fragment);
        mountWithin(fragment);
        expect(getInstance('tabs', 'later')).not.toBe(instance);
        expect(getInstance('tabs', 'later')).toBeDefined();
    });

    it('renders parts that arrive after their instance mounted, as while the page is parsed', async () => {
        document.head.innerHTML =
            '<script type="application/json" data-html-primitives>' +
            '{"components":{"accordion":{"faq":{"props":{"id":"faq","defaultValue":["one"]}}}}}</script>';
        // a script in the head: the data is there, the markup is not yet
        mountAll('accordion', ({ props }) => new Accordion(props).init());
        expect(getInstance('accordion', 'faq')).toBeDefined();

        document.body.innerHTML =
            '<div data-accordion-item="faq" data-value="one"><div data-accordion-item-content="faq">One</div></div>' +
            '<div data-accordion-item="faq" data-value="two"><div data-accordion-item-content="faq">Two</div></div>';
        await tick();
        const content = [
            ...document.querySelectorAll<HTMLElement>('[data-accordion-item-content]'),
        ];
        expect(content.map(el => el.hidden)).toEqual([false, true]);
    });

    it('adds the props of the client to those of the server', async () => {
        document.body.innerHTML = tabsMarkup('cb');
        const changes: Array<string | null> = [];
        mountAll('tabs', ({ props }) =>
            new Tabs({ ...props, onValueChange: ({ value }) => changes.push(value) }).init()
        );

        document.querySelector<HTMLElement>('[data-value="b"][role="tab"]')!.click();
        await tick();
        expect(changes).toEqual(['b']);
    });
});

/** Tabs rendered with a collector of their own, as a fragment loaded later would be. */
function renderTabs() {
    const collector = createCollector();
    const tabs = Tabs.ssr(collector, { defaultValue: 'a' });
    return { id: tabs.id, html: collector.toScript() + `<div${attrs(tabs.root())}></div>` };
}

describe('blocks of several collectors', () => {
    it('merge without one overwriting an instance of another', async () => {
        const page = renderTabs();
        const fragment = renderTabs();
        expect(fragment.id).not.toBe(page.id);

        document.body.innerHTML = page.html;
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        document.body.insertAdjacentHTML('beforeend', fragment.html);
        await tick();
        expect(getInstance('tabs', page.id)).toBeDefined();
        expect(getInstance('tabs', fragment.id)).toBeDefined();
    });
});

describe('Markers', () => {
    it('finds the parts of its own instance only, also by an id CSS has to escape', () => {
        document.body.innerHTML = `<b data-row-list-item='a"1'></b><i data-row-list-item='a"1'></i><u data-row-list-item="a"></u>`;
        const parts = new Markers('rowList', 'a"1');
        expect(parts.parts('item').map(el => el.tagName)).toEqual(['B', 'I']);
        expect(parts.isPart(document.querySelector('b')!)).toBe(true);
        expect(parts.isPart(document.querySelector('u')!)).toBe(false);
    });

    it('name a missing part and its attribute, unless it is optional', () => {
        document.body.innerHTML =
            '<ul data-row-list-root="rows"></ul><b data-row-list-item="x"></b>';
        const parts = new Markers('rowList', 'rows');
        const root = parts.part('root');
        expect(root.tagName).toBe('UL');
        expect(parts.optionalPart('root')).toBe(root);

        expect(parts.optionalPart('item')).toBeNull();
        expect(() => parts.part('item')).toThrow(
            'rowList "rows" has no element for the part "item". Add data-row-list-item="rows"'
        );
        // it is in the page, but not in there
        expect(() => parts.part('root', root)).toThrow('in the given parent');
    });

    it('is what a callback without a class finds its parts with, once per entry', () => {
        document.body.innerHTML =
            '<script type="application/json" data-html-primitives>' +
            '{"components":{"rowList":{"rows":{"props":{"id":"rows"}}}}}</script>' +
            '<button data-row-list-trigger="rows"></button>';
        const found: Array<Element | null> = [];
        const callback: MountCallback = ({ part }) => {
            found.push(part('trigger'));
        };
        mountAll('rowList', callback);
        mountAll('rowList', callback);
        expect(found).toEqual([document.querySelector('button')]);
    });

    it('lead up to a part around an element, past one of another instance', () => {
        document.body.innerHTML =
            '<script type="application/json" data-html-primitives>' +
            '{"components":{"rowList":{"outer":{"props":{"id":"outer"}}}}}</script>' +
            '<ul data-row-list-item="outer" data-tabs-content="outer">' +
            '<li data-row-list-item="inner" data-tabs-content="inner"><b></b></li></ul>';
        const el = document.querySelector('b')!;
        let row: Element | null = null;
        mountAll('rowList', ({ selector }) => {
            row = el.closest(selector('item'));
        });
        const list = document.querySelector('ul');
        expect(row).toBe(list);
        const tabs = new Tabs({ id: 'outer' }).init();
        expect(el.closest(tabs.selector('content'))).toBe(list);
    });
});

describe('a component before init()', () => {
    it('finds its parts, which need no machine', () => {
        document.body.innerHTML = tabsMarkup('t1') + tabsMarkup('t2');
        const tabs = new Tabs({ id: 't2' });

        const root = tabs.part('root');
        expect(root.getAttribute('data-tabs-root')).toBe('t2');
        expect(tabs.parts('trigger').map(el => el.textContent)).toEqual(['A', 'B']);
        expect(root.matches(tabs.selector('root'))).toBe(true);
        expect(tabs.id).toBe('t2');
        expect(() => tabs.api).toThrow('tabs: `api` was accessed before init()');

        tabs.init();
        expect(tabs.part('root')).toBe(root);
        tabs.destroy();
    });

    it('needs the `id` you pass, which `transformProps()` cannot change', () => {
        class Renamed extends Tabs {
            transformProps(props: any) {
                return { ...props, id: 'other' };
            }
        }

        expect(() => new Renamed({ id: 't1' }).init()).toThrow(
            'tabs: transformProps() changed the `id` from "t1" to "other"'
        );
        expect(() => new Tabs({}).part('root')).toThrow('tabs: the `id` prop is required');
        expect(() => new Tabs({}).init()).toThrow('tabs: the `id` prop is required');
    });
});

describe('debug()', () => {
    it('puts the hydration data and the instances on window, live', async () => {
        document.body.innerHTML = tabsMarkup('t');
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        expect(window.htmlPrimitives).toBeUndefined();

        debug();
        expect(window.htmlPrimitives!.hydrationData.tabs.t.props.defaultValue).toBe('a');
        expect(window.htmlPrimitives!.instances.tabs.t).toBe(getInstance('tabs', 't'));

        // a fragment read after debug() shows up as well
        document.body.insertAdjacentHTML('beforeend', tabsMarkup('later'));
        await tick();
        expect(window.htmlPrimitives!.instances.tabs.later).toBeDefined();
    });
});

describe('component names', () => {
    it('are camelCase only, one spelling for the hydration data and the instances', () => {
        expect(() => mountAll('toggle-group', () => {})).toThrow('toggleGroup');
        expect(() => getInstance('toggle-group', 'x')).toThrow('toggleGroup');
        // a positive control: the same call with the camelCase name passes
        expect(() => mountAll('toggleGroup', () => {})).not.toThrow();
    });
});

describe('every component', () => {
    const modules = {
        accordion: Accordion,
        avatar: Avatar,
        checkbox: Checkbox,
        clipboard: Clipboard,
        collapsible: Collapsible,
        dialog: Dialog,
        navigationMenu: NavigationMenu,
        numberInput: NumberInput,
        passwordInput: PasswordInput,
        popover: Popover,
        progress: Progress,
        radioGroup: RadioGroup,
        ratingGroup: RatingGroup,
        scrollArea: ScrollArea,
        slider: Slider,
        switch: Switch,
        tabs: Tabs,
        toggle: Toggle,
        toggleGroup: ToggleGroup,
        tooltip: Tooltip,
    };

    // else the server writes attributes Zag's own DOM lookups do not find
    it.each(Object.entries(modules))('%s is named like its Zag anatomy', (_name, Ctor) => {
        const anatomy = (Ctor.zag as any).anatomy.build() as Record<string, { attr: string }>;
        const instance = new (Ctor as any)({ id: 'x' }).build();
        for (const [part, { attr }] of Object.entries(anatomy)) {
            expect(instance.markers.attr(part)).toBe(attr);
        }
    });
});

it('mounts a namespaced name with levels, finding its parts by the markers of its path', () => {
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
        JSON.stringify({
            components: {
                'app:molecules.checkboxGroup': { g: { props: { id: 'g' } } },
                'shop:molecules.checkboxGroup': { h: { props: { id: 'h' } } },
            },
        }) +
        '</script>';
    document.body.innerHTML =
        '<div data-molecules-checkbox-group-root="g"></div><div data-molecules-checkbox-group-root="h"></div>';
    const found: string[] = [];
    mountAll('app:molecules.checkboxGroup', ({ id, part }) => {
        found.push(`${id} ${part('root').getAttribute('data-molecules-checkbox-group-root')}`);
    });
    // the other collection's entry is its own
    expect(found).toEqual(['g g']);
    expect(() => mountAll('app:checkbox-group', () => {})).toThrow(/camelCase/);
});

it('reads the items of the entry it was mounted from, also under a namespaced name', async () => {
    const { Tabs } = await import('../src/components/tabs/tabs');
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
        JSON.stringify({
            components: {
                'ui:tabs': {
                    t: { props: { id: 't', defaultValue: 'a' }, items: { b: { disabled: true } } },
                },
            },
        }) +
        '</script>';
    document.body.innerHTML =
        '<div data-tabs-root="t"><div data-tabs-list="t"><button data-tabs-trigger="t" data-value="a"></button>' +
        '<button data-tabs-trigger="t" data-value="b"></button></div></div>';
    mountAll('ui:tabs', ({ props }) => new Tabs(props).init());
    expect(document.querySelector('[data-value="b"]')!.hasAttribute('data-disabled')).toBe(true);
});

it('does not render again for a part its own render added, and does for one the page added', async () => {
    const { Component, Machine } = await import('../src');
    const { createMachine } = await import('@zag-js/core');
    const machine = createMachine<any>({ initialState: () => 'idle', states: { idle: {} } });
    let renders = 0;
    class Stamper extends Component<{ id?: string }, object> {
        static componentName = 'stamper';
        initMachine(props: { id: string }) {
            return new Machine(machine, props);
        }
        initApi() {
            return {};
        }
        render() {
            renders++;
            // a hidden input of its own, as a Combobox writes one per value
            const input = document.createElement('input');
            this.markers.mark(input, 'hiddenInput');
            this.spreadProps(input, { type: 'hidden' });
            this.part('root').append(input);
        }
    }
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
        JSON.stringify({ components: { stamper: { s: { props: { id: 's' } } } } }) +
        '</script>';
    document.body.innerHTML = '<div data-stamper-root="s"></div>';
    mountAll('stamper', ({ props }) => new Stamper(props).init());
    const settle = () => new Promise(resolve => setTimeout(resolve));
    await settle();
    const mounted = renders;
    await settle();
    await settle();
    expect(renders).toBe(mounted);

    // a part the page adds later renders with the instance
    document.body.insertAdjacentHTML('beforeend', '<div data-stamper-label="s"></div>');
    await settle();
    expect(renders).toBe(mounted + 1);
});
