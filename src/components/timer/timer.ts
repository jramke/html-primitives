import * as zag from '@zag-js/timer';
import { defineComponent } from '../../core/zag-component';

export class Timer extends defineComponent('timer', zag, {
    keys: { item: ['type'], itemValue: ['type'], itemLabel: ['type'], actionTrigger: ['action'] },
}) {}
