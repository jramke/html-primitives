import * as zag from '@zag-js/progress';
import { defineComponent } from './core/zag-component';

/** A Progress. It writes the value into its value text, see `getValueText()`. */
export class Progress extends defineComponent('progress', zag) {
    /** The text of the value text part, Zag's `valueAsString` (`40%`). Override it for another format. */
    getValueText(): string {
        return this.api.valueAsString;
    }

    render(): void {
        super.render();
        const text = this.getValueText();
        for (const el of this.queryAll('valueText')) {
            if (el.textContent !== text) el.textContent = text;
        }
    }
}
