import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, getInstance, mountAll, translation } from '../src';
import * as zagClipboard from '@zag-js/clipboard';
import { parse } from '@zag-js/date-picker';
import { Carousel } from '../src/components/carousel/carousel';
import { Clipboard } from '../src/components/clipboard/clipboard';
import { Combobox } from '../src/components/combobox/combobox';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { ImageCropper } from '../src/components/image-cropper/image-cropper';
import { Meter } from '../src/components/meter/meter';
import { Pagination } from '../src/components/pagination/pagination';
import { PasswordInput } from '../src/components/password-input/password-input';
import { PinInput } from '../src/components/pin-input/pin-input';
import { Progress } from '../src/components/progress/progress';
import { RatingGroup } from '../src/components/rating-group/rating-group';
import { Select } from '../src/components/select/select';
import { Steps } from '../src/components/steps/steps';
import { TagsInput } from '../src/components/tags-input/tags-input';
import { Timer } from '../src/components/timer/timer';
import { createCollector } from '../src/ssr';
import { resetPage, toAttributes } from './helpers';

afterEach(() => {
    resetPage();
    document.documentElement.lang = '';
});

/** The text a part gets on the server, from translations as JSON has them. */
function label(
    Ctor: any,
    translations: object,
    [part, args]: [string, object?],
    props: object = {},
    attr = 'aria-label'
) {
    const all = { ...props, translations: JSON.parse(JSON.stringify(translations)) };
    const ssr = Ctor.ssr(createCollector(), all);
    return attr === 'text' ? ssr.text(part) : ssr[part](args)[attr];
}

