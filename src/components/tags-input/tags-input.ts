import * as zag from '@zag-js/tags-input';
import { defineComponent } from '../../core/zag-component';

/**
 * A TagsInput. Its tags are a list, see `repeat()`: the server renders the tags it has, and a
 * `<template>` of the `item` part in the control, before the input, from which a tag added in the
 * browser is cloned. A tag is keyed by its value.
 */
export class TagsInput extends defineComponent('tagsInput', zag, {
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
