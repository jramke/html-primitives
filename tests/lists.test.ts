import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getInstance, mountAll } from '../src';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { Select } from '../src/components/select/select';
import { Pagination } from '../src/components/pagination/pagination';
import { Toaster } from '../src/components/toaster/toaster';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes as attrs } from './helpers';

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    resetPage();
});

const tick = () => new Promise(resolve => setTimeout(resolve));
const block = (components: Record<string, unknown>) =>
    `<script type="application/json" data-vanilla-primitives>${JSON.stringify({ components })}</script>`;

const shown = () =>
    [...document.querySelectorAll<HTMLElement>('ul > li > *')].map(el =>
        el.hasAttribute('data-pagination-ellipsis') ? '…' : el.textContent
    );
const frames = () => new Promise(resolve => setTimeout(resolve, 50));
function renderToaster() {
    document.body.innerHTML =
        block({ toaster: { t: { props: { id: 't', removeDelay: 0 } } } }) +
        '<div data-toaster-root="t">' +
        '<template data-toaster-template="t" data-template-part="toast"><div data-toast-root="tpl">' +
        '<div data-toast-title="tpl">Note</div><div data-toast-description="tpl"></div>' +
        '<button data-toast-close-trigger="tpl">×</button></div></template>' +
        '<template data-toaster-template="t" data-template-part="toast" data-when-type="error"><div data-toast-root="tpl" class="error">' +
        '<div data-toast-title="tpl"></div></div></template></div>';
    mountAll('toaster', ({ props }) => new Toaster(props).init());
    return getInstance<Toaster>('toaster', 't')!;
}
const toasts = () =>
    [...document.querySelectorAll<HTMLElement>('[data-toaster-root] > [data-toast-root]')].map(
        el => [
            el.className,
            el.querySelector('[data-toast-title]')!.textContent,
            el.querySelector<HTMLElement>('[data-toast-description]')?.hidden ?? null,
        ]
    );
function renderUpload() {
    document.body.innerHTML =
        block({ fileUpload: { f: { props: { id: 'f', accept: 'image/*', maxFiles: 3 } } } }) +
        '<div data-file-upload-root="f"><input data-file-upload-hidden-input="f">' +
        '<ul data-file-upload-item-group="f" data-type="accepted"><li data-file-upload-empty-state="f">No files</li>' +
        '<template data-file-upload-template="f" data-template-part="item"><li data-file-upload-item="f">' +
        '<span data-file-upload-item-name="f"></span><span data-file-upload-item-size-text="f"></span>' +
        '<div data-file-upload-item-preview="f" data-match="image/*"><img data-file-upload-item-preview-image="f"></div>' +
        '<div data-file-upload-item-preview="f"><span data-file-upload-item-preview-fallback="f"></span></div>' +
        '</li></template></ul>' +
        '<ul data-file-upload-item-group="f" data-type="rejected">' +
        '<template data-file-upload-template="f" data-template-part="item"><li data-file-upload-item="f">' +
        '<span data-file-upload-item-name="f"></span><span data-file-upload-item-error="f"></span></li></template></ul></div>';
    mountAll('fileUpload', ({ props }) => new FileUpload(props).init());
    return getInstance<FileUpload>('fileUpload', 'f')!;
}
const itemsOf = (type: string) =>
    [
        ...document.querySelectorAll<HTMLElement>(`[data-type="${type}"] [data-file-upload-item]`),
    ].map(el => el.dataset.value);

describe('Pagination with templates', () => {
    it('follows the pages Zag shows, an item keeps its element while its page is shown', async () => {
        const collector = createCollector();
        const p = Pagination.ssr(collector, { id: 'p', count: 100, pageSize: 10 });
        const list =
            `<ul>${[1, 2, 3, 4, 5].map(value => `<li><button${attrs(p.item({ type: 'page', value }))}>${value}</button></li>`).join('')}` +
            `<li><span${attrs(p.ellipsis({ index: 5 }))}>…</span></li>` +
            `<li><button${attrs(p.item({ type: 'page', value: 10 }))}>10</button></li>` +
            `<template${attrs(p.template('item'))}><li><button${attrs(p.part('item'))}></button></li></template>` +
            `<template${attrs(p.template('ellipsis'))}><li><span${attrs(p.part('ellipsis'))}>…</span></li></template></ul>`;
        document.body.innerHTML = collector.toScript() + `<nav${attrs(p.root())}>${list}</nav>`;
        mountAll('pagination', ({ props }) => new Pagination(props).init());
        expect(shown()).toEqual(['1', '2', '3', '4', '5', '…', '10']);
        const five = document.querySelector('[data-pagination-item][data-value="5"]');

        getInstance<Pagination>('pagination', 'p')!.api.setPage(6);
        await tick();
        expect(shown()).toEqual(['1', '…', '5', '6', '7', '…', '10']);
        expect(document.querySelector('[data-pagination-item][data-value="5"]')).toBe(five);
        expect(
            document
                .querySelector('[data-pagination-item][data-value="6"]')!
                .getAttribute('aria-current')
        ).toBe('page');
    });
});

it('the links of a Pagination take their href from pageUrls', () => {
    const p = Pagination.ssr(createCollector(), {
        count: 20,
        pageSize: 10,
        type: 'link',
        pageUrls: { 1: '/news', 2: '/news?page=2' },
    });
    expect(p.item({ type: 'page', value: 2 }).href).toBe('/news?page=2');
});

