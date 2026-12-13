import { field } from '../../paint/helpers';
import { set, type Paint } from '../../paint/runtime';

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The characters of the value, one per input.
export const paint: Paint = {
    attributes: ['data-filled', 'value'],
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
