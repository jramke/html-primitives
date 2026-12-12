import { wireDisabled, wireLabel, wireValue, type CollectionWire } from '../core/collection-wire';
import { set, text, type Paint, type PaintContext } from './runtime';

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
    attributes: ['data-state', 'checked', 'hidden'],
    paint({ props, parts, key }) {
        const selected = props.value ?? props.defaultValue;
        for (const part of ['item', 'itemControl', 'itemText']) {
            for (const el of parts(part)) {
                set(el, 'data-state', key(el) === selected ? 'checked' : 'unchecked');
            }
        }
        for (const el of parts('itemHiddenInput')) set(el, 'checked', key(el) === selected);
        // shown once the component measured the checked item
        for (const el of parts('indicator')) set(el, 'hidden', true);
    },
};

// The items of a Select or Combobox, read from the wire shape of its collection like the component
// reads them: the selected ones, their labels, and the state of every item part.
function collection({ props, parts, key }: PaintContext) {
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
        set(el, 'aria-disabled', disabled ? 'true' : false);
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

const COLLECTION_ATTRIBUTES = [
    'data-state',
    'aria-expanded',
    'aria-selected',
    'aria-disabled',
    'data-disabled',
    'hidden',
    'data-empty',
];

// An open Select or Combobox stays to the component: its position is only known once it mounts.
export const select: Paint = {
    attributes: [...COLLECTION_ATTRIBUTES, 'data-placeholder-shown'],
    texts: ['valueText'],
    paint(context) {
        const { props, parts } = context;
        if (props.open ?? props.defaultOpen) return;
        const { values, labels } = collection(context);
        for (const el of parts('trigger')) {
            set(el, 'aria-expanded', 'false');
            set(el, 'data-placeholder-shown', values.length === 0);
        }
        for (const part of ['trigger', 'content', 'indicator']) {
            for (const el of parts(part)) set(el, 'data-state', 'closed');
        }
        for (const el of parts('content')) set(el, 'hidden', true);
        for (const el of parts('valueText')) text(el, labels.join(', '));
    },
};

export const combobox: Paint = {
    attributes: [...COLLECTION_ATTRIBUTES, 'value'],
    paint(context) {
        const { props, parts } = context;
        if (props.open ?? props.defaultOpen) return;
        const { labels } = collection(context);
        for (const part of ['input', 'trigger']) {
            for (const el of parts(part)) {
                set(el, 'aria-expanded', 'false');
                set(el, 'data-state', 'closed');
            }
        }
        for (const el of parts('content')) {
            set(el, 'hidden', true);
            set(el, 'data-state', 'closed');
        }
        // the input shows the label of the selection
        const label =
            props.inputValue ??
            props.defaultInputValue ??
            (props.multiple ? '' : (labels[0] ?? ''));
        for (const el of parts('input')) set(el, 'value', label);
    },
};

export const slider: Paint = {
    attributes: [],
    styles: {
        root: [
            '--slider-thumb-offset-0',
            '--slider-thumb-offset-1',
            '--slider-thumb-transform',
            '--slider-range-start',
            '--slider-range-end',
        ],
        thumb: ['visibility', 'position', 'transform', 'inset-inline-start', 'bottom'],
        range: ['position', 'left', 'right', 'top', 'bottom'],
    },
    texts: ['valueText'],
    paint({ props, parts }) {
        const min: number = props.min ?? 0;
        const max: number = props.max ?? 100;
        const values: number[] = props.value ?? props.defaultValue ?? [min];
        const percent = (value: number) => ((value - min) / (max - min)) * 100;
        const vertical = props.orientation === 'vertical';

        for (const el of parts('root')) {
            values.forEach((value, index) =>
                el.style.setProperty(`--slider-thumb-offset-${index}`, `${percent(value)}%`)
            );
            el.style.setProperty(
                '--slider-thumb-transform',
                vertical ? 'translateY(50%)' : 'translateX(-50%)'
            );
            const start = values.length > 1 ? percent(values[0]) : 0;
            el.style.setProperty('--slider-range-start', `${start}%`);
            el.style.setProperty(
                '--slider-range-end',
                `${100 - percent(values[values.length - 1])}%`
            );
        }
        // the thumbs show once the component measured them
        for (const el of parts('thumb')) {
            const index = Number(el.getAttribute('data-index') ?? 0);
            el.style.visibility = 'hidden';
            el.style.position = 'absolute';
            el.style.transform = 'var(--slider-thumb-transform)';
            el.style.setProperty(
                vertical ? 'bottom' : 'inset-inline-start',
                `var(--slider-thumb-offset-${index})`
            );
        }
        for (const el of parts('range')) {
            el.style.position = 'absolute';
            el.style.setProperty(vertical ? 'bottom' : 'left', 'var(--slider-range-start)');
            el.style.setProperty(vertical ? 'top' : 'right', 'var(--slider-range-end)');
        }
        for (const el of parts('valueText')) text(el, values.join(', '));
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
    select,
    combobox,
    slider,
};
