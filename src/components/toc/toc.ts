import * as zag from '@zag-js/toc';
import type { Attrs } from '@zag-js/vanilla';
import { defineComponent } from '../../core/zag-component';

/**
 * A table of contents. Its `items` are plain data, so they travel. An item and its link find
 * their item by `data-value`. `scrollEl` is a function: pass it in the browser.
 */
export class Toc extends defineComponent('toc', zag) {
    getPartProps(part: string, args: Record<string, unknown>): Attrs | undefined {
        if (part !== 'item' && part !== 'link') return super.getPartProps(part, args);
        const value = (args.item as zag.TocItem | undefined)?.value ?? args.value;
        const item = this.api.items.find(entry => entry.value === value);
        if (!item) return undefined;
        return { ...super.getPartProps(part, { item }), 'data-value': item.value };
    }
}
