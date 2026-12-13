// What scripts the page does not own do to the markup before and after it mounts: a translator
// replaces text nodes, an extension adds elements and attributes.
import { afterEach, expect, it } from 'vitest';
import { getInstance, mountAll } from '../src';
import { Pagination } from '../src/components/pagination/pagination';
import { paintPage, paints } from '../src/paint';
import { resetPage } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));

// as Google Translate does: every text node becomes <font><font>translated</font></font>
function translate(root: Element, word: (text: string) => string = text => text) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        if (node.data.trim() && !node.parentElement?.closest('script, template')) nodes.push(node);
    }
    for (const node of nodes) {
        const outer = document.createElement('font');
        const inner = outer.appendChild(document.createElement('font'));
        inner.textContent = word(node.data);
        node.replaceWith(outer);
    }
}

it('keeps a list working when a translator replaced its text nodes and an extension added an element', async () => {
    document.head.innerHTML =
        '<script type="application/json" data-vanilla-primitives>' +
        JSON.stringify({
            components: { pagination: { p: { props: { id: 'p', count: 100, pageSize: 10 } } } },
        }) +
        '</script>';
    document.body.innerHTML = `
        <nav data-pagination-root="p"><ul>
            <template data-pagination-template="p" data-template-part="item"><li><button data-pagination-item="p"></button></li></template>
            <template data-pagination-template="p" data-template-part="ellipsis"><li><span data-pagination-ellipsis="p">…</span></li></template>
        </ul></nav>`;
    paintPage(paints);
    const list = document.querySelector('ul')!;
    translate(document.body);
    // an extension's badge between two pages, and an attribute of its own on one
    list.children[1].after(
        Object.assign(document.createElement('div'), { className: 'extension' })
    );
    list.querySelector('button')!.setAttribute('fdprocessedid', 'x1');

    mountAll('pagination', ({ props }) => new Pagination(props).init());
    getInstance<Pagination>('pagination', 'p')!.api.setPage(6);
    await tick();

    const pages = [
        ...list.querySelectorAll('[data-pagination-item], [data-pagination-ellipsis]'),
    ].map(el => el.getAttribute('data-value') ?? '…');
    expect(pages).toEqual(['1', '…', '5', '6', '7', '…', '10']);
    // the translated text of a page that stayed is left alone, a new page has its number
    expect(list.querySelector('[data-value="1"] font font')).not.toBeNull();
    expect(list.querySelector('[data-value="6"]')!.textContent).toBe('6');
    expect(list.querySelector('.extension')).not.toBeNull();
    expect(list.querySelector('[data-value="1"]')!.getAttribute('fdprocessedid')).toBe('x1');
});
