import * as zag from '@zag-js/marquee';
import { defineComponent } from '../../core/zag-component';

/**
 * A Marquee. Its contents are a list, see `repeat()`: the server renders the first content, or
 * `api.contentCount` of them, and a `<template>` of the `content` part in the viewport, from which
 * the copies Zag asks for are cloned, with `autoFill` as many as fill the root.
 */
export class Marquee extends defineComponent('marquee', zag, {
    keys: { edge: ['side'] },
    lists: {
        contents: {
            in: 'viewport',
            entries: api =>
                Array.from({ length: api.contentCount }, (_, index) => ({
                    part: 'content',
                    index,
                    args: { index },
                })),
        },
    },
}) {}
