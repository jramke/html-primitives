import { afterEach, describe, expect, it } from 'vitest';
import * as scrollArea from '@zag-js/scroll-area';
import { defineComponent, getInstance, mountAll } from '../src';
import { Accordion } from '../src/accordion';
import { Popover } from '../src/popover';
import { Tabs } from '../src/tabs';
import { createCollector } from '../src/ssr';
import { resetPage } from './helpers';

afterEach(resetPage);

const tick = () => new Promise(resolve => setTimeout(resolve));

describe('a part without a key of its own', () => {
    it('takes it from the closest part of its instance around it, items included', () => {
        const collector = createCollector();
        const accordion = Accordion.ssr(collector, { id: 'faq', defaultValue: ['one'] });
        accordion.item({ value: 'two', disabled: true });
        // hand-written: only the items carry their value
        document.body.innerHTML =
            collector.toScript() +
            '<div data-accordion-root="faq">' +
            '<div data-accordion-item="faq" data-value="one"><button data-accordion-item-trigger="faq">One</button></div>' +
            '<div data-accordion-item="faq" data-value="two"><button data-accordion-item-trigger="faq">Two</button></div>' +
            '</div>';
        mountAll('accordion', ({ props }) => new Accordion(props).init());

        const [one, two] = document.querySelectorAll('[data-accordion-item-trigger]');
        expect(one.id).toBe('faq:trigger:one');
        expect(one.getAttribute('aria-expanded')).toBe('true');
        expect(two.id).toBe('faq:trigger:two');
        expect(two.hasAttribute('disabled')).toBe(true);
    });

    it('takes nothing from a part of another component around it', async () => {
        const collector = createCollector();
        Accordion.ssr(collector, { id: 'faq' });
        Tabs.ssr(collector, { id: 't', defaultValue: 'a' });
        document.body.innerHTML =
            collector.toScript() +
            '<div data-accordion-item="faq" data-value="one">' +
            '<button data-accordion-item-trigger="faq">One</button>' +
            '<div data-tabs-root="t"><button data-tabs-trigger="t">no value</button></div>' +
            '</div>';
        mountAll('accordion', ({ props }) => new Accordion(props).init());
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        await tick();

        // a positive control: the accordion's own trigger inherits from the same item
        expect(document.querySelector('[data-accordion-item-trigger]')!.id).toBe('faq:trigger:one');
        expect(document.querySelector('[data-tabs-trigger]')!.id).not.toContain('one');
        expect(getInstance<Tabs>('tabs', 't')!.api.value).toBe('a');
    });

    it('of a Popover title is the value of its content', () => {
        const collector = createCollector();
        Popover.ssr(collector, { id: 'p' });
        document.body.innerHTML =
            collector.toScript() +
            '<div data-popover-content="p" data-value="b"><h2 data-popover-title="p">Title</h2></div>';
        mountAll('popover', ({ props }) => new Popover(props).init());
        expect(document.querySelector('[data-popover-title]')!.id).toBe('p:title:b');
    });
});

it('declared keys are typed by the arguments of the getter', () => {
    // @ts-expect-error: getScrollbarProps() has no argument `orientatoin`
    defineComponent('scrollArea', scrollArea, { keys: { scrollbar: ['orientatoin'] } });
    // @ts-expect-error: the api has no part `scrolbar`
    defineComponent('scrollArea', scrollArea, { keys: { scrolbar: ['orientation'] } });
    expect(
        defineComponent('scrollArea', scrollArea, { keys: { scrollbar: ['orientation'] } }).keys
    ).toEqual({ scrollbar: ['orientation'] });
});
