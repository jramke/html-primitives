// The contracts of the components of a project, for the Vite plugin: Node only.

import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ResolvedConfig } from 'vite';
import type { ComponentClass, Contract } from '../contract';
import { PropTypeReader, type Parse, type PropTypes } from './prop-types';

/** What `ownComponents()` needs of the Vite config of the project. */
export type ProjectConfig = Pick<ResolvedConfig, 'root'> & {
    resolve?: Pick<ResolvedConfig['resolve'], 'alias'>;
};

const isScript = (file: string) => !/\.(?:d|test|spec)\.\w+$/.test(file);

/**
 * The files `patterns` match that define a component. The others are not loaded: a script that
 * mounts components needs a browser.
 */
export function componentFiles(patterns: string | string[], root: string): string[] {
    return globSync(patterns, { cwd: root })
        .map(file => resolve(root, file))
        .filter(
            file =>
                isScript(file) &&
                /\bdefineComponent\s*\(|\bextends\s+ZagComponent\b/.test(readFileSync(file, 'utf8'))
        )
        .toSorted();
}

/**
 * Loads the component files of a project with its Vite, TypeScript and aliases included, and builds
 * the contracts of the classes they export.
 *
 * @returns The contracts by component name, and every file they come from.
 */
export async function ownComponents(
    patterns: string | string[],
    { root, resolve: { alias } = { alias: [] } }: ProjectConfig
): Promise<{ components: Contract['components']; files: Set<string> }> {
    const [vite, { createContract }] = await Promise.all([import('vite'), import('../contract')]);
    const files = new Set<string>();
    const classes = new Map<string, { module: string; Ctor: ComponentClass }>();
    const load = async (file: string) => {
        files.add(file);
        try {
            const { module, dependencies } = await vite.runnerImport<Record<string, unknown>>(
                file,
                {
                    root,
                    configFile: false,
                    logLevel: 'silent',
                    resolve: { alias },
                }
            );
            for (const dependency of dependencies) files.add(resolve(root, dependency));
            return Object.values(module);
        } catch (cause) {
            throw new Error(
                `[html-primitives] ${file} did not load: ${(cause as Error).message}. The file of a component is loaded without a browser, so keep mountAll() and what needs the page in another one.`,
                { cause }
            );
        }
    };
    const paths = componentFiles(patterns, root);
    const modules = await Promise.all(paths.map(load));
    // Vite 7 has no parser for TypeScript: the contract tries values for the props then
    const parse = (vite as { parseSync?: Parse }).parseSync;
    const reader = parse && new PropTypeReader(parse, alias);
    const types = new Map<string, PropTypes | undefined>();
    modules.forEach((exported, i) => {
        for (const value of exported) {
            const Ctor = value as ComponentClass;
            if (typeof Ctor !== 'function' || !Ctor.componentName || !Ctor.zag) continue;
            const module = paths[i].slice(root.length + 1).replaceAll('\\', '/');
            const other = classes.get(Ctor.componentName);
            if (other && other.Ctor !== Ctor) {
                throw new Error(
                    `[html-primitives] Two components are called "${Ctor.componentName}": ${other.module} and ${module}.`
                );
            }
            classes.set(Ctor.componentName, { module, Ctor });
            types.set(Ctor.componentName, reader?.read(paths[i], Ctor.componentName));
        }
    });
    // also the ones with types only, which nothing loads
    for (const file of reader?.files ?? []) files.add(file);
    const { contract } = createContract([...classes.values()], '', component => ({
        props: () => types.get(component)?.types,
        hasAllProps: types.get(component)?.isComplete,
    }));
    return { components: contract.components, files };
}
