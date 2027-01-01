import { afterEach, describe, expect, it } from 'vitest';
import { getHydrationData, getInstance, mount, mountAll } from '../src';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector, type SsrOptions } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

afterEach(resetPage);

function renderTabs(options?: SsrOptions) {
    const collector = createCollector();
    const tabs = Tabs.ssr(collector, { id: 'product', defaultValue: 'shipping' }, options);
    document.body.innerHTML = collector.toScript() + `<div${toAttributes(tabs.root())}></div>`;
}

describe('a class instead of a name', () => {
    it('mounts under its componentName with the props of the server', () => {
        renderTabs();
        mountAll(Tabs);

        const tabs = getInstance(Tabs, 'product');
        expect(tabs).toBeInstanceOf(Tabs);
        expect(tabs?.api.value).toBe('shipping');
        expect(getInstance('tabs', 'product')).toBe(tabs);
        expect(getHydrationData(Tabs, 'product')?.props.defaultValue).toBe('shipping');
    });

    it('takes a callback for what the server cannot pass', async () => {
        renderTabs();
        const values: Array<string | null> = [];
        mountAll(Tabs, ({ props }) =>
            new Tabs({ ...props, onValueChange: ({ value }) => values.push(value) }).init()
        );

        getInstance(Tabs, 'product')?.api.setValue('returns');
        await new Promise(resolve => setTimeout(resolve));
        expect(values).toEqual(['returns']);
    });

    it('mounts one instance, of the subclass you pass', () => {
        class ProductTabs extends Tabs {
            isProduct = true;
        }
        renderTabs({ autoMount: false });
        mountAll(ProductTabs);
        expect(getInstance(Tabs, 'product')).toBeUndefined();

        const tabs = mount(ProductTabs, 'product');
        expect(tabs?.isProduct).toBe(true);
        expect(mount(ProductTabs, 'product')).toBe(tabs);
    });

    it('throws for a class without a componentName', () => {
        class Nameless extends Tabs {}
        (Nameless as { componentName?: string }).componentName = undefined;
        expect(() => mountAll(Nameless)).toThrow('is no camelCase component name');
    });
});
