import { afterEach, describe, expect, it } from 'vitest';
import { getInstance, mountAll } from '../src';
import { Menu } from '../src/menu';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes as attrs } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));
const query = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const mountMenus = () => mountAll('menu', ({ props }) => new Menu(props).init());

describe('the filter of a Menu', () => {
    function renderFilterable(items = true) {
        document.body.innerHTML =
            '<script type="application/json" data-vanilla-primitives>' +
            '{"components":{"menu":{"m":{"props":{"id":"m","popupType":"dialog"}}}}}</script>' +
            '<div data-menu-content="m"><input data-menu-input="m"><div data-menu-list="m">' +
            (items
                ? '<div data-menu-item-group="m" data-value="edit">' +
                  '<div data-menu-item="m" data-value="copy">Copy</div>' +
                  '<div data-menu-item="m" data-value="cut">Cut</div></div>' +
                  '<div data-menu-separator="m"></div>' +
                  '<div data-menu-item="m" data-value="cafe" data-valuetext="Café au lait">Order a coffee</div>'
                : '') +
            '<div data-menu-empty="m">No results</div></div></div>';
        mountMenus();
    }
    const values = () =>
        [...document.querySelectorAll<HTMLElement>('[data-menu-item]')].map(el => el.dataset.value);
    const type = (text: string) => {
        const input = query('[data-menu-input]') as HTMLInputElement;
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const empty = () => query('[data-menu-list]').hasAttribute('data-empty');

    it('takes out the items while you type and brings them back in order', () => {
        renderFilterable();
        expect([values(), empty()]).toEqual([['copy', 'cut', 'cafe'], false]);

        type('CU');
        expect(values()).toEqual(['cut']);
        expect(query('[data-menu-item-group]').hidden).toBe(false);
        expect(query('[data-menu-separator]').hidden).toBe(true);

        // the valuetext wins over the text of the item, and accents do not matter
        type('cafe au');
        expect(values()).toEqual(['cafe']);
        expect(query('[data-menu-item-group]').hidden).toBe(true);

        type('zzz');
        expect([values(), empty()]).toEqual([[], true]);
        expect(query('[data-menu-empty]').hasAttribute('data-empty')).toBe(true);

        type('');
        expect([values(), empty()]).toEqual([['copy', 'cut', 'cafe'], false]);
        expect(query('[data-menu-separator]').hidden).toBe(false);
    });

    it('is undone on destroy and stops', () => {
        renderFilterable();
        type('zzz');
        getInstance<Menu>('menu', 'm')!.destroy();
        expect([values(), empty()]).toEqual([['copy', 'cut', 'cafe'], false]);
        expect((query('[data-menu-input]') as HTMLInputElement).value).toBe('');

        type('zzz');
        expect(values()).toEqual(['copy', 'cut', 'cafe']);
    });

    it('marks a menu without items as empty right away', () => {
        renderFilterable(false);
        expect(empty()).toBe(true);
    });
});

describe('the option items of a Menu', () => {
    it('keep their checked state, a radio item unchecks the others of its name', async () => {
        const collector = createCollector();
        const menu = Menu.ssr(collector, { id: 'm' });
        const option = (args: {
            type: 'checkbox' | 'radio';
            value: string;
            name?: string;
            checked: boolean;
        }) =>
            `<div${attrs(menu.optionItem(args))}><span${attrs(menu.itemIndicator(args))}>✓</span>${args.value}</div>`;
        // the markup first: the getters record the items the block then carries
        const markup =
            `<div${attrs(menu.content())}>` +
            option({ type: 'checkbox', value: 'bold', checked: false }) +
            option({ type: 'radio', value: 'left', name: 'align', checked: true }) +
            option({ type: 'radio', value: 'right', name: 'align', checked: false }) +
            '</div>';
        document.body.innerHTML = collector.toScript() + markup;
        const changes: Array<[string, boolean]> = [];
        mountAll('menu', ({ props }) =>
            new Menu({
                ...props,
                onCheckedChange: ({ value, checked }) => changes.push([value, checked]),
            }).init()
        );
        const instance = getInstance<Menu>('menu', 'm')!;
        instance.api.setOpen(true);
        await tick();
        const checked = () =>
            ['bold', 'left', 'right'].map(value =>
                query(`[data-menu-item][data-value="${value}"]`).getAttribute('aria-checked')
            );
        expect(checked()).toEqual(['false', 'true', 'false']);

        query('[data-value="bold"]').click();
        await tick();
        expect(checked()).toEqual(['true', 'true', 'false']);
        expect(query('[data-value="bold"] [data-menu-item-indicator]').hidden).toBe(false);

        instance.api.setOpen(true);
        await tick();
        query('[data-value="right"]').click();
        await tick();
        expect(checked()).toEqual(['true', 'false', 'true']);
        expect(changes).toEqual([
            ['bold', true],
            ['right', true],
        ]);
    });
});

describe('a submenu', () => {
    it('links to its parent, which renders its trigger item', async () => {
        const collector = createCollector();
        const parent = Menu.ssr(collector, { id: 'parent' });
        const child = Menu.ssr(collector, { id: 'child', parentId: 'parent' });
        document.body.innerHTML =
            collector.toScript() +
            `<div${attrs(parent.content())}><div${attrs(parent.item({ value: 'copy' }))}>Copy</div>` +
            `<div data-menu-trigger-item="child">Share</div></div>` +
            `<div${attrs(child.content())}><div${attrs(child.item({ value: 'mail' }))}>Mail</div></div>`;
        mountMenus();
        const triggerItem = query('[data-menu-trigger-item]');
        expect(triggerItem.hasAttribute('aria-haspopup')).toBe(false);

        await tick();
        await tick();
        expect(triggerItem.getAttribute('aria-haspopup')).toBe('menu');
        expect(triggerItem.getAttribute('data-menu-item')).toBe('parent');
        expect(triggerItem.getAttribute('aria-controls')).toBe(
            query('[data-menu-content="child"]').id
        );

        // the parent's own item props never go onto it: a render changes nothing there
        const changes: MutationRecord[] = [];
        const observer = new MutationObserver(records => changes.push(...records));
        observer.observe(triggerItem, { attributes: true });
        getInstance<Menu>('menu', 'parent')!.refresh();
        changes.push(...observer.takeRecords());
        observer.disconnect();
        expect(changes.map(change => change.attributeName)).toEqual([]);
    });
});
