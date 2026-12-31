// Input and Textarea: one text control, a label and a word count, and a soft `maxLength` the Field
// around it validates.
import type { Attrs } from '@zag-js/vanilla';
import { ZagComponent } from '../../core/zag-component';
import { getLengthViolation } from './input.count';

interface TextControlApi {
    countText?: string | null;
    getWordCountProps(): { id?: string };
}

/**
 * @internal
 *
 * The control is the part named by `control`, `input` or `textarea`.
 */
export class TextControl<
    Props extends { id?: string },
    Api extends TextControlApi,
    Part extends string = string,
> extends ZagComponent<Props, Api, Part> {
    static texts = { wordCount: (api: TextControlApi) => api.countText ?? '' } as Record<
        string,
        (api: unknown, args: Record<string, unknown>) => string
    >;

    get #control(): string {
        return (this.constructor as typeof ZagComponent).control!;
    }

    fieldConstraint() {
        return (value: string) =>
            getLengthViolation(value, {
                maxLength: this.machine.prop('maxLength'),
                behavior: this.machine.prop('maxLengthBehavior'),
                translations: this.machine.prop('translations'),
            });
    }

    // the control mirrors what the user typed, see render()
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        return part === this.#control ? null : super.getPartArgs(part, el);
    }

    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement) {
        const props = super.getPartProps(part, args, el);
        if (part !== this.#control || !props || typeof document === 'undefined') return props;
        // described by the field's texts and by the word count
        const count = this.markers.optionalPart('wordCount') && this.api.getWordCountProps().id;
        const ids = [props['aria-describedby'], count].filter(Boolean).join(' ');
        return { ...props, 'aria-describedby': ids || undefined } as Attrs;
    }

    render(): void {
        super.render();
        for (const el of this.markers.parts<HTMLInputElement>(this.#control)) {
            this.spreadTextControlProps(el, this.resolvePart(this.#control, {}, el)!.props);
        }
    }
}
