import { createAnatomy } from '@zag-js/anatomy';
import { createMachine } from '@zag-js/core';
import { describe, expect, it } from 'vitest';
import { defineComponent } from '../src';
import { FieldArray } from '../src/components/field-array/field-array';
import { FileUpload } from '../src/components/file-upload/file-upload';
import { Select } from '../src/components/select/select';
import { Tabs } from '../src/components/tabs/tabs';
import { contractOf } from '../src/contract';
import { createCollector } from '../src/ssr';

const module = {
    machine: createMachine<any>({ initialState: () => 'idle', states: { idle: {} } }),
    connect: () => ({ getRootProps: () => ({}) }),
};

// `pnpm types` fails when one of these is no error
it('a component of your own is typed by its machine', () => {
    interface LikeSchema {
        props: { id: string; defaultLiked?: boolean };
        state: 'idle' | 'liked';
        event: { type: 'TOGGLE' };
    }
    const machine = createMachine<LikeSchema>({
        initialState: () => 'idle',
        states: { idle: { on: { TOGGLE: { target: 'liked' } } }, liked: {} },
    });
    class Like extends defineComponent('like', {
        machine,
        connect: ({ state, send, prop }) => ({
            liked: state.matches('liked'),
            // @ts-expect-error a typo
            typo: state.matches('lked'),
            // @ts-expect-error no such prop
            missing: prop('defaultLikd'),
            // @ts-expect-error a typo
            getTriggerProps: () => ({ onClick: () => send({ type: 'TOGLE' }) }),
        }),
    }) {}
    const typed = () => {
        const liked: boolean = new Like({ id: 'l', defaultLiked: true }).api.liked;
        // @ts-expect-error not a boolean
        new Like({ defaultLiked: 'yes' });
        // @ts-expect-error no such prop
        defineComponent('like', { machine, connect: () => ({}), props: ['defaultLikd'] });
        return liked;
    };
    expect(typed).toBeTypeOf('function');
});

describe('the names of the parts', () => {
    // `pnpm types` fails when one of these is no error
    it('are typed on an instance and on the server', () => {
        const typed = (tabs: Tabs, select: Select, upload: FileUpload) => {
            tabs.part('trigger');
            select.parts('hiddenSelect');
            upload.optionalPart('emptyState');
            // @ts-expect-error a typo
            tabs.part('triger');
            // @ts-expect-error a part of another component
            select.parts('trigger-item');
            // @ts-expect-error a typo
            tabs.selector('triger');
            // @ts-expect-error a typo
            upload.optionalPart('emptyStat');
            const html = Tabs.ssr(createCollector(), {});
            // @ts-expect-error a typo
            html.part('triger');
            // @ts-expect-error a typo
            html.template('triger');
        };
        expect(typed).toBeTypeOf('function');
    });

    it('throw on the server for one the component does not have', () => {
        const tabs = Tabs.ssr(createCollector(), { id: 't' });
        expect(tabs.part('trigger')).toEqual({ 'data-tabs-trigger': 't' });
        expect(() => tabs.part('triger' as any)).toThrow(/tabs has no part "triger". It has: root/);
        expect(() => tabs.template('triger' as any)).toThrow(/no part "triger"/);
    });

    it('include the ones you name for elements of your own', () => {
        const tabs = Tabs.ssr(createCollector(), { id: 't' }, { extraParts: ['step'] });
        expect(tabs.part('step')).toEqual({ 'data-tabs-step': 't' });
        expect(tabs.part('trigger')).toEqual({ 'data-tabs-trigger': 't' });
        // @ts-expect-error a typo
        expect(() => tabs.part('stepp')).toThrow(/no part "stepp"/);
    });

    it('come from the anatomy of a component of your own, and are free without one', () => {
        const anatomy = createAnatomy('card', ['root']);
        class Card extends defineComponent('card', { ...module, anatomy }) {}
        class Loose extends defineComponent('loose', module) {}
        const card = Card.ssr(createCollector(), { id: 'c' });
        // @ts-expect-error not in the anatomy
        expect(() => card.part('close')).toThrow(/no part "close"/);
        const loose = Loose.ssr(createCollector(), { id: 'l' });
        expect(loose.part('close')).toEqual({ 'data-loose-close': 'l' });
    });

    it('are all in the contract, also the ones without a getter', () => {
        expect(contractOf(FileUpload).parts.emptyState).toEqual({
            marker: 'data-file-upload-empty-state',
            keys: [],
            firstState: {},
        });
        expect(contractOf(FieldArray).parts.item.keys).toEqual(['value']);
    });
});
