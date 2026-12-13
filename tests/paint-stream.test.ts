import { afterEach, expect, it, vi } from 'vitest';
import { tabs } from '../src/paint';
import { startPainting } from '../src/paint/runtime';
import { resetPage } from './helpers';

// startPainting() follows the document for the rest of the file: one painter per file
afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const tick = () => new Promise(resolve => setTimeout(resolve));
const panel = (value: string) => `<div data-tabs-content="t" data-value="${value}">${value}</div>`;
const hidden = (value: string) =>
    document.querySelector<HTMLElement>(`[data-tabs-content][data-value="${value}"]`)!.hidden;

it('reads a block whose text arrived in pieces, as when the server flushed in between', async () => {
    vi.spyOn(document, 'readyState', 'get').mockReturnValue('loading');
    startPainting({ tabs });
    // the parser adds the element, then its text in two chunks
    const script = document.createElement('script');
    script.type = 'application/json';
    script.setAttribute('data-vanilla-primitives', '');
    script.append('{"components":{"tabs":{"t":');
    document.head.append(script);
    await tick();
    script.append('{"props":{"id":"t","defaultValue":"a"}}}}}');
    await tick();
    document.body.insertAdjacentHTML('beforeend', panel('a') + panel('b'));
    await tick();
    expect([hidden('a'), hidden('b')]).toEqual([false, true]);
});
