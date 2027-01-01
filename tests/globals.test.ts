import { afterEach, describe, expect, it } from 'vitest';
import { Component, debug, getGlobals, getInstance, mountAll } from '../src';
import { Menu } from '../src/components/menu/menu';
import { NumberInput } from '../src/components/number-input/number-input';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

afterEach(resetPage);

const instance = (id: string) => getInstance<NumberInput>('numberInput', id)!;
const tick = () => new Promise(resolve => setTimeout(resolve));

describe('the globals of a page', () => {
    it('reach the browser with any value in them, also on a page without a component', () => {
        const collector = createCollector({
            globals: { locale: 'de-DE', lightbox: { icons: ['</script>'] } },
        });
        expect(getGlobals()).toEqual({});
        document.body.innerHTML = collector.toScript();

        expect(getGlobals()).toEqual({ locale: 'de-DE', lightbox: { icons: ['</script>'] } });
        debug();
        expect(window.htmlPrimitives!.globals.locale).toBe('de-DE');
    });

    it('of a later block replace the ones of the same name and keep the others', () => {
        document.body.innerHTML =
            createCollector({ globals: { locale: 'de-DE', cart: 1 } }).toScript() +
            createCollector({ globals: { cart: 2 } }).toScript();

        expect(getGlobals()).toEqual({ locale: 'de-DE', cart: 2 });
    });

    it('are JSON, like the props', () => {
        expect(() => createCollector({ globals: { cart: { add: () => {} } } })).toThrow(
            'The global `cart.add` is a function'
        );
        expect(() => createCollector({ globals: { since: new Date() } })).toThrow(
            'The global `since` is a Date'
        );
    });
});

describe('the globals for the server only', () => {
    it('are there for the templates and never reach the page', () => {
        const db = { query: () => 'rows' };
        const collector = createCollector({
            globals: { locale: 'de-DE' },
            serverGlobals: { db, token: 'secret' },
        });
        expect(collector.globals).toEqual({ locale: 'de-DE', db, token: 'secret' });

        Tabs.ssr(collector, { id: 't' });
        document.body.innerHTML = collector.toScript();
        expect(document.body.innerHTML).not.toContain('secret');
        expect(getGlobals()).toEqual({ locale: 'de-DE' });

        // nothing to write on a page that only has these
        expect(createCollector({ serverGlobals: { db } }).toScript()).toBe('');
    });

    it('have no name the browser needs', () => {
        const create = (serverGlobals: Record<string, unknown>) =>
            createCollector({ globals: { cart: 1 }, serverGlobals });

        expect(() => create({ cart: 2 })).toThrow('The global `cart` is in `serverGlobals`');
        expect(() => create({ locale: 'de-DE' })).toThrow('The global `locale`');
        expect(create({ user: 2 }).globals.user).toBe(2);
    });
});

describe('`locale` and `dir` of the globals', () => {
    const globals = { locale: 'de-DE', dir: 'rtl' } as const;

    it('are the default on the server and in the browser, and a prop of the component wins', async () => {
        const collector = createCollector({ globals });
        const props = { defaultValue: 1234.5 };
        const german = NumberInput.ssr(collector, { id: 'german', ...props });
        const english = NumberInput.ssr(collector, { id: 'english', locale: 'en-US', ...props });
        const texts = [german.api.formattedValue, english.api.formattedValue];
        expect(texts).toEqual(['1234,5', '1234.5']);
        expect(german.root().dir).toBe('rtl');
        // once for the page, not in every instance
        expect(collector.data.components.numberInput.german.props).toEqual({
            id: 'german',
            ...props,
        });

        document.body.innerHTML =
            collector.toScript() +
            `<div${toAttributes(german.root())}></div><div${toAttributes(english.root())}></div>`;
        mountAll('numberInput', data => new NumberInput(data.props).init());
        await tick();

        expect(['german', 'english'].map(id => instance(id).api.formattedValue)).toEqual(texts);
        expect(document.querySelector<HTMLElement>('[data-number-input-root]')!.dir).toBe('rtl');

        // also for a prop that is taken away again, and an update of another prop keeps it
        instance('english').updateProps({ locale: undefined });
        instance('german').updateProps({ disabled: true });
        await tick();
        expect(['german', 'english'].map(id => instance(id).api.formattedValue)).toEqual([
            '1234,5',
            '1234,5',
        ]);
    });

    it('stay those a component started with when later markup brings others', async () => {
        document.body.innerHTML = createCollector({ globals }).toScript();
        const input = new NumberInput({ id: 'n', defaultValue: 1.5 }).init();
        document.body.innerHTML = createCollector({ globals: { locale: 'en-US' } }).toScript();
        expect(getGlobals().locale).toBe('en-US');

        input.updateProps({ disabled: true });
        expect(input.userProps.locale).toBe('de-DE');
        input.destroy();
    });

    it('of one request do not reach another one on the same server', () => {
        const german = NumberInput.ssr(createCollector({ globals }), { defaultValue: 1.5 });
        const other = NumberInput.ssr(createCollector(), { defaultValue: 1.5 });

        expect([german.api.formattedValue, other.api.formattedValue]).toEqual(['1,5', '1.5']);
    });

    it('reach the props of a component of your own, and the filter of a Menu', () => {
        document.body.innerHTML = createCollector({ globals }).toScript();
        class Price extends Component {
            static componentName = 'price';
            initMachine = () => ({}) as any;
            initApi = () => ({});
            render() {}
        }

        expect(new Price({ id: 'p' }).build().userProps).toEqual({ id: 'p', ...globals });
        expect(new Menu({ id: 'm' }).build().userProps.locale).toBe('de-DE');
        expect(new Tabs({ id: 't', dir: 'ltr' }).build().userProps.dir).toBe('ltr');
    });
});
