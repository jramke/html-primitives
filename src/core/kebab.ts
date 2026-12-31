/**
 * @internal
 *
 * The kebab form of a component or part name, by the rule of Zag's `createAnatomy()`, so a part of
 * your own component gets an attribute named like those of Zag's components.
 */
export function toKebabCase(value: string): string {
    return value
        .replace(/([A-Z])([A-Z])/g, '$1-$2')
        .replace(/([a-z])([A-Z])/g, '$1-$2')
        .replace(/[\s_]+/g, '-')
        .toLowerCase();
}

/**
 * @internal
 *
 * The name of a component in its part markers, `data-<name>-<part>`: kebab-case, without a namespace,
 * a dot as a dash. `toggleGroup` is `toggle-group`, `app:molecules.checkboxGroup` is
 * `molecules-checkbox-group`.
 */
export function markerName(name: string): string {
    return toKebabCase(name.slice(name.indexOf(':') + 1)).replaceAll('.', '-');
}

/** @internal What every part marker of a component starts with: `data-toggle-group-`. */
export function markerPrefix(name: string): string {
    return `data-${markerName(name)}-`;
}

/** @internal Whether `el` is a part of the instance `id` of the component with this `markerPrefix()`. */
export function hasMarker(el: Element, prefix: string, id: string): boolean {
    return el
        .getAttributeNames()
        .some(name => name.startsWith(prefix) && el.getAttribute(name) === id);
}

/**
 * @internal
 *
 * Throws for a component name that is not camelCase. One spelling everywhere (`toggleGroup`, as in
 * Fluid), so a name never has to be converted to find its hydration data or instances. A name can
 * have a namespace, `app:card`, which keeps two collections with a `card` apart in the hydration
 * data, and levels, `molecules.checkboxGroup`; neither is in the markers, see `markerName()`.
 */
export function assertComponentName(name: string): void {
    // a class without a `componentName` has none
    if (
        typeof name !== 'string' ||
        !/^(?:[a-zA-Z][\w-]*:)?[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*$/.test(name)
    ) {
        throw new Error(
            `[html-primitives] "${name}" is no camelCase component name, write it like "toggleGroup", "app:card" or "molecules.checkboxGroup".`
        );
    }
}