describe('Toaster', () => {
    // Zag's timers compare the time of a frame with performance.now(), which jsdom counts from
    // another origin
    beforeEach(() => {
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
            setTimeout(() => callback(performance.now()), 16)
        );
        vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id));
    });
    it('clones the template of the type of a toast, else the one without, newest first', async () => {
        const { store } = renderToaster();
        store.create({ title: 'Saved', type: 'success' });
        await tick();
        store.create({ title: 'Failed', type: 'error' });
        await tick();
        expect(toasts()).toEqual([
            ['error', 'Failed', null],
            ['', 'Saved', true],
        ]);
        // its parts carry the id of the toast, not the one of the template
        const root = document.querySelector('[data-toaster-root] > [data-toast-root]')!;
        expect(root.getAttribute('data-toast-root')).not.toBe('tpl');
    });

    it('shows what the template put into a part while the toast has no text for it', async () => {
        const { store } = renderToaster();
        const id = store.create({ title: 'Saved', description: 'Body' });
        await frames();
        expect(toasts()).toEqual([['', 'Saved', false]]);

        // also after it had a text of its own
        store.update(id, { title: '' });
        await frames();
        expect(toasts()).toEqual([['', 'Note', false]]);
    });

    it('removes a dismissed toast', async () => {
        const { store } = renderToaster();
        const id = store.create({ title: 'Bye' });
        await tick();
        store.dismiss(id);
        await frames();
        expect(toasts()).toEqual([]);
    });
});

describe('FileUpload', () => {
    it('renders a file from the template of its group, the preview that fits it', async () => {
        vi.stubGlobal(
            'URL',
            Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
        );
        const upload = renderUpload();
        const empty = document.querySelector<HTMLElement>('[data-file-upload-empty-state]')!;
        expect(empty.hidden).toBe(false);

        upload.api.setFiles([
            new File(['png'], 'a.png', { type: 'image/png' }),
            new File(['%pdf'], 'b.pdf', { type: 'application/pdf' }),
        ]);
        await tick();
        expect(itemsOf('accepted')).toEqual(['a.png-3']);
        expect(itemsOf('rejected')).toEqual(['b.pdf-4']);
        expect(empty.hidden).toBe(true);

        const accepted = document.querySelector('[data-type="accepted"] [data-file-upload-item]')!;
        expect(accepted.querySelector('[data-file-upload-item-name]')!.textContent).toBe('a.png');
        expect(accepted.querySelectorAll('[data-file-upload-item-preview]')).toHaveLength(1);
        expect(accepted.querySelector('img')!.getAttribute('src')).toBe('blob:x');
        const rejected = document.querySelector('[data-type="rejected"] [data-file-upload-item]')!;
        expect(rejected.querySelector('[data-file-upload-item-error]')!.textContent).toBe(
            'FILE_INVALID_TYPE'
        );

        upload.api.clearFiles();
        await tick();
        expect([itemsOf('accepted'), itemsOf('rejected'), empty.hidden]).toEqual([[], [], false]);
    });
});

it('puts the flat items of a Select into groups cloned from its template, as the collection groups them', async () => {
    const props = {
        id: 's',
        collection: {
            items: [
                { value: 'astro', label: 'Astro', language: 'JS' },
                { value: 'rails', label: 'Rails', language: 'Ruby' },
                { value: 'laravel', label: 'Laravel', language: 'PHP' },
                { value: 'symfony', label: 'Symfony', language: 'PHP' },
            ],
            groupByKey: 'language',
            groupSort: 'asc' as const,
        },
    };
    document.head.innerHTML =
        '<script type="application/json" data-vanilla-primitives>' +
        JSON.stringify({ components: { select: { s: { props } } } }) +
        '</script>';
    document.body.innerHTML = `
        <div data-select-root="s"><div data-select-content="s"><div data-select-list="s">
            ${props.collection.items.map(item => `<div data-select-item="s" data-value="${item.value}">${item.label}</div>`).join('')}
            <template data-select-template="s" data-template-part="itemGroup"><div data-select-item-group="s"><div data-select-item-group-label="s"></div></div></template>
        </div></div></div>`;
    const items = [...document.querySelectorAll('[data-select-item]')];
    const groups = () =>
        [...document.querySelectorAll('[data-select-item-group]')].map(
            group =>
                `${group.querySelector('[data-select-item-group-label]')!.textContent}: ${[...group.querySelectorAll('[data-select-item]')].map(item => item.getAttribute('data-value')).join(' ')}`
        );
    new Select(props).init();
    await Promise.resolve();
    expect(groups()).toEqual(['JS: astro', 'PHP: laravel symfony', 'Ruby: rails']);
    // the same item elements, moved
    expect(items.every(item => item.isConnected)).toBe(true);
});

it("gives a Toolbar's link and input their own getters: they share Zag's item part", async () => {
    const { Toolbar } = await import('../src/components/toolbar/toolbar');
    document.head.innerHTML = block({ toolbar: { t: { props: { id: 't' } } } });
    document.body.innerHTML =
        '<div data-toolbar-root="t"><button data-toolbar-item="t" data-value="bold"></button>' +
        '<a data-toolbar-item="t" data-value="docs" href="#"></a><input data-toolbar-item="t" data-value="q"></div>';
    mountAll('toolbar', ({ props }) => new Toolbar(props).init());
    const [button, link, input] = document.querySelectorAll('[data-toolbar-item]');
    expect([button, link, input].map(el => [el.id, el.getAttribute('type')])).toEqual([
        ['toolbar:t:item:bold', 'button'],
        ['toolbar:t:item:docs', null],
        ['toolbar:t:item:q', null],
    ]);
});
