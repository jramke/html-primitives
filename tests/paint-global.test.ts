import { afterEach, expect, it, vi } from 'vitest';
import { addPaint, installPainting } from '../src/paint/global';
import { tabs } from '../src/paint';
import { resetPage } from './helpers';

afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const tick = () => new Promise(resolve => setTimeout(resolve));
const block =
    '<script type="application/json" data-vanilla-primitives>' +
    '{"components":{"tabs":{"t":{"props":{"id":"t","defaultValue":"a"}}}}}</script>';
const panel = (value: string) => `<div data-tabs-content="t" data-value="${value}">${value}</div>`;
const hidden = (value: string) =>
    document.querySelector<HTMLElement>(`[data-tabs-content][data-value="${value}"]`)!.hidden;

it('paints markup the parser reached before the snippet, and markup that comes after it', async () => {
    // still parsing, as while the head runs
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    document.head.innerHTML = block;
    document.body.innerHTML = panel('b');
    installPainting();

    addPaint('tabs', tabs);
    expect(hidden('b')).toBe(true);

    document.body.insertAdjacentHTML('beforeend', panel('a') + panel('c'));
    await tick();
    expect([hidden('a'), hidden('c')]).toEqual([false, true]);
});

it('warns about a snippet that runs before the runtime', () => {
    delete window.vanillaPrimitivesPaint;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    addPaint('tabs', tabs);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('runtime'));
});