describe('a translation as a text', () => {
    // prettier-ignore
    it.each<[string, any, object, [string, object?], string, object?, string?]>([
        ['Carousel indicator', Carousel, { indicator: 'Bild %number%' }, ['indicator', { index: 1 }], 'Bild 2', { count: 3 }],
        ['Carousel item', Carousel, { item: 'Bild %number% von %count%' }, ['item', { index: 0 }], 'Bild 1 von 3', { count: 3 }],
        ['Clipboard', Clipboard, { triggerLabel: { idle: 'Kopieren', copied: 'Kopiert' } }, ['trigger'], 'Kopieren'],
        ['DatePicker trigger', DatePicker, { trigger: { open: 'Schließen', closed: 'Öffnen' } }, ['trigger'], 'Öffnen'],
        ['DatePicker previous', DatePicker, { previousTrigger: { day: 'Voriger Monat', month: 'Voriges Jahr', year: 'Voriges Jahrzehnt' } }, ['previousTrigger', { view: 'month' }], 'Voriges Jahr'],
        ['DatePicker view', DatePicker, { viewTrigger: { month: 'Monat wählen', year: 'Jahr wählen', last: 'Jahre' } }, ['viewTrigger', { view: 'day' }], 'Monat wählen'],
        ['DatePicker last view', DatePicker, { viewTrigger: { month: 'Monat wählen', year: 'Jahr wählen', last: 'Jahre' } }, ['viewTrigger', { view: 'year' }], 'Jahre'],
        ['DatePicker placeholder', DatePicker, { placeholder: { day: 'tt', month: 'mm', year: 'jjjj' } }, ['input', { index: 0 }], 'tt.mm.jjjj', { locale: 'de-DE' }, 'placeholder'],
        ['DatePicker week', DatePicker, { weekNumberCell: 'Woche %number%' }, ['weekNumberCell', { weekIndex: 0, week: [parse('2027-01-06')] }], 'Woche 1', { defaultValue: ['2027-01-06'], locale: 'de-DE' }],
        ['ImageCropper selection', ImageCropper, { selectionLabel: { circle: 'Kreis', rectangle: 'Rechteck' } }, ['selection'], 'Kreis', { cropShape: 'circle' }],
        ['Meter', Meter, { value: '%value% von %max% GB (%formatted%)' }, ['root'], '30 von 40 GB (75%)', { defaultValue: 30, max: 40, locale: 'en-US' }, 'aria-valuetext'],
        ['Pagination', Pagination, { itemLabel: 'Seite %page% von %totalPages%' }, ['item', { value: 2 }], 'Seite 2 von 3', { count: 30, pageSize: 10 }],
        ['Pagination last', Pagination, { itemLabel: { last: 'Letzte Seite, %page%', other: 'Seite %page%' } }, ['item', { value: 3 }], 'Letzte Seite, 3', { count: 30, pageSize: 10 }],
        ['PasswordInput', PasswordInput, { visibilityTrigger: { visible: 'Verbergen', hidden: 'Zeigen' } }, ['visibilityTrigger'], 'Zeigen'],
        ['PinInput', PinInput, { inputLabel: 'Ziffer %number% von %count%' }, ['input', { index: 0 }], 'Ziffer 1 von 4', { count: 4 }],
        ['Progress', Progress, { value: { indeterminate: 'Lädt', other: '%percent% %' } }, ['valueText'], 'Lädt', { defaultValue: null }, 'text'],
        ['RatingGroup', RatingGroup, { ratingValueText: { one: '%value% Stern', other: '%value% Sterne' } }, ['item', { index: 1 }], '1 Stern', { count: 5 }],
        ['Steps', Steps, { progressText: { other: 'Schritt %number% von %count%', complete: 'Fertig' } }, ['progress'], 'Schritt 2 von 3', { items: [{ value: 'a' }, { value: 'b' }, { value: 'c' }], defaultValue: 'b' }, 'aria-valuetext'],
        ['TagsInput', TagsInput, { deleteTagTriggerLabel: '%value% entfernen' }, ['itemDeleteTrigger', { index: 0, value: 'css' }], 'css entfernen', { defaultValue: ['css'] }],
        ['Timer', Timer, { areaLabel: '%days% Tage, %hours%:%minutes%:%seconds%' }, ['area'], '1 Tage, 02:00:05', { startMs: 93_605_000 }],
    ])('%s', (_name, Ctor, translations, part, expected, props, attr) => {
        expect(label(Ctor, translations, part, props, attr)).toBe(expected);
    });

    it('keeps the functions, and the defaults of what is left out', () => {
        const item: [string, object] = ['item', { value: 3 }];
        const props = { count: 30, pageSize: 10 };
        const ssr = (translations: any) =>
            Pagination.ssr(createCollector(), { ...props, translations }).item({
                type: 'page',
                value: 3,
            })['aria-label'];
        expect(ssr(undefined)).toBe('last page, page 3');
        // what PHP sends for a text it does not have
        expect(label(Pagination, { itemLabel: null }, item, props)).toBe('last page, page 3');

        document.body.innerHTML = '<nav data-pagination-root="p"></nav>';
        const pagination = new Pagination({
            id: 'p',
            ...props,
            translations: { itemLabel: ({ page }) => `Page ${page}!` },
        }).init();
        const labelOf = () => pagination.api.getItemProps({ type: 'page', value: 3 })['aria-label'];
        expect(labelOf()).toBe('Page 3!');
        pagination.updateProps({ translations: { itemLabel: 'Seite %page%' } });
        expect(labelOf()).toBe('Seite 3');
        pagination.destroy();
    });

    it('takes the plural form of the language of the page, and `other` for one without a text', () => {
        const count = translation(
            (n: number) => ({ n }),
            n => n
        );
        const texts = { one: '%n% plik', few: '%n% pliki', other: '%n% plików' };
        document.documentElement.lang = 'pl';
        expect([1, 3, 5].map(count(texts))).toEqual(['1 plik', '3 pliki', '5 plików']);
        // the `locale` prop wins, and a `lang` that Intl does not know is no error
        expect(count(texts, 'en')(3)).toBe('3 plików');
        document.documentElement.lang = 'de_DE';
        expect(count(texts)(3)).toBe('3 plików');
    });

    it('announces the results of a Combobox and the item of a Select', async () => {
        const collection = { items: [{ value: 'a' }, { value: 'ab' }] };
        const collector = createCollector();
        const combobox = Combobox.ssr(collector, {
            id: 'c',
            collection,
            defaultOpen: true,
            translations: { resultsCount: { one: '%count% Treffer', other: '%count% Treffer!' } },
        });
        const select = Select.ssr(collector, {
            id: 's',
            collection,
            defaultOpen: true,
            translations: { itemAnnouncement: { selected: '%label%, gewählt', other: '%label%.' } },
        });
        document.body.innerHTML = `${collector.toScript()}
            <div${toAttributes(combobox.root())}><input${toAttributes(combobox.input())}></div>
            <div${toAttributes(select.root())}><button${toAttributes(select.trigger())}></button></div>`;
        mountAll(Combobox);
        mountAll(Select);
        getInstance(Combobox, 'c')!.updateProps({ collection: { items: [{ value: 'a' }] } });
        getInstance(Select, 's')!.api.setHighlightedValue('ab');

        await expect
            .poll(
                () =>
                    [...document.querySelectorAll('[aria-live]')]
                        .map(el => el.textContent)
                        .join('|'),
                // a Combobox waits until the typing has stopped
                { timeout: 4000 }
            )
            .toMatch(/1 Treffer(?!!).*ab\./);
    });

    it('is for the files of a FileUpload', () => {
        const { translations } = FileUpload as unknown as {
            translations: Record<
                string,
                (text: unknown, locale?: string) => (arg: unknown) => string
            >;
        };
        const files = [new File([], 'a.png'), new File([], 'b.png')];
        expect(translations.deleteFile('%fileName% löschen')(files[0])).toBe('a.png löschen');
        const added = { one: '%fileNames% hinzugefügt', other: '%count% Dateien: %fileNames%' };
        expect(translations.filesAdded(added, 'de')(files)).toBe('2 Dateien: a.png, b.png');
    });

    it('works for a component of your own', () => {
        class Copy extends defineComponent('copy', zagClipboard, {
            translations: {
                triggerLabel: translation(null, (copied: boolean) => (copied ? 'yes' : 'no')),
            },
        }) {}
        const { trigger } = Copy.ssr(createCollector(), {
            translations: { triggerLabel: { yes: 'Copied', no: 'Copy' } },
        });
        expect(trigger()['aria-label']).toBe('Copy');
    });
});
