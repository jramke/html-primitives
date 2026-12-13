import * as zag from '@zag-js/timer';
import { defineComponent } from '../../core/zag-component';

/** A Timer. Each `itemValue` shows its part of the time, by its `data-type`: `minutes`, `seconds`, … */
export class Timer extends defineComponent('timer', zag, {
    keys: { item: ['type'], itemValue: ['type'], itemLabel: ['type'], actionTrigger: ['action'] },
}) {
    render(): void {
        super.render();
        const time = this.api.formattedTime as unknown as Record<string, string>;
        for (const el of this.hydrator.queryAll('itemValue')) {
            const next = time[el.dataset.type ?? ''] ?? '';
            if (el.textContent !== next) el.textContent = next;
        }
    }
}
