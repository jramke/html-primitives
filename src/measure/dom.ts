/** Adds or removes a bare attribute. */
export function flag(el: Element, name: string, on: boolean): void {
    el.toggleAttribute(name, on);
}

/** Sets the text of an element, only when it differs. */
export function text(el: Element, value: string): void {
    if (el.textContent !== value) el.textContent = value;
}

export function styles(el: HTMLElement, declarations: Record<string, string>): void {
    for (const [name, value] of Object.entries(declarations)) el.style.setProperty(name, value);
}

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/**
 * Shows an indicator over the element it marks, as Zag places it, and returns whether it could:
 * `measure` is called once the indicator shows, since its offset parent decides where it sits.
 */
export function placeIndicator(
    indicator: HTMLElement,
    vertical: boolean,
    measure: () => Rect | null
): boolean {
    indicator.hidden = false;
    styles(indicator, {
        position: 'absolute',
        ...(vertical ? { top: 'var(--top)' } : { left: 'var(--left)' }),
    });
    const rect = measure();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
        indicator.hidden = true;
        return false;
    }
    styles(indicator, {
        '--left': `${rect.x}px`,
        '--top': `${rect.y}px`,
        '--width': `${rect.width}px`,
        '--height': `${rect.height}px`,
    });
    return true;
}
