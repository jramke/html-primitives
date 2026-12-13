import * as zag from '@zag-js/slider';
import { defineComponent } from '../../core/zag-component';

export class Slider extends defineComponent('slider', zag, {
    texts: { valueText: api => api.value.join(', ') },
}) {}
