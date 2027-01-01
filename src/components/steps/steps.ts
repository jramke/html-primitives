import * as zag from '@zag-js/steps';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class Steps extends defineComponent('steps', zag, {
    translations: {
        progressText: translation(
            ({ index, count, percent, title }: zag.ProgressTextDetails) => ({
                number: index + 1,
                count,
                percent,
                title,
            }),
            ({ complete }) => (complete ? 'complete' : 'other')
        ),
    },
}) {}
