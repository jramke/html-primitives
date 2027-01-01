import type { Globals } from './store';

/**
 * @internal
 *
 * `props` with the `locale` and `dir` of the globals where it has none. It only reads a prop there is a
 * default for: `contract.json` lists the props a component reads.
 */
export function withGlobals<Props extends object>(props: Props, globals: Globals): Props {
    const own = props as Record<string, unknown>;
    const defaults: Record<string, unknown> = {};
    for (const name of ['locale', 'dir']) {
        if (globals[name] != null && own[name] === undefined) defaults[name] = globals[name];
    }
    return Object.keys(defaults).length > 0 ? { ...props, ...defaults } : props;
}
