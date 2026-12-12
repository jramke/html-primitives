import { paintPage, startPainting, type Paint } from './runtime';

declare global {
    interface Window {
        /** Set by `dist/paint/runtime.js`: the snippet of a component adds its paint function. */
        vanillaPrimitivesPaint?: { add(name: string, paint: Paint): void };
    }
}

/**
 * @internal
 *
 * Starts painting with no paint function, and lets the snippets of the components add theirs:
 * `dist/paint/runtime.js`, then `dist/paint/<component>.js` for each component of the page.
 */
export function installPainting(): void {
    if (window.vanillaPrimitivesPaint) return;
    const paints: Record<string, Paint> = {};
    startPainting(paints);
    window.vanillaPrimitivesPaint = {
        add(name, paint) {
            paints[name] = paint;
            // the markup of the component the parser reached before this snippet ran
            if (document.readyState === 'loading') paintPage({ [name]: paint });
        },
    };
}

/** @internal Adds the paint function of a snippet. */
export function addPaint(name: string, paint: Paint): void {
    if (window.vanillaPrimitivesPaint) window.vanillaPrimitivesPaint.add(name, paint);
    else
        console.warn(
            `[vanilla-primitives] The paint snippet of ${name} runs before paint/runtime.js.`
        );
}
