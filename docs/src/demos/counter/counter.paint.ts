// What the page shows before the component mounts, from the props alone. No Zag here: this code
// goes inline into the page, so it stays small.
import { set, text, type Paint } from '@croquis/ui/paint';

export const paint: Paint = {
    paint({ props, parts }) {
        const min = props.min ?? 0;
        const max = props.max ?? 10;
        const value = props.value ?? props.defaultValue ?? 0;
        for (const el of parts('value')) text(el, String(value));
        for (const [part, blocked] of [
            ['decrementTrigger', props.disabled || value <= min],
            ['incrementTrigger', props.disabled || value >= max],
        ] as const) {
            for (const el of parts(part)) {
                set(el, 'disabled', Boolean(blocked));
                set(el, 'data-disabled', Boolean(blocked));
            }
        }
        for (const el of parts('root')) set(el, 'data-disabled', Boolean(props.disabled));
    },
};
