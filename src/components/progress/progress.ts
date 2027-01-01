import * as zag from '@zag-js/progress';
import { formatValue } from '../../core/format-value';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class Progress extends defineComponent('progress', zag, {
    translations: {
        value: translation(
            ({ formatter, ...details }: zag.ValueTranslationDetails) => ({
                ...details,
                percent: details.value === null ? '' : details.percent,
                formatted: formatValue(details, formatter),
            }),
            ({ value }) => (value === null ? 'indeterminate' : 'other')
        ),
    },
    texts: { valueText: api => api.valueAsString },
}) {}
