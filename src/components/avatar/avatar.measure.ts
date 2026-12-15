import type { Measure } from '../../measure/page';

// the images that wait for their `load` already: this runs once per frame
const waiting = new WeakSet<HTMLImageElement>();

/** The image as soon as it loaded, the fallback until then. */
export const measure: Measure = parts => {
    const image = parts.query<HTMLImageElement>('image');
    if (!image) return;

    const show = (status: 'loading' | 'loaded' | 'error') => {
        const loaded = status === 'loaded';
        parts.query('root')?.setAttribute('data-status', status);
        for (const [part, visible] of [
            ['image', loaded],
            ['fallback', !loaded],
        ] as const) {
            for (const el of parts.queryAll(part)) {
                el.hidden = !visible;
                el.dataset.state = visible ? 'visible' : 'hidden';
            }
        }
    };
    // as Zag checks an image: complete with a size is loaded, complete without one failed
    if (image.complete) return show(image.naturalWidth && image.naturalHeight ? 'loaded' : 'error');
    if (waiting.has(image)) return;
    waiting.add(image);
    show('loading');
    image.addEventListener('load', () => show('loaded'), { once: true });
    image.addEventListener('error', () => show('error'), { once: true });
};
