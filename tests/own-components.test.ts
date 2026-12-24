// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { componentFiles, ownComponents } from '../src/core/own-components';

const example = resolve(import.meta.dirname, '../examples/php');
const core = resolve(import.meta.dirname, '../src/index.ts');

// in the repository, where the imports of the files resolve
let root: string;
beforeEach(() => {
    root = mkdtempSync(join(import.meta.dirname, 'tmp-'));
});
afterEach(() => rmSync(root, { recursive: true }));

const write = (file: string, content: string) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
};
const component = (name: string, options = '{}') => `
    import { defineComponent } from '@lib';
    import { machine } from './machine';
    export class Own extends defineComponent('${name}', {
        machine,
        props: ['id', 'size'],
        connect: ({ prop, scope }: any) => ({
            getRootProps: () => ({ 'data-${name}-root': scope.id, 'data-disabled': prop('size') === 'large' ? '' : undefined }),
        }),
    } as any, ${options}) {}`;
const machine = `
    import { createMachine } from '@zag-js/core';
    export const machine = createMachine<any>({ initialState: () => 'idle', states: { idle: {} } });`;
const config = () => ({ root, resolve: { alias: [{ find: '@lib', replacement: core }] } });

describe('ownComponents()', () => {
    it('builds the contract of the components a project exports, from their TypeScript', async () => {
        const { components, files } = await ownComponents('components/**/*.ts', {
            root: example,
            // the source: the tests run before the build
            resolve: { alias: [{ find: 'html-primitives', replacement: core }] },
        });
        expect(Object.keys(components)).toEqual(['like']);
        expect(components.like.module).toBe('components/like/like.ts');
        expect(components.like.parts.thanks.firstState.hidden.when).toEqual({
            any: [{ prop: 'liked', not: true }],
        });
        // what the dev server watches
        expect(
            [...files]
                .filter(file => file.startsWith(example))
                .map(file => file.slice(example.length + 1))
                .toSorted()
        ).toEqual(['components/like/like.machine.ts', 'components/like/like.ts']);
    });

    it('takes the aliases of the project, and the types of props it cannot guess', async () => {
        write('machine.ts', machine);
        write('own.ts', component('own', `{ propTypes: { size: '"small" | "large"' } }`));
        const { components } = await ownComponents('*.ts', config());
        expect(components.own.parts.root.firstState['data-disabled'].when).toEqual({
            any: [{ prop: 'size', is: 'large' }],
        });
    });

    it('leaves scripts, tests and types alone', () => {
        write('entry.ts', `document.title = ''; mountAll('own', () => {});`);
        write('own.test.ts', component('own'));
        write('own.ts', component('own'));
        expect(componentFiles('**/*.ts', root)).toEqual([join(root, 'own.ts')]);
    });

    it('names the file that needs a browser, and two components of one name', async () => {
        write('machine.ts', machine);
        write('a.ts', component('own') + `\ndocument.title = '';`);
        await expect(ownComponents('*.ts', config())).rejects.toThrow(
            /a\.ts did not load: document is not defined/
        );
        write('a.ts', component('own'));
        write('b.ts', component('own'));
        await expect(ownComponents('*.ts', config())).rejects.toThrow(
            /Two components are called "own": a\.ts and b\.ts/
        );
    });
});
