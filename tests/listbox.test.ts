import { afterEach, expect, it } from 'vitest';
import { getInstance, mountAll } from '../src';
import { GridList } from '../src/components/gridlist/gridlist';
import { Listbox } from '../src/components/listbox/listbox';
import { resetPage } from './helpers';

afterEach(resetPage);

const items = [
    { value: 'astro', label: 'Astro', language: 'JS' },
    { value: 'rails', label: 'Rails', language: 'Ruby' },
    { value: 'laravel', label: 'Laravel', language: 'PHP' },
];

it.each([
    ['listbox', Listbox],
    ['gridlist', GridList],
] as const)(
    '%s selects an item by click, groups its items as the collection does',
    async (name, Class) => {
        const kebab = name;
        const props = {
            id: 'l',
            collection: { items, groupByKey: 'language' },
            defaultValue: ['rails'],
            selectionMode: 'single',
        };
        document.head.innerHTML = `<script type="application/json" data-vanilla-primitives>${JSON.stringify({ components: { [name]: { l: { props } } } })}</script>`;
        document.body.innerHTML =
            `<div data-${kebab}-root="l"><div data-${kebab}-content="l">` +
            items
                .map(
                    item =>
                        `<div data-${kebab}-item="l" data-value="${item.value}">${item.label}</div>`
                )
                .join('') +
            `<template data-${kebab}-template="l" data-template-part="itemGroup"><div data-${kebab}-item-group="l"><div data-${kebab}-item-group-label="l"></div></div></template>` +
            '</div></div>';
        mountAll(name, ({ props }) => new (Class as any)(props).init());
        const item = (value: string) =>
            document.querySelector(`[data-${kebab}-item][data-value="${value}"]`)!;
        expect(item('rails').getAttribute('aria-selected')).toBe('true');
        expect(
            [...document.querySelectorAll(`[data-${kebab}-item-group]`)].map(
                group => group.textContent
            )
        ).toEqual(['JSAstro', 'RubyRails', 'PHPLaravel']);

        (item('astro') as HTMLElement).click();
        await new Promise(resolve => setTimeout(resolve));
        expect(getInstance<any>(name, 'l')!.api.value).toEqual(['astro']);
        expect(item('astro').getAttribute('aria-selected')).toBe('true');
    }
);
