import { describe, expect, test } from 'vitest';
import { toListCollection, type CollectionWire } from '../src';
import { wireGroups } from '../src/core/collection-wire';
import cases from './fixtures/list-collection.json';

// The vectors the PHP ListCollection of fluid-primitives runs too: what a server renders from the
// wire shape and what the browser works with must be the same items.
describe('a collection read from its wire shape', () => {
    test.each(cases)('$name', ({ wire, expected }) => {
        const collection = toListCollection(wire as CollectionWire);

        const items = collection.items;
        expect(items.map(item => collection.getItemValue(item))).toEqual(expected.values);
        expect(items.map(item => collection.stringifyItem(item))).toEqual(expected.labels);
        expect(items.map(item => collection.getItemDisabled(item))).toEqual(expected.disabled);
        expect(
            collection
                .group()
                .map(([key, group]) => [key, group.map(item => collection.getItemValue(item))])
        ).toEqual(expected.groups);
        // the same groups without Zag, as the paint step reads them
        expect(wireGroups(wire as CollectionWire)).toEqual(expected.groups);
    });
});
