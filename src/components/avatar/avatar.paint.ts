import { set, type Paint } from '../../paint/runtime';

const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth !== 0;

function show(parts: (part: string) => HTMLElement[], isLoaded: boolean) {
    for (const el of parts('image')) {
        set(el, 'hidden', !isLoaded);
        set(el, 'data-state', isLoaded ? 'visible' : 'hidden');
    }
    for (const el of parts('fallback')) {
        set(el, 'hidden', isLoaded);
        set(el, 'data-state', isLoaded ? 'hidden' : 'visible');
    }
}

// The initial state before it mounts, as Zag renders it: tests/paint.test.ts holds it against Zag.
// The fallback shows until the image loaded.
export const paint: Paint = {
    attributes: ['hidden', 'data-state'],
    paint({ parts }) {
        show(parts, false);
    },
    // the image as soon as it loaded, the component checks the same once it mounts
    browser({ parts }) {
        for (const img of parts('image') as HTMLImageElement[]) {
            if (loaded(img)) show(parts, true);
            else
                img.addEventListener('load', () => loaded(img) && show(parts, true), {
                    once: true,
                });
        }
    },
};
