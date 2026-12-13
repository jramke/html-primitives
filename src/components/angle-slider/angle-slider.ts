import * as zag from '@zag-js/angle-slider';
import { defineComponent } from '../../core/zag-component';

export class AngleSlider extends defineComponent('angleSlider', zag, {
    texts: { valueText: api => String(api.value) },
}) {}
