// What the measuring script writes before a component mounts is what the component writes: mounting
// moves nothing. jsdom has no layout, so an element gets its box from `data-box="x y width height"`.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountAll } from '../src';
import { Avatar } from '../src/components/avatar/avatar';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { Marquee } from '../src/components/marquee/marquee';
import { RadioGroup } from '../src/components/radio-group/radio-group';
import { Slider } from '../src/components/slider/slider';
import { Tabs } from '../src/components/tabs/tabs';
import { measurePage } from '../src/measure/page';
import { resetPage } from './helpers';

const BOX = {
    offsetLeft: 0,
    offsetTop: 1,
    offsetWidth: 2,
    offsetHeight: 3,
    clientWidth: 2,
    clientHeight: 3,
};
const originals = Object.fromEntries(
    [...Object.keys(BOX), 'offsetParent'].map(name => [
        name,
        Object.getOwnPropertyDescriptor(HTMLElement.prototype, name),
    ])
);

beforeEach(() => {
    for (const [name, index] of Object.entries(BOX)) {
        Object.defineProperty(HTMLElement.prototype, name, {
            configurable: true,
            get(this: HTMLElement) {
                return Number(this.dataset.box?.split(' ')[index] ?? 0);
            },
        });
    }
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
        configurable: true,
        get(this: HTMLElement) {
            return this.parentElement?.closest('[data-tabs-list], [data-radio-group-root]') ?? null;
        },
    });
});
afterEach(() => {
    for (const [name, descriptor] of Object.entries(originals)) {
        if (descriptor) Object.defineProperty(HTMLElement.prototype, name, descriptor);
        else delete (HTMLElement.prototype as any)[name];
    }
    vi.restoreAllMocks();
    resetPage();
});

const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
const block = (components: Record<string, Record<string, object>>) =>
    `<script type="application/json" data-html-primitives>${JSON.stringify({ components })}</script>`;
const page = (name: string, props: object, body: string, entry: object = {}) => {
    document.head.innerHTML = block({ [name]: { x: { props: { id: 'x', ...props }, ...entry } } });
    document.body.innerHTML = body;
};
const styleOf = (selector: string, names: string[]) =>
    [...document.querySelectorAll<HTMLElement>(selector)].map(el =>
        names.map(name => el.style.getPropertyValue(name))
    );

const RECT = ['--left', '--top', '--width', '--height'];
const tabs = `<div data-tabs-root="x"><div data-tabs-list="x">
    <button data-tabs-trigger="x" data-value="a" data-box="0 0 40 30"></button>
    <button data-tabs-trigger="x" data-value="b" data-box="48 0 64 30"></button>
    <span data-tabs-indicator="x" hidden></span></div></div>`;

