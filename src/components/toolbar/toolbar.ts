import * as zag from '@zag-js/toolbar';
import type { Attrs } from '@zag-js/vanilla';
import { defineComponent } from '../../core/zag-component';

/**
 * A Toolbar. A button, a link and an input are all of Zag's `item` part, each with a getter of its
 * own, and the element picks it in the browser: an `<a>` gets `link`, an `<input>` gets `input`.
 * With state, render them with `item({ value })`, `link({ value })` and `input({ value })`; without,
 * mark all three as `item`.
 */
export class Toolbar extends defineComponent('toolbar', zag) {
    getPartProps(part: string, args: Record<string, unknown>, el?: HTMLElement): Attrs | undefined {
        if (part !== 'item' || !el) return super.getPartProps(part, args, el);
        const getter = el.localName === 'a' ? 'link' : el.localName === 'input' ? 'input' : 'item';
        return super.getPartProps(getter, args, el);
    }
}
