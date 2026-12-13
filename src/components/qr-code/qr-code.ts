import * as zag from '@zag-js/qr-code';
import { defineComponent } from '../../core/zag-component';

/**
 * A QR code. Zag encodes the value into the `d` of the pattern: rendered with state the server
 * writes it, without state it shows once the component mounts.
 */
export class QrCode extends defineComponent('qrCode', zag, {
    keys: { downloadTrigger: ['fileName', 'mimeType'] },
}) {}
