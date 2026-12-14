import * as zag from '@zag-js/signature-pad';
import { defineComponent } from '../../core/zag-component';

const SVG = 'http://www.w3.org/2000/svg';

/**
 * A SignaturePad. Its strokes are Zag's: the component draws one `<path>` per stroke into the
 * segment, an `<svg>`, so they take its `fill`. A `<template>` inside an `<svg>` is not inert,
 * which is why there is none.
 */
export class SignaturePad extends defineComponent('signaturePad', zag, { control: 'control' }) {
    getPartArgs(part: string, el: HTMLElement): Record<string, unknown> | null {
        return part === 'segmentPath' ? null : super.getPartArgs(part, el);
    }

    render(): void {
        super.render();
        const { paths, currentPath } = this.api;
        const strokes = currentPath ? [...paths, currentPath] : paths;
        for (const segment of this.hydrator.queryAll('segment')) {
            const drawn = this.hydrator.queryAll('segmentPath', segment);
            strokes.forEach((path, index) => {
                const el =
                    drawn[index] ?? segment.appendChild(document.createElementNS(SVG, 'path'));
                this.spreadProps(
                    el as unknown as HTMLElement,
                    this.api.getSegmentPathProps({ path })
                );
            });
            for (const el of drawn.slice(strokes.length)) el.remove();
        }
    }
}
