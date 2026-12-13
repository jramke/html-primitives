import { afterEach, expect, it, vi } from 'vitest';
import { store } from '../src/core/store';
import { tabs } from '../src/paint';
import { startPainting } from '../src/paint/runtime';
import { resetPage } from './helpers';

// startPainting() follows the document for the rest of the file: one painter per file
afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const tick = () => new Promise(resolve => setTimeout(resolve));
const block =
    '<script type="application/json" data-vanilla-primitives>' +
    '{"components":{"tabs":{"t":{"props":{"id":"t","defaultValue":"a"}}}}}</script>';
const panel = (value: string) => `<div data-tabs-content="t" data-value="${value}">${value}</div>`;

it('measures what only the browser knows once per frame, and leaves a mounted instance alone', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    const browser = vi.fn<NonNullable<typeof tabs.browser>>();
    document.head.innerHTML = block;
    startPainting({ tabs: { ...tabs, browser } });
    document.body.insertAdjacentHTML('beforeend', panel('a'));
    await tick();
    document.body.insertAdjacentHTML('beforeend', panel('b'));
    await tick();
    expect(browser).not.toHaveBeenCalled();
    await new Promise(resolve => requestAnimationFrame(resolve));
    // two batches, one frame
    expect(browser).toHaveBeenCalledOnce();

    // mounted: the component measures for itself
    store().instances.tabs = { t: {} as any };
    document.body.insertAdjacentHTML('beforeend', panel('c'));
    await tick();
    await new Promise(resolve => requestAnimationFrame(resolve));
    expect(browser).toHaveBeenCalledOnce();
    delete store().instances.tabs;
});
