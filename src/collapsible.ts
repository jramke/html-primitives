import * as zag from '@zag-js/collapsible';
import { defineComponent } from './core/zag-component';

export class Collapsible extends defineComponent('collapsible', zag) {
    init(): this {
        super.init();
        // Zag measures only when the state changes, so content open on load would close from a
        // `--height` of 0
        if (this.api.open) this.api.measureSize();
        return this;
    }
}
