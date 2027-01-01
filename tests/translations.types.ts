// Every translation a machine wants as a function takes a text too. Never run: `pnpm types` checks it,
// so a new one of a Zag update fails here until its component has a rule for it.
import { expectTypeOf } from 'vitest';
import { mountAll } from '../src';
import type { Carousel } from '../src/components/carousel/carousel';
import { Clipboard } from '../src/components/clipboard/clipboard';
import type { Combobox } from '../src/components/combobox/combobox';
import type { DatePicker } from '../src/components/date-picker/date-picker';
import type { FileUpload } from '../src/components/file-upload/file-upload';
import type { ImageCropper } from '../src/components/image-cropper/image-cropper';
import type { Meter } from '../src/components/meter/meter';
import { Pagination } from '../src/components/pagination/pagination';
import type { PasswordInput } from '../src/components/password-input/password-input';
import type { PinInput } from '../src/components/pin-input/pin-input';
import type { Progress } from '../src/components/progress/progress';
import type { RatingGroup } from '../src/components/rating-group/rating-group';
import type { Select } from '../src/components/select/select';
import type { Steps } from '../src/components/steps/steps';
import type { TagsInput } from '../src/components/tags-input/tags-input';
import type { Timer } from '../src/components/timer/timer';

type AnyFunction = (...args: any[]) => unknown;
type FunctionOnly<T> = {
    [K in keyof T]-?: NonNullable<T[K]> extends AnyFunction ? K : never;
}[keyof T];
type Translations<T extends abstract new (props: any) => any> = NonNullable<
    ConstructorParameters<T>[0]['translations']
>;

type FunctionOnlyIn = {
    Carousel: FunctionOnly<Translations<typeof Carousel>>;
    Clipboard: FunctionOnly<Translations<typeof Clipboard>>;
    Combobox: FunctionOnly<Translations<typeof Combobox>>;
    DatePicker: FunctionOnly<Translations<typeof DatePicker>>;
    FileUpload: FunctionOnly<Translations<typeof FileUpload>>;
    ImageCropper: FunctionOnly<Translations<typeof ImageCropper>>;
    Meter: FunctionOnly<Translations<typeof Meter>>;
    Pagination: FunctionOnly<Translations<typeof Pagination>>;
    PasswordInput: FunctionOnly<Translations<typeof PasswordInput>>;
    PinInput: FunctionOnly<Translations<typeof PinInput>>;
    Progress: FunctionOnly<Translations<typeof Progress>>;
    RatingGroup: FunctionOnly<Translations<typeof RatingGroup>>;
    Select: FunctionOnly<Translations<typeof Select>>;
    Steps: FunctionOnly<Translations<typeof Steps>>;
    TagsInput: FunctionOnly<Translations<typeof TagsInput>>;
    Timer: FunctionOnly<Translations<typeof Timer>>;
};
expectTypeOf<FunctionOnlyIn[keyof FunctionOnlyIn]>().toBeNever();

new Clipboard({ id: 'c', translations: { triggerLabel: { idle: 'Copy', copied: 'Copied' } } });
// @ts-expect-error `copied` has no text, and there is no `other` for it
new Clipboard({ id: 'c', translations: { triggerLabel: { idle: 'Copy' } } });
new Pagination({ id: 'p', translations: { itemLabel: ({ page }) => `Page ${page}` } });
// a text for `Json`, so the callback of a mount still sees the translations
mountAll(Pagination, ({ props }) => {
    expectTypeOf(props).toHaveProperty('translations');
    return new Pagination(props).init();
});
