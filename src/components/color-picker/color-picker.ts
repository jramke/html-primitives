import * as zag from '@zag-js/color-picker';
import type { BaseProps } from '../../core/component';
import { defineComponent } from '../../core/zag-component';

type Colors = 'value' | 'defaultValue';

/** The props of a ColorPicker: Zag's, with colors that can also be strings, `#3b82f6` or `hsl(…)`. */
export type ColorPickerProps = Partial<Omit<zag.Props, Colors>> &
    BaseProps & { [key in Colors]?: string | zag.Color };

const color = (value: string | zag.Color | undefined) =>
    typeof value === 'string' ? zag.parse(value) : value;

/**
 * A ColorPicker. Its colors are strings on the server, `#3b82f6`, `rgb(…)` or `hsl(…)`, and
 * `Color`s in the browser. A channel slider and its parts are told apart by `data-channel` and
 * `data-orientation`, a swatch by its `data-value`.
 */
export class ColorPicker extends defineComponent('colorPicker', zag, {
    control: 'trigger',
    keys: {
        area: ['xChannel', 'yChannel'],
        areaBackground: ['xChannel', 'yChannel'],
        areaThumb: ['xChannel', 'yChannel'],
        channelSlider: ['channel', 'orientation'],
        channelSliderTrack: ['channel', 'orientation'],
        channelSliderThumb: ['channel', 'orientation'],
        channelSliderLabel: ['channel'],
        channelSliderValueText: ['channel'],
        channelInput: ['channel', 'orientation'],
        transparencyGrid: ['size'],
    },
}) {
    transformProps(props: ColorPickerProps): any {
        return { ...props, value: color(props.value), defaultValue: color(props.defaultValue) };
    }
}
