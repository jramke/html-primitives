// The indicator of Tabs and RadioGroup, as the component measures it.

/** Zag's static style of a measured indicator: placed by `--left` or `--top`. */
export function indicatorStyle(el: HTMLElement, vertical: boolean): void {
    el.style.position = 'absolute';
    el.style.setProperty(vertical ? 'top' : 'left', vertical ? 'var(--top)' : 'var(--left)');
}

/**
 * Shows an indicator over the element it marks, and returns whether it could measure it, as the component measures it when it mounts:
 * `--left`, `--top`, `--width` and `--height`. The rect comes from `measure`, called once the
 * indicator shows, since its offset parent decides where it sits.
 */
export function placeIndicator(
    indicator: HTMLElement,
    measure: () => { x: number; y: number; width: number; height: number } | null
): boolean {
    indicator.hidden = false;
    const rect = measure();
    if (!rect || (rect.x === 0 && rect.y === 0 && rect.width === 0 && rect.height === 0)) {
        indicator.hidden = true;
        return false;
    }
    indicator.style.setProperty('--left', `${rect.x}px`);
    indicator.style.setProperty('--top', `${rect.y}px`);
    indicator.style.setProperty('--width', `${rect.width}px`);
    indicator.style.setProperty('--height', `${rect.height}px`);
    return true;
}
