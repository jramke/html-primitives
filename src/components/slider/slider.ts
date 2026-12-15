import * as zag from '@zag-js/slider';
import { defineComponent } from '../../core/zag-component';

export class Slider extends defineComponent('slider', zag, {
    control: 'thumb',
    texts: {
        valueText: api => api.value.join(', '),
        draggingIndicator: (api, { index }) => String(api.getThumbValue(Number(index ?? 0))),
    },
}) {
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        const args = super.getPartArgs(part, el);
        // Zag compares the value of a marker with the numbers of the thumbs
        return part === 'marker' && args ? { ...args, value: Number(args.value) } : args;
    }
}
