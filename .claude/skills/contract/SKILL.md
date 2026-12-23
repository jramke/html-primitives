---
name: contract
description: 'Check and improve the rules of html-primitives/contract.json: when a server writes each attribute of the first state. Holds them against random props, and has an agent read the Zag.js machine and connect function for the states random props miss. Use after a Zag update, for a new or changed component, or when a rule of the contract is in doubt.'
---

# Contract

`contract.json` is what a server in any language builds on, so a wrong rule is a wrong first paint in every one of them.
`pnpm build` generates it: `src/contract.ts` renders each component on the server in many states and looks for the simplest
condition that fits all of them. It is as good as those states. They come from three places:

1. **The types of the props**: each prop alone and in pairs, then what the machine reads for the first state (`traced()`
   follows its `prop()`): a prop that does nothing alone with every other one, and with a third where the two do something
   together, and 300 random mixes. Automatic.
2. **Random props with another seed**: `fuzz.mjs` in this folder, an independent check of the finished rules.
3. **The code**: `scripts/contract-states.mjs`, states someone found by reading the machine. A length next to its limit, a
   disabled neighbour, a prop without a type. This is the part that needs you.

## 1. What was never tried

```bash
pnpm build
node scripts/contract.mjs --untried
node scripts/contract.mjs --branches numberInput steps
```

`--untried` lists the props the machine reads and no state gave a value. For each, look in the connect function whether the first state depends on it. For
our own components, which have no types there, the build guesses a text, a list or a number, and no names such as `invalid`
or `block`: read all of their props.

`--branches` lists the code of these components, or of all without a name, that no state ran: `>>` marks where it starts. Most
of it needs the browser (a measurement, a layer, focus, `platform`). For the rest, find the props or arguments that lead there.
It does not see everything: a comparison that ran on both sides can still miss its limit, or a mix with another prop.

## 2. Random props

```bash
node .claude/skills/contract/fuzz.mjs . 1000 $RANDOM
```

It prints the smallest props that prove a rule wrong, and exits with 1. Add that state in step 4.

## 3. Read the code

Start the `contract-reader` agent, in parallel, for up to five related components each. After a Zag update that is the
components whose `*.connect.ts` or `*.machine.ts` changed, for a new component just that one, and all of them only when asked:
it is a lot of reading. Give it the `--branches` of its components. It reports wrong rules with the state that proves each.

Check one finding per agent yourself by rendering it, before you take over the rest.

## 4. Add the states

In `scripts/contract-states.mjs`, by component, with a comment that says what the code does:

```js
// a loading button is disabled, and one that keeps its focus says so with `aria-disabled` alone
button: [
    { props: { loading: true } },
    { props: { disabled: true, focusableWhenDisabled: true } },
],
```

`args` are the arguments of a getter that takes more than a value: `{ stageTrigger: [{ stage: 'minimized' }] }`. Only plain
data: the states ship in `contract-cases.json`, for servers in other languages.

Build again and compare the rules. One of three things happens to a rule:

- It gets **more exact**: `disabled` became `disabled or loading`.
- It is **gone**: no condition fits, so the contract makes no promise and the cases show what to write. That is better than a
  rule that is wrong. Don't add a kind of condition for a single attribute: every connector has to implement it.
- It **did not change**: the state proves nothing new. Remove it.

Never write a rule by hand, and never change a state to keep a rule.

## 5. Verify

- `node .claude/skills/contract/fuzz.mjs .` finds nothing
- `php examples/php/check.php` finds nothing: a connector that is not ours agrees
- `pnpm types` and `pnpm test`

A changed rule changes what connectors have to write: the `changelog` skill, and `fluid-primitives` has a copy of
`contract-cases.json` in `tests/Fixtures/` that it is tested against.

Report the rules that changed, with the state behind each, and what no rule can say.
