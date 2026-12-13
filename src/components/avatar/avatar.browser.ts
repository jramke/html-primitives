// What only the browser knows before avatar mounts: a page rendered with state ships only this.
import { set, type PaintContext } from '../../paint/runtime';

type Status = 'loading' | 'loaded' | 'error';

export function show(parts: (part: string) => HTMLElement[], status: Status) {
    const loaded = status === 'loaded';
    for (const el of parts('root')) set(el, 'data-status', status);
    for (const el of parts('image')) {
        set(el, 'hidden', !loaded);
        set(el, 'data-state', loaded ? 'visible' : 'hidden');
    }
    for (const el of parts('fallback')) {
        set(el, 'hidden', loaded);
        set(el, 'data-state', loaded ? 'hidden' : 'visible');
    }
}

// as Zag checks an image: complete with a size is loaded, complete without one failed
const statusOf = (img: HTMLImageElement): Status | undefined =>
    !img.complete
        ? undefined
        : img.naturalWidth !== 0 && img.naturalHeight !== 0
          ? 'loaded'
          : 'error';

// the image as soon as it loaded, the component checks the same once it mounts
export function browser({ parts }: PaintContext): void {
    for (const img of parts('image') as HTMLImageElement[]) {
        const status = statusOf(img);
        if (status) show(parts, status);
        else {
            img.addEventListener('load', () => show(parts, statusOf(img) ?? 'loading'), {
                once: true,
            });
            img.addEventListener('error', () => show(parts, 'error'), { once: true });
        }
    }
}
