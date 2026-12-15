import * as zag from '@zag-js/timer';
import { defineComponent } from '../../core/zag-component';

/** A Timer. Each `itemValue` shows its part of the time, by its `data-type`: `minutes`, `seconds`, … */
export class Timer extends defineComponent('timer', zag, {
    keys: { item: ['type'], itemValue: ['type'], itemLabel: ['type'], actionTrigger: ['action'] },
    texts: {
        itemValue: (api, { type }) =>
            api.formattedTime[type as keyof typeof api.formattedTime] ?? '',
    },
}) {}
