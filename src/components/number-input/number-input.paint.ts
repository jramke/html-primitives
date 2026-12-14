import { controlState, CONTROL_STATE_ATTRIBUTES } from '../../paint/form';
import { set, text, type Paint, type PaintChecks } from '../../paint/runtime';

// Zag's formatNumber(): with format options through Intl, else the number with the locale's decimal
function format(props: Record<string, any>): string {
    const value = props.value ?? props.defaultValue;
    if (value == null || value === '' || Number.isNaN(Number(value))) return '';
    const formatter = new Intl.NumberFormat(props.locale ?? 'en-US', props.formatOptions ?? {});
    if (props.formatOptions) return formatter.format(value);
    const decimal =
        formatter.formatToParts(1.1).find(part => part.type === 'decimal')?.value ?? '.';
    return String(value).replace('.', decimal);
}

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The value, formatted for the locale, and the state of the control.
export const paint: Paint = {
    control: true,
    paint({ props, parts }) {
        const formatted = format(props);
        for (const part of ['root', 'label', 'control', 'input', 'valueText']) {
            for (const el of parts(part)) controlState(el, props, ['disabled', 'invalid']);
        }
        for (const el of parts('control')) {
            set(el, 'aria-disabled', Boolean(props.disabled));
            set(el, 'aria-invalid', props.invalid || null);
        }
        for (const el of parts('input') as HTMLInputElement[]) {
            set(el, 'type', 'text');
            set(el, 'value', formatted);
            el.value = formatted;
            set(el, 'disabled', Boolean(props.disabled));
            set(el, 'aria-invalid', props.invalid || null);
        }
        // a step that would leave min or max is disabled
        const value = Number(props.value ?? props.defaultValue);
        const ends = {
            incrementTrigger: value >= (props.max ?? Number.MAX_SAFE_INTEGER),
            decrementTrigger: value <= (props.min ?? Number.MIN_SAFE_INTEGER),
        };
        for (const [part, end] of Object.entries(ends)) {
            for (const el of parts(part)) {
                set(el, 'disabled', Boolean(props.disabled) || end);
                set(el, 'data-disabled', Boolean(props.disabled) || end);
            }
        }
        for (const el of parts('valueText')) text(el, formatted);
    },
};

export const checks: PaintChecks = {
    attributes: ['value', 'aria-disabled', 'aria-invalid', ...CONTROL_STATE_ATTRIBUTES],
    texts: ['valueText'],
};
