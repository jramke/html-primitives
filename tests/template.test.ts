import { afterEach, describe, expect, it } from 'vitest';
import { getInstance, mountAll, mountWithin, Template } from '../src';
import { Switch } from '../src/components/switch/switch';
import { Tabs } from '../src/components/tabs/tabs';
import { ToggleGroup } from '../src/components/toggle-group/toggle-group';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes as attrs } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));

describe('Template', () => {
    it('gives every clone of a stencil its own instance, which is never mounted itself', async () => {
        const collector = createCollector();
        const tabs = Tabs.ssr(collector, { id: 'row', defaultValue: 'a' }, { stencil: true });
        document.body.innerHTML =
            collector.toScript() +
            `<template><div${attrs(tabs.root())}>` +
            `<button${attrs(tabs.trigger({ value: 'a' }))}>A</button>` +
            `<button${attrs(tabs.trigger({ value: 'b' }))}>B</button>` +
            `<div${attrs(tabs.content({ value: 'a' }))}></div>` +
            `<div${attrs(tabs.content({ value: 'b' }))}></div>` +
            `</div></template><div id="list"></div>`;
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        expect(getInstance('tabs', 'row')).toBeUndefined();

        const template = document.querySelector('template')!;
        const list = document.querySelector('#list')!;
        const first = new Template(template);
        const second = new Template(template);
        list.append(first, second);
        await tick();

        const one = getInstance<Tabs>('tabs', 'row:1')!;
        const two = getInstance<Tabs>('tabs', 'row:2')!;
        expect(first.root.getAttribute('data-tabs-root')).toBe('row:1');
        second.root.querySelector<HTMLElement>('[role="tab"][data-value="b"]')!.click();
        await tick();
        expect(two.api.value).toBe('b');
        expect(one.api.value).toBe('a');
        // the stencil itself keeps its id for the next clone
        expect(template.content.firstElementChild!.getAttribute('data-tabs-root')).toBe('row');
    });

    it('runs a script next to the root once, and has it in no clone', () => {
        document.body.innerHTML = '<template><p></p></template><div></div>';
        const template = document.querySelector('template')!;
        const script = document.createElement('script');
        script.textContent = 'document.body.append("ran")';
        template.content.append(script);

        const list = document.querySelector('div')!;
        list.append(new Template(template), new Template(template));
        expect(list.innerHTML).toBe('<p></p><p></p>');
        expect(document.body.textContent).toBe('ran');
    });

    it('gives the parts of an outside owner their value, and indexes the names inside', async () => {
        const collector = createCollector();
        const group = ToggleGroup.ssr(collector, { id: 'tg' });
        const toggle = Switch.ssr(collector, { id: 'sw', name: 'opts[]' }, { stencil: true });
        document.body.innerHTML =
            collector.toScript() +
            `<div${attrs(group.root())}><button${attrs(group.item({ value: 'a' }))}>A</button></div>` +
            `<template><div><button data-toggle-group-item="tg">C</button>` +
            `<label${attrs(toggle.root())}><input${attrs(toggle.hiddenInput())}></label>` +
            `</div></template>`;
        mountAll('toggleGroup', ({ props }) => new ToggleGroup(props).init());
        mountAll('switch', ({ props }) => new Switch(props).init());

        const row = new Template(document.querySelector('template')!, { value: 'c' });
        document.querySelector('[data-toggle-group-root]')!.append(row);
        mountWithin(row.root);
        const owner = getInstance<ToggleGroup>('toggleGroup', 'tg')!;
        owner.refresh();

        const item = row.root.querySelector<HTMLElement>('[data-toggle-group-item]')!;
        expect(item.getAttribute('data-value')).toBe('c');
        expect(row.root.querySelector('input')!.getAttribute('name')).toBe('opts[c]');
        item.click();
        await tick();
        expect(owner.api.value).toEqual(['c']);
    });
});
