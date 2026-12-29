import { getHydrationData } from 'html-primitives';
import { proxy, snapshot } from 'valtio/vanilla';

export interface Todo {
    value: string;
    label: string;
    done: boolean;
}

// it starts with what the server has rendered
const { props } = getHydrationData('todos', 'todos')!;

export const state = proxy({ todos: props.todos as Todo[], filter: 'all' });

/** The todos the filter shows. A snapshot, so what you got stays as it is when the state changes. */
export function visible() {
    const { todos, filter } = snapshot(state);
    return todos.filter(todo => filter === 'all' || todo.done === (filter === 'done'));
}

const history: (readonly Todo[])[] = [];

// every change of the todos goes through here, so this is the place to tell your server about it
function change(edit: () => void) {
    const before = snapshot(state.todos);
    edit();
    if (snapshot(state.todos) !== before) history.push(before);
}

export function add(label: string) {
    change(() => state.todos.push({ value: crypto.randomUUID(), label, done: false }));
    // a new task is open, so this filter would hide it
    if (state.filter === 'done') state.filter = 'all';
}

export function rename(value: string, label: string) {
    change(() => (state.todos.find(todo => todo.value === value)!.label = label));
}

export function remove(value: string) {
    change(() => (state.todos = state.todos.filter(todo => todo.value !== value)));
}

/** Ticks these tasks and no other one the filter shows. */
export function tick(done: string[]) {
    const shown = new Set(visible().map(todo => todo.value));
    change(() => {
        for (const todo of state.todos) {
            if (shown.has(todo.value)) todo.done = done.includes(todo.value);
        }
    });
}

export function tickAll(done: boolean) {
    change(() => {
        for (const todo of state.todos) todo.done = done;
    });
}

export function clearDone() {
    if (!state.todos.some(todo => todo.done)) return;
    change(() => (state.todos = state.todos.filter(todo => !todo.done)));
}

export const canUndo = () => history.length > 0;

export function undo() {
    const before = history.pop();
    // a snapshot is read-only, and the state has to change again
    if (before) state.todos = structuredClone(before) as Todo[];
}
