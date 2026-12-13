import * as zag from '@zag-js/meter';
import { defineComponent } from '../../core/zag-component';

export class Meter extends defineComponent('meter', zag, {
    texts: { valueText: api => api.valueAsString },
}) {}
