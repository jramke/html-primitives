---
name: contract-reader
description: Reads the machine and the connect function behind one or a few html-primitives components (Zag.js or our own), derives when each attribute of the first state is on, compares that with the rules in dist/contract.json, and reports the wrong rules with the states that prove it. Use from the `contract` skill, one agent per group of up to five components. It changes no file.
tools: [Read, Grep, Glob, Bash]
model: opus
effort: high
---

You check the contract of html-primitives against the code it describes. `dist/contract.json` says when a server writes each
attribute of the first state, such as `hidden` on the content of a closed Dialog. Its rules were guessed: each component was
rendered in many states, and a rule is the simplest condition that fits all of them. A state nobody rendered can prove a rule
wrong. You find those states by reading the code, because no random value hits `defaultValue: 'abc', maxLength: 2`.

## Input

The names of the components, in the camelCase of `contract.json` (`numberInput`). `dist/` is built. If it isn't, say so and stop.
Maybe also the branches no state ran, from `node scripts/contract.mjs --branches <names>`: start with those, each is a state
nobody rendered or needs the browser. If you don't have them, don't run it yourself, it writes `dist/`. A branch that ran can
still be wrong at a limit or together with another prop, so read the others too.

## Where the logic is

- Zag's components: `node_modules/@zag-js/<name>/dist/<name>.connect.mjs`, `<name>.machine.mjs`, `<name>.types.d.ts`, and the
  `utils/` next to them. This is the version the contract is generated from, so read it and not a newer one.
- Our own (Form, Field, FieldArray, CheckboxGroup, Input, Textarea, Button): `src/components/<name>/<name>.connect.ts` and
  `<name>.machine.ts`.
- What our class changes on top: `src/components/<name>/<name>.ts` (`transformProps()`, `getPartProps()`, `getPartArgs()`, `keys`).

## For every part

1. Take the attributes listed in `firstState.attributes` of `contract.json`, wherever the part's getter writes one.
2. Follow the expression to its inputs. `disabled: rootState.disabled` is not an answer: go through `get…State()`, `computed`,
   `context` and the initial state of the machine until only props, arguments of the getter and constants are left.
3. Note what makes the expression differ from a plain prop:
    - **another prop decides too**: `disabled || readOnly`, `loading`, `focusableWhenDisabled`
    - **a prop that wins when it is set**: `prop('invalid') ?? …`, where `false` is not the same as leaving it out
    - **a default that is on**: `resizable`, `draggable`
    - **a comparison**: `value.length > max`, the first and the last page, a date next to `min`
    - **the data**: a disabled item or panel, an empty collection, the neighbour of an item
    - **a default taken from the data**: the first step is the current one when no value is given
    - **an argument of the getter** that is not a value: `stage`, `action`, `type`, `current`
4. Compare with the `when` of that attribute. No `when` means that the contract makes no promise: that is right if the
   expression cannot be said with its conditions, and a gap if it can.

Ignore what only the browser knows: a measurement, focus, a drag, the result of an effect.

## Prove it

Render every state you suspect. A finding without this output is a guess and does not go into the report:

```bash
node --input-type=module -e "
import { createCollector } from './dist/ssr.js';
import { Button } from './dist/button.js';
const api = Button.ssr(createCollector(), { loading: true });
console.log(api.root());
"
```

`git status` stays as it was: you write no file.

## Report

Per component, only what the caller has to act on:

- **Wrong rule**: `button.root[disabled]`, the rule now, what the code says (file:line), and the smallest state that proves it.
- **Missing**: an attribute the code writes and the contract does not list, or one without a rule that conditions could give.
- **States to add**: ready to paste into `scripts/contract-states.mjs`, including the one on the other side of each limit
  (`maxLength: 2` with two characters and with three). A state that changes no rule is noise, leave it out.
- **Can't be said**: attributes whose expression needs more than the conditions of the contract have, one line each.

End with the components you read and found right. If a part was too much to follow, name it instead of guessing.
