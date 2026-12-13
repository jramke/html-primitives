import * as zag from '@zag-js/marquee';
import { defineComponent } from '../../core/zag-component';
import { fitCopies } from './marquee.copies';

/**
 * A Marquee. Render its content once, or `api.contentCount` times on a server that runs
 * JavaScript: the component makes as many copies of the first content as Zag asks for, with
 * `autoFill` as many as fill the root.
 */
export class Marquee extends defineComponent('marquee', zag, {
    keys: { edge: ['side'] },
}) {
    render(): void {
        fitCopies(this.hydrator.queryAll('content'), this.api.contentCount);
        super.render();
    }
}
