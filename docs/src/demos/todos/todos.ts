import { mount, mountAll } from 'html-primitives';
import { Checkbox } from 'html-primitives/checkbox';
import { Editable } from 'html-primitives/editable';
import { Field } from 'html-primitives/field';
import { Form } from 'html-primitives/form';
import { GridList } from 'html-primitives/gridlist';
import { ToggleGroup } from 'html-primitives/toggle-group';

export interface Todo {
    value: string;
    label: string;
    done: boolean;
}

mountAll('todos', ({ props, part, selector }) => {
    // the state
    let todos: Todo[] = props.todos;
    let filter = 'all';
    const history: Todo[][] = [];

    // the only way to change the todos, and the place to tell your server about it
    function change(next: Todo[]) {
        history.push(todos);
        todos = next;
        render();
    }

    const update = (value: string, changes: Partial<Todo>) =>
        change(todos.map(todo => (todo.value === value ? { ...todo, ...changes } : todo)));
    const remove = (value: string) => change(todos.filter(todo => todo.value !== value));

    // everything that shows the state
    function render() {
        const items = todos.filter(todo => filter === 'all' || todo.done === (filter === 'done'));
        const done = todos.filter(todo => todo.done);
        const open = todos.length - done.length;

        const focused = document.activeElement?.closest<HTMLElement>(list.selector('item'));
        const row = focused?.dataset.value;
        const { collection } = list.api;
        const neighbour = row && (collection.getNextValue(row) ?? collection.getPreviousValue(row));

        list.updateProps({ collection: { items }, value: done.map(todo => todo.value) });
        all.updateProps({ checked: done.length > 0 && (open === 0 || 'indeterminate') });
        for (const { value, label } of items) {
            const title = titles.get(value);
            if (title && title.api.value !== label) title.api.setValue(label);
        }
        part('count')!.textContent = `${open} ${open === 1 ? 'task' : 'tasks'} left`;
        part('undo')!.ariaDisabled = String(history.length === 0);
        part('clear')!.ariaDisabled = String(done.length === 0);

        // a row that left takes the focus with it, so the one next to it gets it
        if (row && !items.some(item => item.value === row)) {
            if (neighbour) list.api.setFocusedValue(neighbour);
            else part('input')!.focus();
        }
    }

    const list = mount<GridList>('gridlist', 'todos-list', ({ props }) =>
        new GridList({
            ...props,
            escapeKeyBehavior: 'none',
            // a row is called like its task, and not like the buttons in it
            parts: { item: ({ next, args }) => ({ ...next(), 'aria-label': args.item.label }) },
            onValueChange: ({ value }) => {
                const visible = list.api.collection;
                change(
                    todos.map(todo =>
                        visible.has(todo.value)
                            ? { ...todo, done: value.includes(todo.value) }
                            : todo
                    )
                );
            },
        }).init()
    )!;

    const all = mount<Checkbox>('checkbox', 'todos-all', ({ props }) =>
        new Checkbox({
            ...props,
            checked: props.defaultChecked,
            onCheckedChange: () => {
                const done = todos.some(todo => !todo.done);
                change(todos.map(todo => ({ ...todo, done })));
            },
        }).init()
    )!;

    const filters = mount<ToggleGroup>('toggleGroup', 'todos-filter', ({ props }) =>
        new ToggleGroup({
            ...props,
            onValueChange: ({ value }) => {
                filter = value[0]!;
                render();
            },
        }).init()
    )!;

    // one title per row, also for the rows that come later
    const titles = new Map<string, Editable>();
    mountAll('editable', ({ props, part, signal }) => {
        const { value } = part('root')!.closest<HTMLElement>(list.selector('item'))!.dataset;
        const title = new Editable({
            ...props,
            defaultValue: todos.find(todo => todo.value === value)!.label,
            onValueCommit: details => {
                const label = details.value.trim();
                if (label) update(value!, { label });
                else remove(value!);
            },
            // read as the task, while the button next to it says "Rename"
            parts: { preview: ({ next }) => ({ ...next(), 'aria-label': undefined }) },
        }).init();
        // the row listens to keys and clicks too: an arrow key moves the cursor here, not the row
        const stop = (event: Event) => event.stopPropagation();
        part('input')!.addEventListener('keydown', stop, { signal });
        part('editTrigger')!.addEventListener('click', stop, { signal });
        titles.set(value!, title);
        signal.addEventListener('abort', () => titles.delete(value!));
        return title;
    });

    mount<Field>('field', 'todos-task', ({ props }) =>
        new Field({
            ...props,
            validate: ({ value }) => {
                const label = String(value).trim().toLowerCase();
                if (!label) return 'Write down what to do first.';
                const known = todos.some(todo => todo.label.toLowerCase() === label);
                return known ? 'This is on the list already.' : null;
            },
        }).init()
    );
    mount<Form>('form', 'todos-form', ({ props }) =>
        new Form({
            ...props,
            // runs when the field is valid
            onSubmit: ({ values, api }) => {
                const label = String(values.get('task')).trim();
                if (filter === 'done') filters.api.setValue(['all']);
                change([...todos, { value: crypto.randomUUID(), label, done: false }]);
                api.reset();
                return true;
            },
        }).init()
    );

    part('root')!.addEventListener('click', ({ target }) => {
        const button = (target as Element).closest<HTMLElement>(selector('delete'));
        if (button) remove(button.dataset.value!);
    });
    part('clear')!.addEventListener('click', () => {
        if (todos.some(todo => todo.done)) change(todos.filter(todo => !todo.done));
    });
    part('undo')!.addEventListener('click', () => {
        todos = history.pop() ?? todos;
        render();
    });
});
