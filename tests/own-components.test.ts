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
const component = (name: string) => `
    import { defineComponent } from '@lib';
    import { machine } from './machine';
    export class Own extends defineComponent('${name}', {
        machine,
        connect: ({ prop, scope }: any) => ({
            getRootProps: () => ({ 'data-${name}-root': scope.id, 'data-disabled': prop('size') === 'large' ? '' : undefined }),
        }),
    } as any) {}`;
const machine = `
    import { createMachine } from '@zag-js/core';
    export const machine = createMachine<any>({ initialState: () => 'idle', states: { idle: {} } });`;
const config = () => ({ root, resolve: { alias: [{ find: '@lib', replacement: core }] } });

describe('ownComponents()', () => {
    it('builds the contract of the components a project exports, from their TypeScript', async () => {
        const { components } = await ownComponents('components/**/*.ts', {
            root: example,
            // the source: the tests run before the build
            resolve: { alias: [{ find: 'html-primitives', replacement: core }] },
        });
        expect(Object.keys(components)).toEqual(['like']);
        expect(components.like.module).toBe('components/like/like.ts');
        expect(components.like.props).toEqual({ defaultLiked: 'boolean' });
        expect(components.like.parts.thanks.firstState.hidden.when).toEqual({
            any: [{ prop: 'liked', not: true }],
        });
    });

    it('takes the aliases of the project, and watches what a component imports', async () => {
        write('machine.ts', machine);
        write('own.ts', component('own'));
        const { components, files } = await ownComponents('*.ts', config());
        expect(components.own.parts.root.firstState['data-disabled'].when).toEqual({
            any: [{ prop: 'size', is: 'large' }],
        });
        // no type says what the props are
        expect(components.own).not.toHaveProperty('props');
        // what the dev server watches
        expect([...files]).toEqual(
            expect.arrayContaining([join(root, 'own.ts'), join(root, 'machine.ts')])
        );
    });

    it('reads the types of the props, also from other files', async () => {
        write(
            'types/index.ts',
            `export type { Tone } from './tone.js';
             export interface Shared { tone?: Tone; hint?: string; secret?: boolean }
             import type { Tone } from './tone.js';`
        );
        write('types/tone.ts', `export type Tone = 'light' | ('dark' | undefined);`);
        write(
            'card.machine.ts',
            `import { createMachine } from '@lib';
             import type { Shared } from '@types';
             const SIZES = { small: false, 'extra-large': true } as const;
             type Props = Omit<Shared, 'secret'> & Partial<{ id: string; count: number }> & {
                 size?: keyof typeof SIZES;
                 tones?: Tones['all'];
                 votes: Record<string, number>;
                 onPick?(value: string): void;
             };
             interface Tones { all: Array<NonNullable<Shared['tone']>> | null }
             export interface CardSchema { props: Props; state: 'open' }
             export const machine = createMachine<CardSchema>({ initialState: () => 'open', states: { open: {} } });
             export const connect = ({ prop }: any) => ({
                 getRootProps: () => ({ hidden: SIZES[prop('size') as 'small'], disabled: prop('tone') === 'dark' && prop('count') > prop('votes') }),
             });`
        );
        write(
            'card.ts',
            `import { defineComponent } from '@lib';
             import * as card from './card.machine';
             export class Card extends defineComponent('card', { ...card }) {}`
        );
        const alias = [
            { find: '@lib', replacement: core },
            { find: '@types', replacement: join(root, 'types') },
        ];
        const { components, files } = await ownComponents('card.ts', { root, resolve: { alias } });
        expect(components.card.props).toEqual({
            hint: 'string',
            tone: '"light" | "dark"',
            count: 'number',
            size: '"small" | "extra-large"',
            tones: '("light" | "dark")[] | null',
            votes: 'Record<string, number>',
        });
        // the names of a table, which are in no comparison
        expect(components.card.parts.root.firstState.hidden.when).toEqual({
            any: [{ prop: 'size', is: 'extra-large' }],
        });
        // a file with types only is not loaded, and watched
        expect([...files]).toContain(join(root, 'types/tone.ts'));
    });

    it('does not say which props there are when a type comes from a package', async () => {
        write(
            'own.ts',
            `import type { ButtonProps } from 'some-package';
             import { createMachine, defineComponent } from '@lib';
             interface Schema { props: ButtonProps & { size?: 'small' | 'large' }; state: 'open' }
             const SIZES: Record<string, boolean> = { large: true };
             export class Own extends defineComponent('own', {
                 machine: createMachine<Schema>({ initialState: () => 'open', states: { open: {} } }),
                 connect: ({ prop }) => ({ getRootProps: () => ({ hidden: SIZES[prop('size')!] }) }),
             }) {}`
        );
        const { own } = (await ownComponents('own.ts', config())).components;
        expect(own).not.toHaveProperty('props');
        expect(own.parts.root.firstState.hidden.when).toEqual({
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
