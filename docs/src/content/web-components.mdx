---
layout: ../layouts/Docs.astro
title: Why not web components
description: The contract is three attributes any template engine writes.
---

Custom elements are a fine way to ship a widget into pages you do not control. vanilla-primitives is
for your own design system across your own stacks, and there plain elements with attributes fit
better.

## Any template engine writes attributes

A server language renders strings. A marker attribute and a JSON block are a string in Blade, Twig,
ERB, Fluid or a JSX file alike. A custom element needs its definition in the browser before it does
anything, and rendering its shadow content on the server is separate work in every framework.

## Your elements stay yours

Every part is an element of your markup: a `<button>`, an `<li>`, a `<tr>`. Style it with the classes
and utilities you use everywhere, by Zag's state attributes:
`[data-state='open']`. A shadow root keeps those styles out, so a design system has to reach in through
`::part()` and custom properties.

## ARIA works across the page

Zag links parts by id - `aria-controls`, `aria-labelledby`, `aria-activedescendant`. An id reference
does not cross a shadow root, so the parts of a component have to share one. Here a part can sit
anywhere: the content of a dialog at the end of the body, a trigger far from its menu.

## The first paint is the final markup

An element waits for its definition to run, and until then it renders as an unknown element. Here the
server or the paint script in the head wrote the attributes of the initial state before the page
showed, so hydration changes nothing you can see.

## Forms just work

A select submits through a native hidden `<select>`, a switch through a native checkbox. A custom form
control has to implement `ElementInternals` to take part in a form at all.

## No wrapper element

A custom element adds a host element to the tree. Inside a `<ul>`, a `<table>` or a CSS grid, that
extra level changes the layout or the valid markup. A marker attribute adds nothing.
