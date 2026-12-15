/** Tells the Field and the form around a control of a change Zag made without an event. */
export function dispatchChange(controlEl: Element | null): void {
    controlEl?.dispatchEvent(new Event('change', { bubbles: true }));
}