describe('what the component writes once it mounts', () => {
    it('Tabs: the indicator over the selected trigger', async () => {
        page('tabs', { defaultValue: 'b' }, tabs);
        measurePage();
        const indicator = document.querySelector<HTMLElement>('[data-tabs-indicator]')!;
        const measured = styleOf('[data-tabs-indicator]', RECT);
        expect(indicator.hidden).toBe(false);
        expect(measured).toEqual([['48px', '0px', '64px', '30px']]);

        mountAll('tabs', ({ props }) => new Tabs(props).init());
        await frame();
        expect(indicator.hidden).toBe(false);
        expect(styleOf('[data-tabs-indicator]', RECT)).toEqual(measured);
    });

    it('Tabs: no indicator without a selected trigger', () => {
        page('tabs', {}, tabs);
        measurePage();
        expect(document.querySelector<HTMLElement>('[data-tabs-indicator]')!.hidden).toBe(true);
        expect(document.querySelectorAll('[data-indicator-pending]')).toHaveLength(2);
    });

    it('RadioGroup: the indicator over the checked item', async () => {
        page(
            'radioGroup',
            { defaultValue: 'b' },
            `<div data-radio-group-root="x"><span data-radio-group-indicator="x" hidden></span>
            <label data-radio-group-item="x" data-value="a" data-box="0 0 90 20"></label>
            <label data-radio-group-item="x" data-value="b" data-box="0 28 90 20"></label></div>`
        );
        measurePage();
        const measured = styleOf('[data-radio-group-indicator]', RECT);
        expect(measured).toEqual([['0px', '28px', '90px', '20px']]);
        mountAll('radioGroup', ({ props }) => new RadioGroup(props).init());
        await frame();
        expect(styleOf('[data-radio-group-indicator]', RECT)).toEqual(measured);
    });

    const thumb = (index: number) =>
        `<div data-slider-thumb="x" data-index="${index}" data-box="0 0 20 16"></div>`;
    it.each([
        { defaultValue: [40] },
        { defaultValue: [20, 80] },
        { defaultValue: [0], min: -50, max: 50, origin: 'center' },
        { defaultValue: [30], dir: 'rtl' },
        { defaultValue: [30], orientation: 'vertical' },
        { defaultValue: [30], thumbAlignment: 'center' },
        { defaultValue: [30], thumbSize: { width: 12, height: 12 } },
    ])('Slider %o: where the thumbs and the range sit', async props => {
        page(
            'slider',
            props,
            `<div data-slider-root="x"><div data-slider-control="x"><div data-slider-track="x">
            <div data-slider-range="x"></div></div>${props.defaultValue.map((_, i) => thumb(i)).join('')}</div></div>`
        );
        const styles = () => ({
            root: styleOf('[data-slider-root]', [
                '--slider-thumb-offset-0',
                '--slider-thumb-offset-1',
                '--slider-thumb-transform',
                '--slider-range-start',
                '--slider-range-end',
            ]),
            thumb: styleOf('[data-slider-thumb]', [
                'visibility',
                'position',
                'transform',
                'inset-inline-start',
                'bottom',
            ]),
            range: styleOf('[data-slider-range]', ['position', 'left', 'right', 'top', 'bottom']),
        });
        measurePage();
        const measured = styles();
        expect(measured.thumb[0][0]).toBe('visible');
        expect(measured.root[0][3]).not.toBe('');
        mountAll('slider', ({ props }) => new Slider(props).init());
        await frame();
        await frame();
        expect(styles()).toEqual(measured);
    });

    it('Marquee: the copies that fill the root', async () => {
        page(
            'marquee',
            { autoFill: true, speed: 50 },
            `<div data-marquee-root="x" data-box="0 0 1000 40"><div data-marquee-viewport="x">
            <div data-marquee-content="x" data-index="0" data-box="0 0 300 40"></div>
            <template data-marquee-template="x" data-template-part="content"><div data-marquee-content="x" data-box="0 0 300 40"></div></template>
            </div></div>`
        );
        const duration = () =>
            document
                .querySelector<HTMLElement>('[data-marquee-root]')!
                .style.getPropertyValue('--marquee-duration');
        measurePage();
        const copies = () => document.querySelectorAll('[data-marquee-content]').length;
        // four fill 1000 px, and one more to scroll in
        expect(copies()).toBe(5);
        const measured = duration();
        mountAll('marquee', ({ props }) => new Marquee(props).init());
        await frame();
        expect(copies()).toBe(5);
        expect(duration()).toBe(measured);
    });

    it('Avatar: the image once it loaded, the fallback until then', async () => {
        page(
            'avatar',
            {},
            '<div data-avatar-root="x"><img data-avatar-image="x" hidden><span data-avatar-fallback="x">JR</span></div>'
        );
        const image = document.querySelector('img')!;
        const shown = () => [image.hidden, document.querySelector('span')!.hidden];
        Object.defineProperty(image, 'complete', { configurable: true, value: false });
        const listen = vi.spyOn(image, 'addEventListener');
        // every frame while the page parses: the image is waited for once
        measurePage();
        measurePage();
        expect(shown()).toEqual([true, false]);
        expect(listen.mock.calls.filter(([type]) => type === 'load')).toHaveLength(1);

        Object.defineProperty(image, 'complete', { value: true });
        Object.defineProperty(image, 'naturalWidth', { value: 32 });
        Object.defineProperty(image, 'naturalHeight', { value: 32 });
        image.dispatchEvent(new Event('load'));
        expect(shown()).toEqual([false, true]);
        mountAll('avatar', ({ props }) => new Avatar(props).init());
        await frame();
        expect(shown()).toEqual([false, true]);
    });
});

