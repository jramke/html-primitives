import * as zag from '@zag-js/image-cropper';
import { defineComponent } from '../../core/zag-component';

export class ImageCropper extends defineComponent('imageCropper', zag, {
    keys: { handle: ['placement'], grid: ['axis'] },
}) {}
