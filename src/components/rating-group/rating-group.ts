import * as zag from '@zag-js/rating-group';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class RatingGroup extends defineComponent('ratingGroup', zag, {
    control: 'control',
    translations: {
        ratingValueText: translation(
            (value: number) => ({ value }),
            value => value
        ),
    },
}) {}
