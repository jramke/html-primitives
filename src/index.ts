export { mergeProps, normalizeProps } from '@zag-js/vanilla';
export { Component } from './core/component';
export { inject, provide } from './core/context';
export type { Provision } from './core/context';
export { debug } from './core/debug';
export { Markers } from './core/markers';
export type { DebugView } from './core/debug';
export type { BaseProps, ComponentOptions } from './core/component';
export { toListCollection } from './core/list-collection';
export type { CollectionWire } from './core/list-collection';
export { Machine } from './core/machine';
export {
    destroyWithin,
    getHydrationData,
    getInstance,
    mount,
    mountAll,
    mountWithin,
} from './core/mount';
export type { ComponentClass, MountCallback, MountData } from './core/mount';
export { spreadProps, spreadTextControlProps } from './core/spread-props';
export type { HydrationData, HydrationEntry } from './core/store';
export { Template } from './core/template';
export { repeat } from './core/list';
export { templateFor } from './core/repeat';
export type { Entry, RepeatHost } from './core/repeat';
export type { TemplateOptions } from './core/template';
export { defineComponent, ZagComponent } from './core/zag-component';
export type {
    DefineComponentOptions,
    FieldContext,
    ListOf,
    PartContext,
    PartOverrides,
    PartKeys,
    PartName,
    PartTexts,
    ZagApi,
    ZagModule,
    ZagProps,
} from './core/zag-component';
