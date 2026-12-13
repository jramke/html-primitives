import { afterEach, expect, it } from 'vitest';
import { getInstance, mountAll } from '../src';
import { ColorPicker } from '../src/components/color-picker/color-picker';
import { QrCode } from '../src/components/qr-code/qr-code';
import { TagsInput } from '../src/components/tags-input/tags-input';
import { createCollector } from '../src/ssr';
import { resetPage } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));
const block = (components: Record<string, unknown>) =>
    `<script type="application/json" data-vanilla-primitives>${JSON.stringify({ components })}</script>`;

it('adds a tag from the template of the item, keeps the tags there, removes a deleted one', async () => {
    document.head.innerHTML = block({
        tagsInput: { t: { props: { id: 't', defaultValue: ['vue', 'astro'] } } },
    });
    const tag = (value = '') =>
        `<span data-tags-input-item="t"${value ? ` data-value="${value}"` : ''}><span data-tags-input-item-preview="t"><span data-tags-input-item-text="t">${value}</span><button data-tags-input-item-delete-trigger="t">×</button></span><input data-tags-input-item-input="t"></span>`;
    document.body.innerHTML =
        `<div data-tags-input-root="t"><div data-tags-input-control="t">${tag('vue')}${tag('astro')}` +
        `<template data-tags-input-template="t" data-template-part="item">${tag()}</template>` +
        '<input data-tags-input-input="t"></div></div>';
    mountAll('tagsInput', ({ props }) => new TagsInput(props).init());
    const vue = document.querySelector('[data-tags-input-item][data-value="vue"]');
    const tags = () =>
        [...document.querySelectorAll('[data-tags-input-control] > [data-tags-input-item]')].map(
            el => el.querySelector('[data-tags-input-item-text]')!.textContent
        );

    getInstance<TagsInput>('tagsInput', 't')!.api.addValue('php');
    await tick();
    expect(tags()).toEqual(['vue', 'astro', 'php']);
    // the new tag sits before the input, its parts get the arguments of its entry
    const php = document.querySelector('[data-tags-input-item][data-value="php"]')!;
    expect(php.nextElementSibling?.tagName).toBe('TEMPLATE');
    expect(
        php.querySelector('[data-tags-input-item-delete-trigger]')!.getAttribute('aria-label')
    ).toContain('php');

    // the delete trigger sits in the preview, which Zag keys with the value of the tag too
    (
        document.querySelector(
            '[data-value="astro"] [data-tags-input-item-delete-trigger]'
        ) as HTMLElement
    ).click();
    await tick();
    expect(tags()).toEqual(['vue', 'php']);
    expect(document.querySelector('[data-tags-input-item][data-value="vue"]')).toBe(vue);
});

it('takes a color as a string, on the server and in the browser', () => {
    const picker = ColorPicker.ssr(createCollector(), { id: 'c', defaultValue: '#3b82f6' });
    expect(picker.api.valueAsString).toBe('rgba(59, 130, 246, 1)');
    document.head.innerHTML = block({
        colorPicker: {
            c: { props: { id: 'c', defaultValue: 'hsl(0, 100%, 50%)', format: 'hsla' } },
        },
    });
    document.body.innerHTML =
        '<div data-color-picker-root="c"><input data-color-picker-hidden-input="c"></div>';
    mountAll('colorPicker', ({ props }) => new ColorPicker(props).init());
    expect(getInstance<ColorPicker>('colorPicker', 'c')!.api.valueAsString).toBe(
        'hsla(0, 100%, 50%, 1)'
    );
});

it('writes the pattern of a QR code on the server', () => {
    const qr = QrCode.ssr(createCollector(), { id: 'q', value: 'https://example.com' });
    expect(qr.pattern()).toMatchObject({ d: expect.stringMatching(/^M\d/) });
});
