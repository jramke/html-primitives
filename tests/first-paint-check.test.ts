import { afterEach, expect, it, vi } from 'vitest';
import { debug, mountAll, type Component, type ComponentClass } from '../src';
import { Popover } from '../src/components/popover/popover';
import { Tabs } from '../src/components/tabs/tabs';
import { snapshotParts, warnAboutChangedParts } from '../src/core/first-paint-check';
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

// A browser renders what Zag finds out in the first frame before the check runs, jsdom only after it:
// compares once more when that is done.
const warningsOnceSettled = async (name: string, id: string, Ctor: ComponentClass<Component>) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    debug();
    const before = snapshotParts(name, id);
    mountAll(name, ({ props }) => new Ctor(props).init());
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve)));
    warnAboutChangedParts(name, id, before);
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

it('stays quiet about the tab stop of a panel with a link in it', async () => {
    const [root, list, trigger, content] = renderOnServer(
        Tabs,
        { id: 't', defaultValue: 'a' },
        {
            root: [undefined],
            list: [undefined],
            trigger: [{ value: 'a' }],
            content: [{ value: 'a' }],
        }
    );
    root.el.append(list.el, content.el);
    list.el.append(trigger.el);
    content.el.innerHTML = '<a href="/">Terms</a>';
    // jsdom has no layout, and Zag only counts what is visible
    content.el.querySelector('a')!.getClientRects = () => [{}] as unknown as DOMRectList;
    expect(content.el.getAttribute('tabindex')).toBe('0');

    const warn = await warningsOnceSettled('tabs', 't', Tabs);
    expect(content.el.hasAttribute('tabindex')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
});

it('stays quiet about the arrow of a closed popover with a viewport', async () => {
    const [content, viewport, arrow] = renderOnServer(
        Popover,
        { id: 'p' },
        {
            content: [undefined],
            viewport: [undefined],
            arrow: [undefined],
        }
    );
    content.el.append(viewport.el, arrow.el);
    expect(arrow.el.hidden).toBe(false);

    const warn = await warningsOnceSettled('popover', 'p', Popover);
    expect(arrow.el.hidden).toBe(true);
    expect(warn).not.toHaveBeenCalled();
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
