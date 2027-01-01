import * as zag from '@zag-js/carousel';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class Carousel extends defineComponent('carousel', zag, {
    translations: {
        indicator: translation((index: number) => ({ number: index + 1 })),
        item: translation((index: number, count: number) => ({ number: index + 1, count })),
        progressText: translation(({ page, totalPages }: zag.ProgressTextDetails) => ({
            page,
            totalPages,
        })),
    },
}) {}
