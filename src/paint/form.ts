// What form controls write: their state, and what a form reads from their inputs.

import { set } from './runtime';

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
