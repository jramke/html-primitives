import { defineComponent } from 'html-primitives';
import { connect, machine, props } from './quiz.machine';

export class Quiz extends defineComponent('quiz', { machine, connect, props }) {}
