import { field } from '../../paint/form';
import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The preview with its text, or the input while it edits.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const editing = Boolean(props.edit ?? props.defaultEdit);
        const value: string = props.value ?? props.defaultValue ?? '';
        const empty = value === '';
        const placeholder =
            typeof props.placeholder === 'string' ? props.placeholder : props.placeholder?.preview;
        for (const part of ['area', 'preview']) {
            for (const el of parts(part)) set(el, 'data-placeholder-shown', empty);
        }
        for (const el of parts('preview')) {
            set(el, 'hidden', editing);
            text(el, empty ? (placeholder ?? '') : value);
        }
        for (const el of parts('input') as HTMLInputElement[]) {
            set(el, 'hidden', !editing);
            field(el, props, null, value);
            el.value = value;
        }
        for (const el of parts('editTrigger')) set(el, 'hidden', editing);
        for (const part of ['submitTrigger', 'cancelTrigger']) {
            for (const el of parts(part)) set(el, 'hidden', !editing);
        }
    },
};

export const checks: PaintChecks = {
    attributes: ['hidden', 'data-placeholder-shown', 'value'],
    texts: ['preview'],
};
