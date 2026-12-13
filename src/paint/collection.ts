import { wireDisabled, wireLabel, wireValue, type CollectionWire } from '../core/collection-wire';
import { set, type PaintContext } from './runtime';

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
