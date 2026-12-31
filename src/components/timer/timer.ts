import * as zag from '@zag-js/timer';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

/** A Timer. Each `itemValue` shows its part of the time, by its `data-type`: `minutes`, `seconds`, … */
export class Timer extends defineComponent('timer', zag, {
    translations: {
        areaLabel: translation((time: zag.Time, formatted: zag.Time<string>) => ({
            ...formatted,
            days: time.days,
        })),
    },
    keys: { item: ['type'], itemValue: ['type'], itemLabel: ['type'], actionTrigger: ['action'] },
    texts: {
        itemValue: (api, { type }) =>
            api.formattedTime[type as keyof typeof api.formattedTime] ?? '',
    },
}) {}
