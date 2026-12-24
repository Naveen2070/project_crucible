# Quality gates

What runs against the generated components, and what does not (yet).

## In CI today

| Gate | Command | What it catches |
| --- | --- | --- |
| Template audit | `npm run audit:templates` | Banned patterns in `.hbs` files. |
| Template parity | `npm run audit:parity` | A style system with no template and no CSS fallback. |
| axe (React) | `vitest --project react-a11y` | Real axe run on rendered React components, including keyboard behaviour of dialogs, sheets, pagination, toggle groups and sliders. |
| Template a11y lint | `vitest src/__tests__/templates/a11y-lint.test.ts` | Statically visible problems in **React, Vue and Angular** output: `<img>` without `alt`, positive `tabindex`, `role="dialog"` without a name, `aria-hidden` on focusable elements, icon-only buttons without `aria-label`. |
| Size budget | `npm run check:size` | A component growing past its budget. |

### Size budget

`scripts/check-bundle-size.ts` renders every component for every framework and style system, gzips
the files a user would get (stories excluded) plus the shared utils those files import, and compares
the number with `size-budget.json`.

```bash
npm run check:size              # CI: fails on anything over budget or without a budget
npm run check:size -- --report  # biggest builds, never fails
npm run check:size -- --update  # rewrite the budget (+10% headroom)
```

Raising a budget is a deliberate act: run `--update` and commit `size-budget.json` with the change
that needed it, so the growth is visible in review.

### The lint is not axe

The template lint only sees what is in the markup. It cannot know whether a bound `aria-label`
evaluates to something useful, or check focus order and contrast. Treat a green lint as "nothing
obviously wrong", not "accessible".

## Not enabled

- **axe for Vue and Angular on a live DOM.** Needs `@vue/test-utils` and Angular's `TestBed` (plus a
  DOM environment) in the playgrounds; the generated components compile there today
  (`vue-tsc`, `ng build`), but no axe project drives them yet.
- **Visual regression for Angular and Vue.** Chromatic is the intended tool. It needs a project token
  (`CHROMATIC_PROJECT_TOKEN`) stored as a repository secret before a `chromaui/action` step can run
  against `playground/angular` and `playground/vue`, so nothing is wired up. Until then Storybook
  builds are the only check that stories render.
