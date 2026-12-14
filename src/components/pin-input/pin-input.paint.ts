import { field } from '../../paint/form';
import { set, type Paint, type PaintChecks } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The characters of the value, one per input.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const value: string[] = props.value ?? props.defaultValue ?? [];
        for (const el of parts('input') as HTMLInputElement[]) {
            const char = value[Number(el.getAttribute('data-index') ?? 0)] ?? '';
            set(el, 'data-filled', char !== '');
            set(el, 'type', props.mask ? 'password' : 'tel');
            set(el, 'value', char);
            el.value = char;
        }
        // what the form submits: the characters joined
        for (const el of parts('hiddenInput')) field(el, props, 'text', value.join(''));
    },
};

export const checks: PaintChecks = {
    attributes: ['data-filled', 'value'],
};
