import * as zag from '@zag-js/slider';
import { defineComponent } from './core/zag-component';

/** A Slider. It writes the value into its value text, see `getValueText()`. */
export class Slider extends defineComponent('slider', zag) {
    /** The text of the value text part. Override it for another format. */
    getValueText(): string {
        return this.api.value.join(', ');
    }

    render(): void {
        super.render();
        const text = this.getValueText();
        for (const el of this.queryAll('valueText')) {
            if (el.textContent !== text) el.textContent = text;
        }
    }
}
