import { afterEach, expect, it, vi } from 'vitest';
import { debug, mountAll } from '../src';
import { Tabs } from '../src/components/tabs/tabs';
import { renderOnServer, resetPage } from './helpers';

afterEach(() => {
    vi.restoreAllMocks();
    resetPage();
});

const page = (defaultValue: string) => {
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
        `{"components":{"tabs":{"t":{"props":{"id":"t","defaultValue":"${defaultValue}"}}}}}</script>`;
    document.body.innerHTML = `
        <div data-tabs-root="t">
            <div data-tabs-list="t">
                <button data-tabs-trigger="t" data-value="a">A</button>
                <button data-tabs-trigger="t" data-value="b">B</button>
            </div>
            <div data-tabs-content="t" data-value="a">A</div>
            <div data-tabs-content="t" data-value="b">B</div>
        </div>`;
};

// the check runs in the next frame, once Zag's deferred first updates ran
const mount = async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    debug();
    mountAll('tabs', ({ props }) => new Tabs(props).init());
    await new Promise(resolve => requestAnimationFrame(resolve));
    return warn;
};

it('warns in debug mode when mounting changes how a part looks', async () => {
    page('a');
    const warn = await mount();
    expect(warn).toHaveBeenCalledOnce();
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('tabs "t"');
    expect(message).toContain('[data-tabs-content] hidden: (none) → ""');
});

it('stays quiet when the template wrote what is on and what is hidden, not what is off', async () => {
    page('a');
    document
        .querySelector('[data-tabs-trigger][data-value="a"]')!
        .setAttribute('aria-selected', 'true');
    document
        .querySelector('[data-tabs-trigger][data-value="a"]')!
        .setAttribute('data-selected', '');
    document
        .querySelector('[data-tabs-content][data-value="a"]')!
        .setAttribute('data-selected', '');
    document.querySelector('[data-tabs-content][data-value="b"]')!.setAttribute('hidden', '');
    expect(await mount()).not.toHaveBeenCalled();
});

it('stays quiet for an instance the server getters rendered', async () => {
    const values = [{ value: 'a' }, { value: 'b' }];
    renderOnServer(Tabs, { id: 't', defaultValue: 'a' }, { trigger: values, content: values });
    expect(await mount()).not.toHaveBeenCalled();
});

it('warns in debug mode about a template no entry can use, and not about a usable one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.head.innerHTML =
        '<script type="application/json" data-html-primitives>' +
        '{"components":{"pagination":{"p":{"props":{"id":"p","count":30}}}}}</script>';
    const template = (when: string, inner: string) =>
        `<template data-pagination-template="p" data-template-part="item"${when}>${inner}</template>`;
    document.body.innerHTML =
        template('', '<a data-pagination-item="p"></a>') +
        template(' data-when-type="page"', '<a data-pagination-item="p"></a>') +
        template(' data-when-type="page"', '<a data-pagination-item="p"></a>') +
        template(' data-when-type="ellipsis"', '<span data-pagination-ellipsis="p"></span>');
    debug();
    mountAll('pagination', () => undefined);
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0][0]).split('\n').slice(1)).toEqual([
        "  template('item', { type=page }) comes twice: the second is never used",
        "  template('item', { type=ellipsis }) has no element of the item part in it",
    ]);
});
