/**
 * @internal
 *
 * Throws for a prop or a global that would not arrive in the browser as it was passed: the hydration
 * data is JSON, so a function is dropped and a class instance (a `ListCollection`, a `Date`) is not
 * itself.
 */
export function assertJson(value: unknown, path: string, kind: 'prop' | 'global'): void {
    if (typeof value === 'function') {
        throw new Error(
            `[html-primitives] The ${kind} \`${path}\` is a function, which the hydration data cannot carry.` +
                (kind === 'prop' ? ' Pass it in the browser, in the mountAll() callback.' : '')
        );
    }
    if (value === null || typeof value !== 'object') return;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== Array.prototype && proto !== null) {
        throw new Error(
            `[html-primitives] The ${kind} \`${path}\` is a ${proto.constructor?.name ?? 'class instance'}, which the hydration data cannot carry. Pass plain data${kind === 'prop' ? ', e.g. the wire shape of a collection' : ''}.`
        );
    }
    for (const [key, item] of Object.entries(value)) assertJson(item, `${path}.${key}`, kind);
}
