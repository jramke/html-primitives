// The page script a collector joins from the fragments: built the way `pnpm build` builds them.
import { afterEach, beforeAll, expect, it } from 'vitest';
// @ts-expect-error a script without types
import { packagePaints } from '../scripts/package-paints.js';
import { buildPaintFragments } from '../src/build';
import { createCollector } from '../src/ssr';
import type { PaintFragments } from '../src/paint/compose';
import { resetPage } from './helpers';

afterEach(resetPage);

let fragments: PaintFragments;
beforeAll(async () => {
    fragments = await buildPaintFragments({
        components: packagePaints(),
        runtime: 'src/paint/page.ts',
    });
}, 30_000);

// the page as the parser delivers it: the script runs, then the markup arrives
async function load(head: string, body: string, script: string) {
    document.head.innerHTML = head;
    new Function(script)();
    document.body.innerHTML = body;
    await Promise.resolve();
}

it('paints the components of a page from one joined script, each shared chunk once', async () => {
    const collector = createCollector();
    collector.add('tabs', { props: { id: 't', defaultValue: 'b' } });
    collector.add('pagination', { props: { id: 'p', count: 50, pageSize: 10, defaultPage: 3 } });
    collector.add('dialog', { props: { id: 'd' }, stencil: true });
    const script = collector.paintScript(fragments);

    // what the page needs and nothing else: no dialog, its only instance is a stencil
    expect(script).not.toContain('dialog:');
    const chunks = [...script.matchAll(/m\[(\d+)\]=\(/g)].map(match => match[1]);
    expect(new Set(chunks).size).toBe(chunks.length);

    await load(
        collector.toScript(),
        `<div data-tabs-root="t"><div data-tabs-list="t">
            <button data-tabs-trigger="t" data-value="a">A</button><button data-tabs-trigger="t" data-value="b">B</button></div>
            <div data-tabs-content="t" data-value="a">A</div><div data-tabs-content="t" data-value="b">B</div></div>
        <nav data-pagination-root="p"><ul>
            <template data-pagination-template="p" data-template-part="item"><li><button data-pagination-item="p"></button></li></template>
            <template data-pagination-template="p" data-template-part="ellipsis"><li><span data-pagination-ellipsis="p">…</span></li></template>
        </ul></nav>`,
        script
    );
    const contents = [...document.querySelectorAll('[data-tabs-content]')];
    expect(contents.map(el => el.hasAttribute('hidden'))).toEqual([true, false]);
    expect([...document.querySelectorAll('li')].map(li => li.textContent)).toEqual([
        '1',
        '2',
        '3',
        '4',
        '5',
    ]);
});

it('ships only what the browser measures for components the server getters rendered', () => {
    const collector = createCollector();
    collector.add('tabs', { props: { id: 't' }, ssr: true });
    collector.add('accordion', { props: { id: 'a' }, ssr: true });
    const script = collector.paintScript(fragments);
    // Tabs measures its indicator, Accordion has nothing left to do
    expect(script).toContain('tabs:');
    expect(script).not.toContain('accordion:');
    expect(script).toContain(fragments.components.tabs.browser!.code);
    expect(script).not.toContain(fragments.components.tabs.code);
});

it('paints a namespaced component as the component of its path', async () => {
    const script = (await import('../src/paint/compose')).composePaint(fragments, {
        paint: ['ui:tabs', 'ui:tocExamples.collapsible'],
        browser: [],
    });
    expect(script).toContain(`"ui:tabs":${fragments.components.tabs.code}`);
    expect(script).not.toContain('tocExamples');
    await load(
        '<script type="application/json" data-croquis>' +
            JSON.stringify({
                components: { 'ui:tabs': { t: { props: { id: 't', defaultValue: 'b' } } } },
            }) +
            '</script>',
        '<div data-tabs-root="t"><div data-tabs-content="t" data-value="a"></div><div data-tabs-content="t" data-value="b"></div></div>',
        script
    );
    expect(
        [...document.querySelectorAll('[data-tabs-content]')].map(el => el.hasAttribute('hidden'))
    ).toEqual([true, false]);
});

it("joins the fragments of your own components with the package's, and paints what they render", async () => {
    const { mountAll } = await import('../src');
    const { Counter } = await import('../docs/src/demos/counter/counter');
    const own = await buildPaintFragments({
        components: { counter: 'docs/src/demos/counter/counter.paint.ts' },
    });
    expect(own.runtime).toBeUndefined();
    const collector = createCollector();
    collector.add('counter', { props: { id: 'c', defaultValue: 5, min: 0, max: 5 } });
    collector.add('tabs', { props: { id: 't', defaultValue: 'b' } });

    await load(
        collector.toScript(),
        `<div data-counter-root="c"><button data-counter-decrement-trigger="c"></button>
        <span data-counter-value="c"></span><button data-counter-increment-trigger="c"></button></div>
        <div data-tabs-content="t" data-value="a"></div><div data-tabs-content="t" data-value="b"></div>`,
        collector.paintScript([fragments, own])
    );
    const parts = () =>
        ['value', 'decrement-trigger', 'increment-trigger'].map(part => {
            const el = document.querySelector(`[data-counter-${part}]`)!;
            return [el.textContent, el.hasAttribute('disabled'), el.hasAttribute('data-disabled')];
        });
    const painted = parts();
    expect(painted).toEqual([
        ['5', false, false],
        ['', false, false],
        ['', true, true],
    ]);
    expect(
        document.querySelector('[data-tabs-content][data-value="a"]')!.hasAttribute('hidden')
    ).toBe(true);

    // the docs import the package from dist, the tests from src: another Component class
    mountAll('counter', ({ props }) => new Counter(props).init() as never);
    expect(parts()).toEqual(painted);
});
