// In a file of its own: no test here may call mountAll(), which starts watching the page too.
import { afterEach, describe, expect, it } from 'vitest';
import { getInstance, mount } from '../src';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

afterEach(resetPage);

function renderTabs(id: string) {
    const collector = createCollector();
    const tabs = Tabs.ssr(collector, { id });
    document.body.innerHTML = collector.toScript() + `<div${toAttributes(tabs.root())}></div>`;
}

const start = (id: string) => mount('tabs', id, ({ props }) => new Tabs(props).init());
const tick = () => new Promise(resolve => setTimeout(resolve));

describe('mount', () => {
    it('starts a new instance for the next page with the same id, before the old one is gone', () => {
        renderTabs('one');
        const instance = start('one');
        expect(start('one')).toBe(instance);

        renderTabs('one');
        const next = start('one');
        expect(next).toBeDefined();
        expect(next).not.toBe(instance);
        expect(getInstance('tabs', 'one')).toBe(next);
    });

    it('destroys the instance when its markup leaves, without a mountAll() on the page', async () => {
        renderTabs('one');
        expect(start('one')).toBeDefined();

        document.body.innerHTML = '';
        await tick();
        await tick();
        expect(getInstance('tabs', 'one')).toBeUndefined();
    });
});
