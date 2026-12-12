import { set, type Paint } from './runtime';

// The initial state each component shows before it mounts, as Zag renders it: tests/paint.test.ts
// holds every attribute below against the ones Zag writes. Only what decides the first paint.

const state = (open: boolean) => (open ? 'open' : 'closed');

export const accordion: Paint = {
    attributes: ['data-state', 'aria-expanded', 'disabled', 'data-disabled', 'hidden'],
    paint({ props, items, parts, key }) {
        const open = new Set<string>(props.value ?? props.defaultValue ?? []);
        const item = (el: Element) => {
            const value = key(el) ?? '';
            return {
                open: open.has(value),
                disabled: Boolean(items[value]?.disabled ?? props.disabled),
            };
        };
        for (const part of ['item', 'itemHeader', 'itemIndicator']) {
            for (const el of parts(part)) {
                const { open: isOpen, disabled } = item(el);
                set(el, 'data-state', state(isOpen));
                set(el, 'data-disabled', disabled);
            }
        }
        for (const el of parts('itemTrigger')) {
            const { open: isOpen, disabled } = item(el);
            set(el, 'data-state', state(isOpen));
            set(el, 'aria-expanded', String(isOpen));
            set(el, 'disabled', disabled);
        }
        // the item's collapsible: open content shows without a state, so no animation runs on load
        for (const el of parts('itemContent')) {
            const { open: isOpen, disabled } = item(el);
            set(el, 'hidden', !isOpen);
            set(el, 'data-state', isOpen ? false : 'closed');
            set(el, 'data-disabled', disabled);
        }
    },
};

export const collapsible: Paint = {
    attributes: ['data-state', 'aria-expanded', 'hidden'],
    paint({ props, parts }) {
        const isOpen = Boolean(props.open ?? props.defaultOpen);
        for (const part of ['root', 'trigger', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', state(isOpen));
        }
        for (const el of parts('trigger')) set(el, 'aria-expanded', String(isOpen));
        for (const el of parts('content')) {
            set(el, 'hidden', !isOpen);
            set(el, 'data-state', isOpen ? false : 'closed');
        }
    },
};

export const tabs: Paint = {
    attributes: ['aria-selected', 'data-selected', 'hidden'],
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        for (const el of parts('trigger')) {
            const isSelected = key(el) === selected;
            set(el, 'aria-selected', String(isSelected));
            set(el, 'data-selected', isSelected);
        }
        for (const el of parts('content')) {
            const isSelected = key(el) === selected;
            set(el, 'data-selected', isSelected);
            set(el, 'hidden', !isSelected);
        }
        // shown once the component measured the selected trigger
        for (const el of parts('indicator')) set(el, 'hidden', true);
    },
};

// A closed overlay: its content and backdrop hidden, its trigger collapsed. An open one stays to
// the component, its position is only known once it mounts.
function overlay(expanded: boolean, hidden: string[], stated: string[]): Paint {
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

export const dialog: Paint = overlay(true, ['backdrop', 'content'], ['trigger']);
export const popover: Paint = overlay(true, ['content'], ['trigger', 'indicator', 'arrow']);
export const tooltip: Paint = overlay(false, ['content'], ['trigger', 'arrow']);
export const menu: Paint = overlay(true, ['content'], ['trigger', 'indicator']);

export const switch_: Paint = {
    attributes: ['data-state', 'checked'],
    paint({ props, parts }) {
        const checked = Boolean(props.checked ?? props.defaultChecked);
        for (const part of ['root', 'control', 'thumb', 'label']) {
            for (const el of parts(part)) set(el, 'data-state', checked ? 'checked' : 'unchecked');
        }
        for (const el of parts('hiddenInput')) set(el, 'checked', checked);
    },
};

export const checkbox: Paint = {
    attributes: ['data-state', 'checked', 'hidden'],
    paint({ props, parts }) {
        const checked = props.checked ?? props.defaultChecked ?? false;
        const value =
            checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked';
        for (const part of ['root', 'control', 'indicator', 'label']) {
            for (const el of parts(part)) set(el, 'data-state', value);
        }
        for (const el of parts('indicator')) set(el, 'hidden', !checked);
        for (const el of parts('hiddenInput')) set(el, 'checked', checked === true);
    },
};

export const toggle: Paint = {
    attributes: ['aria-pressed'],
    paint({ props, parts }) {
        const pressed = Boolean(props.pressed ?? props.defaultPressed);
        for (const el of parts('root')) set(el, 'aria-pressed', String(pressed));
    },
};

export const toggleGroup: Paint = {
    attributes: ['aria-pressed'],
    paint({ props, parts, key }) {
        const pressed = new Set<string>(props.value ?? props.defaultValue ?? []);
        for (const el of parts('item')) set(el, 'aria-pressed', String(pressed.has(key(el) ?? '')));
    },
};

export const radioGroup: Paint = {
    attributes: ['data-state', 'checked'],
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        for (const part of ['item', 'itemControl', 'itemText']) {
            for (const el of parts(part)) {
                set(el, 'data-state', key(el) === selected ? 'checked' : 'unchecked');
            }
        }
        for (const el of parts('itemHiddenInput')) set(el, 'checked', key(el) === selected);
    },
};

/** Every paint function, by component name. */
export const paints: Record<string, Paint> = {
    accordion,
    collapsible,
    tabs,
    dialog,
    popover,
    tooltip,
    menu,
    switch: switch_,
    checkbox,
    toggle,
    toggleGroup,
    radioGroup,
};
