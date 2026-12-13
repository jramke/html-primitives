import { wireDisabled, wireLabel, wireValue, type CollectionWire } from '../core/collection-wire';
import { set, type Paint, type PaintContext } from './runtime';

// What several paint functions share. Each component's own paint function sits next to it:
// src/components/<name>/<name>.paint.ts.

/** `open` or `closed`. */
export const state = (open: boolean) => (open ? 'open' : 'closed');

// A closed overlay: its content and backdrop hidden, its trigger collapsed. An open one stays to
// the component, its position is only known once it mounts.
export function overlay(expanded: boolean, hidden: string[], stated: string[]): Paint {
    return {
        attributes: ['data-state', 'aria-expanded', 'hidden'],
        paint({ props, parts }) {
            if (props.open ?? props.defaultOpen) return;
            for (const part of hidden) for (const el of parts(part)) set(el, 'hidden', true);
            for (const part of [...hidden, ...stated]) {
                for (const el of parts(part)) set(el, 'data-state', 'closed');
            }
            if (expanded) for (const el of parts('trigger')) set(el, 'aria-expanded', 'false');
        },
    };
}

// The items of a Select or Combobox, read from the wire shape of its collection like the component
// reads them: the selected ones, their labels, and the state of every item part.
export function collection({ props, parts, key }: PaintContext) {
    const wire: CollectionWire<unknown> = props.collection ?? { items: [] };
    const byValue = new Map(wire.items.map(item => [wireValue(wire, item), item]));
    const values: string[] = (props.value ?? props.defaultValue ?? []).filter((value: string) =>
        byValue.has(value)
    );
    const selected = new Set(values);
    const labels = values.map(value => wireLabel(wire, byValue.get(value)));

    for (const el of parts('item')) {
        const value = key(el) ?? '';
        const disabled = byValue.has(value) && wireDisabled(wire, byValue.get(value));
        set(el, 'aria-selected', String(selected.has(value)));
        set(el, 'data-state', selected.has(value) ? 'checked' : 'unchecked');
        set(el, 'data-disabled', disabled);
        set(el, 'aria-disabled', disabled || null);
        // an item the collection does not hold, as when it was filtered
        set(el, 'hidden', !byValue.has(value));
    }
    for (const el of parts('itemText')) {
        const value = key(el) ?? '';
        set(el, 'data-state', selected.has(value) ? 'checked' : 'unchecked');
        set(el, 'data-disabled', byValue.has(value) && wireDisabled(wire, byValue.get(value)));
    }
    for (const el of parts('itemIndicator')) {
        const isSelected = selected.has(key(el) ?? '');
        set(el, 'data-state', isSelected ? 'checked' : 'unchecked');
        set(el, 'hidden', !isSelected);
    }
    for (const part of ['content', 'list', 'empty']) {
        for (const el of parts(part)) set(el, 'data-empty', wire.items.length === 0);
    }
    return { values, labels };
}

export const COLLECTION_ATTRIBUTES = [
    'data-state',
    'aria-expanded',
    'aria-selected',
    'aria-disabled',
    'data-disabled',
    'hidden',
    'data-empty',
];

// Zag's visuallyHiddenStyle, of the hidden inputs: they stay in the form and out of sight
const VISUALLY_HIDDEN: Record<string, string> = {
    border: '0',
    clip: 'rect(0 0 0 0)',
    height: '1px',
    margin: '-1px',
    overflow: 'hidden',
    padding: '0',
    position: 'absolute',
    width: '1px',
    'white-space': 'nowrap',
    'word-wrap': 'normal',
};

/** The style properties `visuallyHidden()` writes. */
export const VISUALLY_HIDDEN_STYLES = Object.keys(VISUALLY_HIDDEN);

/** Hides an input from sight, as Zag does, and leaves it in the form and the accessibility tree. */
export function visuallyHidden(el: HTMLElement): void {
    for (const [name, value] of Object.entries(VISUALLY_HIDDEN)) el.style.setProperty(name, value);
}

/** Zag's static style of a measured indicator: placed by `--left` or `--top`. */
export function indicatorStyle(el: HTMLElement, vertical: boolean): void {
    el.style.position = 'absolute';
    el.style.setProperty(vertical ? 'top' : 'left', vertical ? 'var(--top)' : 'var(--left)');
}

/**
 * Shows an indicator over the element it marks, and returns whether it could measure it, as the component measures it when it mounts:
 * `--left`, `--top`, `--width` and `--height`. The rect comes from `measure`, called once the
 * indicator shows, since its offset parent decides where it sits.
 */
export function placeIndicator(
    indicator: HTMLElement,
    measure: () => { x: number; y: number; width: number; height: number } | null
): boolean {
    indicator.hidden = false;
    const rect = measure();
    if (!rect || (rect.x === 0 && rect.y === 0 && rect.width === 0 && rect.height === 0)) {
        indicator.hidden = true;
        return false;
    }
    indicator.style.setProperty('--left', `${rect.x}px`);
    indicator.style.setProperty('--top', `${rect.y}px`);
    indicator.style.setProperty('--width', `${rect.width}px`);
    indicator.style.setProperty('--height', `${rect.height}px`);
    return true;
}

const STATE_ATTRIBUTES = {
    disabled: 'data-disabled',
    invalid: 'data-invalid',
    readOnly: 'data-readonly',
    required: 'data-required',
} as const;

type StateProp = keyof typeof STATE_ATTRIBUTES;

/** The attributes `controlState()` and `inputState()` write. */
export const CONTROL_STATE_ATTRIBUTES = [
    ...Object.values(STATE_ATTRIBUTES),
    'disabled',
    'required',
    'aria-invalid',
];

/**
 * The state of a form control on one of its parts, as Zag writes it: `data-disabled`,
 * `data-invalid`, `data-readonly`, `data-required`, for the props a part shows.
 */
export function controlState(
    el: Element,
    props: Record<string, any>,
    keys: StateProp[] = ['disabled', 'invalid', 'readOnly', 'required']
): void {
    for (const key of keys) set(el, STATE_ATTRIBUTES[key], Boolean(props[key]));
}

/**
 * What a form reads from an input, as Zag writes it: `type`, `name`, `form` and, when given,
 * `value`. A form sent before the page mounts then sends what it would after.
 */
export function field(
    el: Element,
    props: Record<string, any>,
    type: string | null,
    value?: string | null,
    name: string | null = props.name ?? null
): void {
    set(el, 'type', type);
    set(el, 'name', name);
    set(el, 'form', props.form ?? null);
    if (value !== undefined) set(el, 'value', value);
}

/** The state of a hidden input: `disabled`, `required` and `aria-invalid`. */
export function inputState(el: Element, props: Record<string, any>): void {
    set(el, 'disabled', Boolean(props.disabled));
    set(el, 'required', Boolean(props.required));
    set(el, 'aria-invalid', Boolean(props.invalid));
}