describe('the days of an inline calendar', () => {
    const table = (_: unknown, offset: number) => `
        <table data-date-picker-table="x" data-view="day" data-offset="${offset}">
            <thead data-date-picker-table-head="x" data-view="day"><tr data-date-picker-table-row="x">
                <template data-date-picker-template="x" data-template-part="tableHeader"><th data-date-picker-table-header="x"></th></template>
            </tr></thead>
            <tbody data-date-picker-table-body="x" data-view="day">
                <template data-date-picker-template="x" data-template-part="tableRow"><tr data-date-picker-table-row="x">
                    <template data-date-picker-template="x" data-template-part="tableCell"><td data-date-picker-table-cell="x"><div data-date-picker-table-cell-trigger="x"></div></td></template>
                </tr></template>
            </tbody>
        </table>`;
    // what a stylesheet reads: the text and the bare attributes, not the labels and roles
    const days = () =>
        [
            ...document.querySelectorAll(
                'th, [data-date-picker-table-cell-trigger], [data-date-picker-range-text]'
            ),
        ].map(el => ({
            el,
            text: el.textContent,
            flags: el
                .getAttributeNames()
                .filter(name => name.startsWith('data-') && el.getAttribute(name) === '')
                .toSorted(),
        }));

    it.each([
        { defaultValue: ['2026-12-24'], locale: 'en-US' },
        { defaultValue: ['2026-02-10'], locale: 'de-DE', fixedWeeks: true, min: '2026-02-05' },
        { selectionMode: 'range', defaultValue: ['2026-03-04', '2026-03-12'], locale: 'en-GB' },
        {
            selectionMode: 'multiple',
            defaultValue: ['2026-05-01', '2026-05-09'],
            maxSelectedDates: 2,
            locale: 'ar-EG',
            numOfMonths: 2,
        },
        { outsideDaySelectable: true, locale: 'en-US' },
    ])('%o: the elements, texts and states the component keeps', async extra => {
        page(
            'datePicker',
            { inline: true, ...extra },
            `<div data-date-picker-root="x"><div data-date-picker-content="x"><div data-date-picker-view="x" data-view="day">
            <span data-date-picker-range-text="x"></span>${Array.from({ length: extra.numOfMonths ?? 1 }, table).join('')}</div></div></div>`
        );
        measurePage();
        const measured = days();
        expect(measured.length).toBeGreaterThan(30);
        mountAll('datePicker', ({ props }) => new DatePicker(props).init());
        await Promise.resolve();
        expect(days()).toEqual(measured);
    });

    it('leaves the rows of another table alone when one has no marked head', () => {
        const headless = table(0, 0).replace(/<thead[\s\S]*<\/thead>/, '');
        const other = '<table><tr data-date-picker-table-row="x"><th>Week</th></tr></table>';
        page('datePicker', { inline: true, defaultValue: ['2026-12-24'] }, other + headless);
        measurePage();
        expect(document.querySelectorAll('th')).toHaveLength(1);
        expect(document.querySelectorAll('td')).toHaveLength(35);
    });

    it('a popup builds its days when it mounts', () => {
        page('datePicker', {}, table(0, 0));
        measurePage();
        expect(document.querySelectorAll('td')).toHaveLength(0);
    });
});

describe('when it measures', () => {
    const hidden = () => document.querySelector<HTMLElement>('[data-tabs-indicator]')!.hidden;

    it('a block whose text arrives in pieces, once it is whole', () => {
        document.body.innerHTML = tabs;
        const script = document.createElement('script');
        script.type = 'application/json';
        script.setAttribute('data-html-primitives', '');
        script.append('{"components":{"tabs":{"x":');
        document.head.append(script);
        measurePage();
        expect(hidden()).toBe(true);
        script.append('{"props":{"id":"x","defaultValue":"a"}}}}}');
        measurePage();
        expect(hidden()).toBe(false);
    });

    it('a component of a collection by its path, and no stencil', () => {
        page('ui:tabs', { defaultValue: 'a' }, tabs);
        measurePage();
        expect(hidden()).toBe(false);
        page('tabs', { defaultValue: 'a' }, tabs, { stencil: true });
        measurePage();
        expect(hidden()).toBe(true);
    });

    it('not a mounted instance, which measures for itself', () => {
        page('tabs', { defaultValue: 'a' }, tabs);
        mountAll('tabs', ({ props }) => new Tabs(props).init());
        const indicator = document.querySelector<HTMLElement>('[data-tabs-indicator]')!;
        document.head.innerHTML = block({ tabs: { x: { props: { id: 'x', defaultValue: 'a' } } } });
        indicator.hidden = true;
        measurePage();
        expect(indicator.hidden).toBe(true);
    });
});
