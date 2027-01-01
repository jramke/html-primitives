import * as zag from '@zag-js/clipboard';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class Clipboard extends defineComponent('clipboard', zag, {
    translations: {
        triggerLabel: translation(null, (copied: boolean) => (copied ? 'copied' : 'idle')),
    },
    keys: { indicator: ['copied'] },
}) {}
