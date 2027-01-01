import * as zag from '@zag-js/tags-input';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

/**
 * A TagsInput. Its tags are a list, see `repeat()`: the server renders the tags it has, and a
 * `<template>` of the `item` part in the control, before the input, from which a tag added in the
 * browser is cloned. A tag is keyed by its value.
 */
export class TagsInput extends defineComponent('tagsInput', zag, {
    translations: {
        deleteTagTriggerLabel: translation((value: string) => ({ value })),
        tagSelected: translation((value: string) => ({ value })),
        tagAdded: translation((value: string) => ({ value })),
        tagEdited: translation((value: string) => ({ value })),
        tagUpdated: translation((value: string) => ({ value })),
        tagDeleted: translation((value: string) => ({ value })),
        tagsPasted: translation(
            (values: string[]) => ({ count: values.length, values: values.join(', ') }),
            values => values.length
        ),
        inputLabel: translation(
            (count: number) => ({ count }),
            count => count
        ),
    },
    control: 'input',
    lists: {
        items: {
            in: 'control',
            entries: api =>
                api.value.map((value, index) => ({ part: 'item', value, args: { index, value } })),
        },
    },
    texts: { itemText: (_api, args) => String(args.value ?? '') },
}) {}
