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
 * Throws for a component name that is not camelCase. One spelling everywhere (`toggleGroup`, as in
 * Fluid), so a name never has to be converted to find its hydration data or instances.
 */
export function assertComponentName(name: string): void {
    if (!/^[a-z][a-zA-Z0-9]*$/.test(name)) {
        throw new Error(
            `[vanilla-primitives] "${name}" is no camelCase component name, write it like "toggleGroup".`
        );
    }
}
