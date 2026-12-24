import { defineComponent } from 'html-primitives';
import { anatomy, connect, machine, props } from './like.machine';

export class Like extends defineComponent('like', { anatomy, machine, connect, props }) {}
