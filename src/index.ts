export { mergeProps, normalizeProps } from '@zag-js/vanilla';
export { Component } from './core/component';
export { debug } from './core/debug';
export { ComponentHydrator } from './core/hydrator';
export type { DebugView } from './core/debug';
export type { BaseProps, ComponentOptions } from './core/component';
export { toListCollection } from './core/list-collection';
export type { CollectionWire } from './core/list-collection';
export { Machine } from './core/machine';
export { destroyWithin, getInstance, mount, mountAll, mountWithin } from './core/mount';
export type { ComponentClass, MountCallback, MountData } from './core/mount';
export { spreadProps, spreadTextControlProps } from './core/spread-props';
export type { HydrationData, HydrationEntry } from './core/store';
export { Template } from './core/template';
export type { TemplateOptions } from './core/template';
export { uid } from './core/uid';
export { defineComponent, ZagComponent } from './core/zag-component';
export type {
    DefineComponentOptions,
    PartKeys,
    PartName,
    PartTexts,
    ZagApi,
    ZagModule,
    ZagProps,
} from './core/zag-component';
