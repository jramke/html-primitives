import { afterEach, expect, it } from 'vitest';
import { repeat } from '../src';
import { fitsCondition, repeatParts } from '../src/core/repeat';
import { resetPage } from './helpers';

afterEach(resetPage);

const host = { componentName: 'demo', id: 'd' };
const list = (html: string) => {
    document.body.innerHTML = `<ul data-demo-list="d">${html}</ul>`;
    return document.querySelector('ul')!;
};
const template = (part: string, inner: string, when = '') =>
    `<template data-demo-template="d" data-template-part="${part}" ${when}>${inner}</template>`;
const texts = () => [...document.querySelectorAll('li:not([hidden])')].map(li => li.textContent);

it('keeps the elements there by key, clones the missing ones, removes the rest, keeps the focus', () => {
    const ul = list(
        `<li><button data-demo-item="d" data-value="b">b</button></li>` +
            template('item', '<li><button data-demo-item="d"></button></li>')
    );
    const b = document.querySelector('button')!;
    b.focus();
    repeatParts(
        ul,
        ['a', 'b', 'c'].map(value => ({ part: 'item', value, text: value })),
        host
    );
    expect(texts()).toEqual(['a', 'b', 'c']);
    expect(document.querySelector('[data-value="b"]')).toBe(b);
    expect(document.activeElement).toBe(b);

    repeatParts(ul, [{ part: 'item', value: 'c', text: 'c' }], host);
    expect(texts()).toEqual(['c']);
    expect(ul.querySelectorAll('li')).toHaveLength(1);
});

it('hides what the server rendered when no template could make it again', () => {
    const ul = list(
        `<li data-demo-item="d" data-value="a">a</li><li data-demo-item="d" data-value="b">b</li>`
    );
    repeatParts(ul, [{ part: 'item', value: 'b' }], host);
    expect(texts()).toEqual(['b']);
    expect(ul.querySelector('[data-value="a"]')!.hasAttribute('hidden')).toBe(true);
    repeatParts(
        ul,
        [
            { part: 'item', value: 'a' },
            { part: 'item', value: 'b' },
        ],
        host
    );
    expect(texts()).toEqual(['a', 'b']);
});

it('picks the template whose condition fits the arguments of the entry, the most specific one', () => {
    const ul = list(
        template('item', '<li data-demo-item="d">plain</li>') +
            template('item', '<li data-demo-item="d">error</li>', 'data-when-type="error"') +
            template(
                'item',
                '<li data-demo-item="d">featured error</li>',
                'data-when-type="error" data-when-featured="true"'
            )
    );
    repeatParts(
        ul,
        [
            { part: 'item', value: '1', args: { type: 'info' } },
            { part: 'item', value: '2', args: { type: 'error' } },
            { part: 'item', value: '3', args: { item: { type: 'error', featured: true } } },
        ],
        host
    );
    expect(texts()).toEqual(['plain', 'error', 'featured error']);
});

it('compares a condition with a sign: numbers as numbers, the rest as text', () => {
    const ul = list(
        template('row', '<li data-demo-row="d">first</li>', 'data-when-index="0"') +
            template('row', '<li data-demo-row="d">rest</li>', 'data-when-index="!=0"') +
            template(
                'row',
                '<li data-demo-row="d">late</li>',
                'data-when-index=">=10" data-when-day="<2026-06-01"'
            )
    );
    repeatParts(
        ul,
        [0, 2, 10, 11].map(index => ({
            part: 'row',
            index,
            args: { index, day: index === 11 ? '2026-07-01' : '2026-01-01' },
        })),
        host
    );
    // 10 >= 10 as a number ("10" < "2" as text), 11 is in July, after the date
    expect(texts()).toEqual(['first', 'rest', 'late', 'rest']);
    expect([
        fitsCondition(undefined, '!=0'),
        fitsCondition(undefined, '0'),
        fitsCondition('<b>', '=<b>'),
        fitsCondition(3, '<=3'),
        fitsCondition('', '<1'),
    ]).toEqual([true, false, true, true, true]);
});

it('moves items rendered flat into the groups it clones for them', () => {
    const ul = list(
        `<li data-demo-item="d" data-value="astro">Astro</li><li data-demo-item="d" data-value="rails">Rails</li>` +
            `<li data-demo-item="d" data-value="laravel">Laravel</li>` +
            template('group', '<li data-demo-group="d"><span data-demo-label="d"></span></li>')
    );
    const astro = ul.querySelector('[data-value="astro"]');
    const groups = [
        ['JS', ['astro']],
        ['PHP', ['laravel']],
        ['Ruby', ['rails']],
    ] as const;
    repeatParts(
        ul,
        groups.map(([group, values]) => ({
            part: 'group',
            value: group,
            children: values.map(value => ({ part: 'item', value })),
        })),
        host
    );
    const shape = [...ul.querySelectorAll('[data-demo-group]')].map(
        group =>
            `${group.getAttribute('data-value')}: ${[...group.querySelectorAll('[data-demo-item]')].map(item => item.getAttribute('data-value')).join(' ')}`
    );
    expect(shape).toEqual(['JS: astro', 'PHP: laravel', 'Ruby: rails']);
    expect(ul.querySelector('[data-value="astro"]')).toBe(astro);
});

it('keeps one element per entry when two entries have the same key', () => {
    const ul = list(template('item', '<li data-demo-item="d"></li>'));
    const entries = ['a', 'a', 'b'].map(value => ({ part: 'item', value, text: value }));
    const first = repeatParts(ul, entries, host);
    expect(repeatParts(ul, entries, host)).toEqual(first);
    expect(texts()).toEqual(['a', 'a', 'b']);
    repeatParts(ul, entries.slice(1), host);
    expect(texts()).toEqual(['a', 'b']);
});

it('keeps the rows of a list of your own, keyed by index, and their focus', () => {
    document.head.innerHTML =
        '<script type="application/json" data-croquis>{"components":{"demo":{"d":{"props":{"id":"d"}}}}}</script>';
    const ul = list(template('row', '<li data-demo-row="d"><input></li>'));
    const entries = [0, 1].map(index => ({ part: 'row', index }));
    const [row] = repeat(ul, entries, host);
    row.querySelector('input')!.focus();
    expect(repeat(ul, entries, host)[0]).toBe(row);
    expect(document.activeElement).toBe(row.querySelector('input'));
});
