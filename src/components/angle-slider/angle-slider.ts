import * as zag from '@zag-js/angle-slider';
import { defineComponent } from '../../core/zag-component';

export class AngleSlider extends defineComponent('angleSlider', zag, {
    control: 'thumb',
    texts: { valueText: api => String(api.value) },
}) {}
