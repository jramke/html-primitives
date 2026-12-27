import { afterEach, describe, expect, it } from 'vitest';
import * as scrollArea from '@zag-js/scroll-area';
import { defineComponent, getInstance, mountAll } from '../src';
import { Accordion } from '../src/components/accordion/accordion';
import * as slider from '@zag-js/slider';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { NumberInput } from '../src/components/number-input/number-input';
import { Popover } from '../src/components/popover/popover';
import { Progress } from '../src/components/progress/progress';
import { Select } from '../src/components/select/select';
import { Slider } from '../src/components/slider/slider';
import { Tabs } from '../src/components/tabs/tabs';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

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

describe('a declared text', () => {
    const cases = [
        {
            Ctor: Slider,
            props: { defaultValue: [20, 60] },
            change: (s: Slider) => s.api.setValue([30, 60]),
            after: '30, 60',
        },
        {
            Ctor: Progress,
            props: { defaultValue: 40 },
            change: (p: Progress) => p.api.setValue(60),
            after: '60%',
        },
        {
            Ctor: NumberInput,
            props: { defaultValue: '5' },
            change: (n: NumberInput) => n.api.setValue(7),
            after: '7',
        },
        {
            Ctor: Select,
            props: { collection: { items: [{ value: 'a', label: 'Apple' }] }, defaultValue: ['a'] },
            change: (s: Select) => s.api.clearValue(),
            after: 'Choose',
        },
    ] as const;

    it.each(cases.map(c => [c.Ctor.componentName, c] as const))(
        'of %s is what the server writes, and follows the value',
        async (name, { Ctor, props, change, after }) => {
            const collector = createCollector();
            const ssr = (Ctor as any).ssr(collector, { id: 'x', ...props });
            const text = ssr.text('valueText', 'Choose');
            document.body.innerHTML =
                collector.toScript() +
                `<span${toAttributes(ssr.valueText())} data-placeholder="Choose">${text}</span>`;
            const el = document.querySelector('span')!;
            const before = el.textContent;
            mountAll(name, ({ props: mounted }) => new (Ctor as any)(mounted).init());
            expect(before).not.toBe('');
            expect(el.textContent).toBe(before);

            (change as (instance: unknown) => void)(getInstance(name, 'x'));
            await tick();
            expect(el.textContent).toBe(after);
        }
    );

    it('is typed by the api', () => {
        // @ts-expect-error: the api has no part `valueTxt`
        defineComponent('slider', slider, { texts: { valueTxt: api => String(api.value) } });
        // @ts-expect-error: a text is a string
        defineComponent('slider', slider, { texts: { valueText: api => api.value } });
        expect(
            defineComponent('slider', slider, { texts: { valueText: api => api.value.join() } })
                .texts
        ).toHaveProperty('valueText');
    });
});

describe('getPartProps() of a subclass', () => {
    const marked = () =>
        [...document.querySelectorAll('[data-mine]')].map(el => el.getAttribute('data-mine'));

    it('changes what a part gets, on the server and in the browser', () => {
        class MyTabs extends Tabs {
            getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
                const props = super.getPartProps(part, args, el);
                return part === 'trigger' ? { ...props, 'data-mine': args.value } : props;
            }
        }
        const collector = createCollector();
        const tabs = MyTabs.ssr(collector, { id: 't', defaultValue: 'a' });
        expect(tabs.trigger({ value: 'a' })['data-mine']).toBe('a');

        document.body.innerHTML = `${collector.toScript()}<button data-tabs-trigger="t" data-value="a"></button>`;
        mountAll('tabs', ({ props }) => new MyTabs(props).init());
        expect(marked()).toEqual(['a']);
    });

    // the parts a component renders itself, not in the loop over the getters
    it('reaches the cells of a DatePicker', () => {
        class MyDatePicker extends DatePicker {
            getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
                const props = super.getPartProps(part, args, el);
                return part === 'dayTableCellTrigger'
                    ? { ...props, 'data-mine': String(args.value) }
                    : props;
            }
        }
        document.body.innerHTML = `
            <table data-date-picker-table="d"><tbody data-date-picker-table-body="d">
                <template data-date-picker-template="d" data-template-part="tableRow"><tr data-date-picker-table-row="d">
                    <template data-date-picker-template="d" data-template-part="tableCell"><td data-date-picker-table-cell="d"></td></template>
                </tr></template>
            </tbody></table>`;
        const props = { id: 'd', inline: true, defaultValue: ['2026-12-24'], locale: 'en-US' };
        const picker = new MyDatePicker(props).init();
        expect(marked()).toHaveLength(35);
        expect(marked()).toContain('2026-12-24');
        picker.destroy();
    });

    it('reaches the files of a FileUpload', () => {
        class MyFileUpload extends FileUpload {
            getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
                const props = super.getPartProps(part, args, el);
                return part === 'itemName'
                    ? { ...props, 'data-mine': (args.file as File).name }
                    : props;
            }
        }
        document.body.innerHTML = `
            <ul data-file-upload-item-group="f" data-type="accepted">
                <template data-file-upload-template="f" data-template-part="item">
                    <li data-file-upload-item="f"><span data-file-upload-item-name="f"></span></li>
                </template>
            </ul>`;
        const defaultAcceptedFiles = [new File(['a'], 'a.txt')];
        const upload = new MyFileUpload({ id: 'f', defaultAcceptedFiles }).init();
        expect(marked()).toEqual(['a.txt']);
        upload.destroy();
    });
});

describe('withPartProps()', () => {
    it('changes a part on the server and in the browser, the last call last', () => {
        const Marked = Tabs.withPartProps({
            trigger: (props, { args }) => ({ ...props, 'data-mine': args.value }),
        }).withPartProps({
            trigger: props => ({ ...props, 'data-mine': `${String(props['data-mine'])}!` }),
            // @ts-expect-error: Tabs has no such part
            nope: props => props,
        });
        const collector = createCollector();
        expect(
            Marked.ssr(collector, { id: 't', defaultValue: 'a' }).trigger({ value: 'a' })
        ).toMatchObject({
            'data-mine': 'a!',
        });

        document.body.innerHTML = `${collector.toScript()}<button data-tabs-trigger="t" data-value="a"></button>`;
        const tabs = new Marked({ id: 't', defaultValue: 'a' }).init();
        expect(document.querySelector('button')!.getAttribute('data-mine')).toBe('a!');
        tabs.destroy();
    });
});
