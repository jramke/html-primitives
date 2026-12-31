import * as zag from '@zag-js/image-cropper';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class ImageCropper extends defineComponent('imageCropper', zag, {
    translations: {
        previewDescription: translation(
            ({ zoom, rotation, crop }: zag.PreviewDescriptionDetails) => ({
                ...crop,
                zoom: Number((zoom ?? 1).toFixed(2)),
                rotation: Math.round(rotation ?? 0),
            })
        ),
        selectionLabel: translation(null, ({ shape }: zag.SelectionLabelDetails) => shape),
        selectionValueText: translation(
            ({ shape: _shape, ...rect }: zag.SelectionValueTextDetails) => rect,
            ({ shape }) => shape
        ),
    },
    keys: { handle: ['placement'], grid: ['axis'] },
}) {}
