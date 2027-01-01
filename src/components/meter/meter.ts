import * as zag from '@zag-js/meter';
import { formatValue } from '../../core/format-value';
import { translation } from '../../core/translations';
import { defineComponent } from '../../core/zag-component';

export class Meter extends defineComponent('meter', zag, {
    translations: {
        value: translation(({ formatter, ...details }: zag.ValueTranslationDetails) => ({
            ...details,
            formatted: formatValue(details, formatter),
        })),
    },
    texts: { valueText: api => api.valueAsString },
}) {}
