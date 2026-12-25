# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.1] - 2026-12-25

### Fixed

- Angular + SCSS: `Button`, `Card`, `Dialog`, `Input`, `Popover`, `Select` and `Toast` referenced a
  `.css` file the SCSS output never writes, so the Angular build failed.
- Angular + Tailwind: `Table` templates referenced members that did not exist (sort icon, page range,
  selection) and `Toast` had no matching TypeScript. Both now compile.
- Angular + SCSS `Table` was missing the `pageStart`, `pageEnd` and `totalItems` getters.
- React 18: `Checkbox` no longer assigns to a read-only ref type.
- React Native: refs are typed with `ComponentRef<typeof View>` (and `Text`/`TextInput`), which
  compiles on current `react-native` types.

### React Native

- Five more mobile components, each in NativeWind and StyleSheet: `Stepper`, `ToggleGroup`, `Select`
  (bottom-sheet picker), `Sheet` (slides from any edge) and `Toast` (imperative `toast()` plus a
  `<Toaster />`). All of them set accessibility roles and states and respect reduced motion.
- NativeWind output used `text-text-muted`, which the generated preset never defined, so muted text
  silently fell back to the default colour. It now uses `text-textMuted`.
- The Expo playground tests grew from 49 to 99 and now exercise behaviour (navigation, selection,
  dismissal, timers), not just rendering. Verified on React Native 0.89 and 0.88 (Expo 58).

### Supported versions

- `npm run check:compat` generates every component into a throwaway project on each supported
  version and compiles it (React type-check plus the a11y suite, Vue build, Angular AOT build, React
  Native type-check plus Jest). A weekly workflow runs it so the support window stays honest.
- Components are now written and checked against the current release and the one before it: React
  18–19, Vue 3.4–3.5, Angular 21–22, React Native 0.88–0.89. `crucible add` warns and `crucible doctor`
  reports on anything older.

### Added

- `Calendar` (React, Vue, Angular; CSS, SCSS and Tailwind): a single-date month grid following the
  WAI-ARIA date grid pattern. Roving tabindex, arrow / Home / End / PageUp / PageDown keys
  (Shift for year), disabled dates via `min`, `max` and `isDateDisabled`, `weekStartsOn`, `locale`,
  controlled or uncontrolled value and month.
- `DatePicker` (React, Vue, Angular; CSS, SCSS and Tailwind): a trigger button that opens the
  `Calendar` in a popup (`role="dialog"`), with focus handoff, Escape / outside-click dismissal and a
  form `name`. Adding it also adds `Calendar`.
- `Combobox` (React, Vue, Angular; CSS, SCSS and Tailwind): an editable select following the WAI-ARIA
  combobox pattern. Type to filter (or pass your own `filter`), arrow keys skip disabled options,
  results are announced through a live region, and `onInputChange` supports async search.
- `Command` (React, Vue, Angular; CSS, SCSS and Tailwind): the body of a command palette, a search
  field over a ranked, grouped list of actions with shortcuts and keywords. Prefix matches rank first,
  disabled rows are skipped, and the first Escape clears the search so a surrounding `Dialog` stays open.
- `ContextMenu` (React, Vue, Angular; CSS, SCSS and Tailwind): wraps an area and opens a menu of
  actions at the pointer on right-click or Shift+F10. Keyboard navigation with type-ahead, separators,
  destructive and disabled items, shortcuts, viewport-aware placement and focus restore.
- `HoverCard` (React, Vue, Angular; CSS, SCSS and Tailwind): a delayed, hoverable and dismissible
  preview card for a link or button, also opened by keyboard focus. Flips to stay on screen and links
  trigger and card with `aria-describedby`.
- `Stepper` (React, Vue, Angular; CSS, SCSS and Tailwind): a multi-step progress indicator for
  wizards and checkouts. Horizontal or vertical, completed steps announced to screen readers, and
  optionally interactive so earlier steps can be revisited.
- Shared helpers `stepper`, `hover-card`, `context-menu`, `command`, `combobox`, `calendar`, `typeahead` and `nav-keys` (date maths, type-ahead matching and
  orientation/RTL-aware navigation keys) for upcoming components such as `DatePicker` and `Combobox`.

## [1.3.0] - 2026-12-24

### Upgrade notes

- **React + SCSS:** components no longer carry their own copy of the global tokens, so your app must load `tokens.css`. The CLI links it in `index.html` when that file exists; otherwise import it yourself.
- **Custom colors in a 1.2.2 project:** 1.2.2 kept no record of the generated token file, so if you change a custom value in `crucible.config.json`, the old value is kept and listed. Run `crucible tokens --force` to apply the config (the old file is backed up).
- `tokens.css` now defines `--color-foreground`, `--color-accent`, `--color-muted` and `--color-primary-light`, which some components used without a definition. `add` and `upgrade` add them to an existing file.

### Fixed

- Generated React and Vue components and stories type-check in the default setup (CSS Modules,
  compound components).
- React compound `Table`: row checkboxes now select their row. `useTable()` callbacks are typed to
  match what they receive (`onSort(key)`, `onSelect(row)`).
- Every React and Vue style system now type-checks, with compound components on or off.
- React Tailwind `Table` no longer generates a syntax error; SCSS and Tailwind `Table` import their
  utilities from `./utils/`.
- Vue SCSS and Tailwind `Input` support `v-model`. `Select` now uses `modelValue` /
  `update:modelValue` instead of `value` / `update:value`.
- Vue SCSS `Button` types follow the configured variants and sizes.
- Vue `Toast` promise story shows the file name instead of the literal `${data.name}`.

### Added

- **`crucible audit` / `crucible upgrade`**: classify every generated file (clean, upstream-updated,
  user-edited, diverged, orphaned) and 3-way merge template updates into files you have edited.
- **`upgrade --interactive`**: resolve each conflicting hunk one at a time (yours, template, both,
  or the original generated text) instead of writing conflict markers.
- **`upgrade --from <version>`**: run codemods introduced after a version before merging, so edited
  files adopt new template conventions. `--to <version>` caps the range.
- **`crucible restore`**: put back files saved under `.crucible/backups/` by `upgrade`
  (`--list`, `--from <timestamp>`, `--dry-run`, optional component filter).

- **New components (React, Vue, Angular; css, scss, tailwind)**: `Pagination`, `ToggleGroup`,
  `Sheet` and `Slider` (a styled native range input, so keyboard and screen-reader behaviour is the
  browser's own).
- **Shared headless primitives** in `templates/shared/utils`: `focusable`, `focus-trap`, `dismiss`
  (Escape / outside press reach only the topmost layer), `scroll-lock` (reference counted, restores
  the previous inline styles), `portal` and `modal` (all of the above in one call), plus
  `pagination-range`, `toggle-group` and `slider` helpers. A component lists only the entry util in its manifest;
  the utils it imports are copied with it.

- **`crucible add --upgrade-safe`**: components you already have are previewed and 3-way merged
  (with backups) instead of skipped; new ones are scaffolded. `--dry-run` stops after the preview.
- **`--registry <path>`** (on `add` and `list`) and `plugins.registries` in the config load plugin
  components from a local folder without copying them into `.crucible/plugins`.
- **`crucible doctor`** checks the theming options: oklch on React Native, a missing `theme.css`,
  or one that no stylesheet imports.
- **Theming**: `crucible theme [name]` switches the preset, dark mode (`--dark auto|manual|off`) and
  colour format (`--color-format hex|oklch`) and regenerates tokens. `init` asks about both (or takes
  `--dark` / `--color-format`). With `"colorFormat": "oklch"` every colour token, including the
  derived dark palette, is written as `oklch(L C H)`; React Native always keeps hex.
- **Tailwind v4 `@theme`**: set `"tailwindTheme": true` (or `crucible theme --tailwind-theme`) and
  `tokens`/`add` also write `theme.css` next to the components. Import it after
  `@import "tailwindcss";` to get `bg-primary`, `text-text-muted`, `rounded-md`… from the same tokens.
- **Quality gates**: `npm run check:size` compares the gzip size of every generated component
  (framework × style system) with `size-budget.json` and runs in CI; a template-level a11y lint
  covers React, Vue and Angular output (see `docs/quality-gates.md`).

### Fixed

- `upgrade` recorded merged output as the manifest base, so a second run would overwrite your edits.
- `upgrade` works on projects generated by 1.2.2 and earlier: untouched files are updated, edited
  ones are kept.
- Shared helpers in a component's `utils/` folder are tracked like any generated file: `upgrade`
  adds missing ones and updates untouched ones, and `add` / `update` no longer overwrite your edits
  to them (or write them on `--dry-run`).
- Automatic dark mode works: its values are now inside `:root`. The old block was ignored by browsers
  and made SCSS components fail to compile. SCSS components no longer repeat the global tokens, which
  broke `.dark` in React. `add` and `upgrade` repair existing files.
- A config change no longer discards hand edits in `tokens.css`, `theme.css` or the React Native token
  files: only values you have not edited follow the config. `crucible theme` works the same way;
  `crucible tokens --force` still resets the files, after a backup that `crucible restore` can bring back.
- `add` and `upgrade` add variables that an existing `tokens.css` / `theme.css` lacks, without
  touching the values already there. `add --dry-run` and CRLF checkouts no longer rewrite them.
- `upgrade` records the new engine version once every generated file is on the current templates, and
  `add` no longer records it early, so `status` and `doctor` report it correctly.
- `upgrade`, `audit` and `diff` respect the project's Vue version (no `useId()` below 3.5).
- Angular and Vue dialogs now close on Escape, trap Tab, restore focus and lock body scroll.
- Dialogs only set `aria-describedby` when a description is rendered.

### Changed

- Playgrounds (React, Vue, Angular) moved to Storybook 11 and their lockfiles were regenerated. The
  React Native playground and the engine are on TypeScript 7. React and Vue stay on 6.0
  (`typescript-eslint` / `vue-tsc` need the TypeScript 6 JS API) and Angular on 6.0
  (`@angular/compiler-cli` requires `>=6.0 <6.1`).
- The React, Vue and Angular dialogs (all style systems) use the shared `modal` primitive.
  `focus-trap-react` is no longer a peer dependency of the React dialog.
- Presentational Angular components use `ChangeDetectionStrategy.OnPush`.
- The new Angular components (`Pagination`, `ToggleGroup`, `Sheet`, `Slider`) use signal `input()`,
  `output()`, `model()` and `computed()` instead of `@Input` / `@Output` / `ngOnChanges`. Two-way
  binding with `[(page)]` / `[(value)]` keeps working.
- Vue `Switch`, `Checkbox`, `Slider`, `ToggleGroup` and `Pagination` use `defineModel`; the public
  `v-model` contract is unchanged. The Vue `Dialog` now teleports to `body` like the other overlays.

## [1.2.2] - 2026-08-29

### Added

- **React Native kit completed (Beta → full curated set)**. The mobile target now ships **all 18
  curated cross-platform components** in both style systems (`nativewind` + `stylesheet`), up from
  the initial 5:
  - **Wave additions**: Label, Separator, Skeleton, Avatar, Progress, Textarea, Checkbox, Switch,
    RadioGroup, Accordion, Tabs, Dialog, Form.
  - **Accordion**: Animated height reveal with rotating chevron, single/multiple modes, collapsible
    guard, reduce-motion aware.
  - **Tabs**: `tablist`/`tab` accessibility roles with selected/disabled state; default, underline
    and pills variants.
  - **Dialog**: Modal-based compound Root/Content/Header/Title/Close/Body/Footer mirroring the web
    API; backdrop dismiss, Android hardware-back close, and an `accessibilityViewIsModal` +
    explicit-label fallback (RN has no native dialog role).
  - **Form**: RN redesign of web form semantics — context Root with a values/errors/rules engine
    ported from the web template (`required`, `pattern`, `min`/`max`, length rules), Field/Label/
    Control/Message parts wiring labels and errors into accessibility props, explicit onPress submit.
  - **Switch**: custom track/thumb Pressable implementation (the native Switch ignores className);
    Checkbox indeterminate maps to `accessibilityState { selected: true }`.
  - **Skeleton**: pulse animation gated behind reduce-motion; **Progress** exposes
    `accessibilityValue`; **Avatar** falls back to initials; **Label** auto-suffixes
    "(required)" for string children.

- **Expo playground (`playground/rn-expo`)**: runnable Expo app with a NativeWind/StyleSheet tab
  shell, dark-mode toggle, SafeArea layout and per-component demo screens.
  - `npm run pg:rn` generates all 18 components into the app (both style trees + theme.ts /
    tailwind.preset.js); `npm run test:rn` runs the jest-expo suite.
  - jest-expo harness covers render smoke, accessibility roles and style parity for every
    generated component; `tsc --noEmit` clean.

- **CI**: new path-gated `rn-test.yml` workflow running the Expo playground suite when React Native
  templates, tokens or the harness change.

### Fixed

- **RN Input templates**: invalid `accessibilityState { pressed }` replaced with `{ selected }`.
- **Template hardening** (caught by the new render harness): inline object literals hoisted out of
  Handlebars-ambiguous JSX attributes, `Text` className arrays joined to strings, Pressable
  children/style narrowed to plain types, `DimensionValue` sizing, and no "aria-" literals in
  emitted output.
- **E2E**: passive-text allowlist (Badge, Label) for the accessibility-role assertion.

### Changed

- Test suite now **604 unit tests**, **282 E2E phases**, **49 playground tests** across
  **18 RN components × 2 style systems**.

## [1.2.1] - 2026-07-30

### Fixed

- **Template Engine**: Fixed concurrency cap on file reads to prevent too many open files when indexing the template tree.
- **Dependencies**: Updated package dependencies.

## [1.2.0] - 2026-07-23

### Added

- **React Native Framework Target (Beta)**. A brand new framework target bringing Crucible to mobile!
  - Supports two style systems: **`nativewind`** (Tailwind-like classes for RN) and **`stylesheet`** (built-in `StyleSheet.create`).
  - Includes a dedicated tokens pipeline for NativeWind presets and StyleSheet themes.
  - Initial components ported: **Button, Input, Card, Alert, Badge**.
  - **Dynamic relative paths for StyleSheet**: Improved output paths and theme import resolution.

- **CLI DX Enhancements**:
  - **Shell completion**: Added support for shell tab completion.
  - **Update notifier**: Alerts the user when a newer version of the CLI is available.
  - **Config version hint**: Displays the config version alongside other CLI information.
  - **Dependency tree**: `info --deps-tree` now prints a hierarchical component dependency tree.

- **Platform intent filtering**: The CLI now distinguishes between web-only and mobile-eligible components in manifests and the interactive UI.

- **`crucible ui` — interactive terminal console** (aliases `wizard`, `tui`). An opt-in, menu-driven
  loop to **explore components and their metadata**, install (guided framework/style/theme/component
  picker), and run **diff / status / update / remove** — all on top of the same commands. Bare
  `crucible` still shows help; the console only runs when invoked. Zero new dependencies (built on
  `@inquirer/prompts`).
- **`crucible init` onboarding.** After creating the config, `init` offers to scaffold components
  immediately via the guided picker (skipped with `-y`/`--quiet`).

- **Component lifecycle commands.** Five new commands round out the workflow, all built on the shared
  generation core:
  - **`crucible info <component>`** — print a component's manifest (variants, sizes, states, props,
    dependencies, peer deps, utils); `--json` for machine output.
  - **`crucible status`** — drift report for generated components vs the manifest, classifying each
    tracked file as ok / modified (user-edited) / missing, and flagging config/engine staleness.
    Exits non-zero on missing/stale (CI-friendly); `--json` supported.
  - **`crucible diff [component...]`** — show what would change if components were regenerated
    (defaults to all tracked); `--json` lists changed files.
  - **`crucible update [component...]`** — regenerate tracked components (defaults to all), preserving
    user edits unless `--force`.
  - **`crucible remove <component...>`** (alias `rm`) — delete generated components and untrack them,
    warning when another component depends on the one being removed; `--dry-run` / `-y` supported.

- **`--json` output for `list` and `doctor`.** `crucible list --json` emits the component registry
  (id, plugin, frameworks, style systems) and `crucible doctor --json` emits the structured check
  result (and exits non-zero on failure) — both suitable for scripting/CI.
- **`--quiet` flag on `init`, `tokens`, `eject`, and `clean`** for scripted/non-interactive use
  (suppresses all output except errors), matching `add`'s existing `--quiet`.

- **`--strict` plugin mode.** `crucible add` / `crucible list` accept `--strict` (also settable
  persistently via `plugins.strict` in `crucible.config.json`) to turn plugin component-id
  collisions and incompatible-`engineVersion` plugins into hard errors instead of warnings.
  Default off — existing behaviour (warn + override / skip) is unchanged.
- **Complete Vue SCSS coverage.** Authored nested SCSS templates for **Form, Popover, Tabs, and
  Tooltip** (the last four Vue components that fell back to the flat css SFC). Vue SCSS is now 25/25.
- **`npm run audit:parity`.** A template-parity audit (also run on `prebuild`) reports the
  component × framework × style matrix as ok / fallback / missing and fails on any genuinely-missing
  template (one with no css fallback).
- **CSS/SCSS drift guard.** A test renders each component's css and scss style modules, compiles the
  scss with dart-sass, and asserts both define the same set of class names — so the hand-maintained
  css/scss pair can no longer silently diverge. Adds `sass` + `postcss` dev dependencies.

### Changed

- **Generation core extracted (internal).** Component/token rendering now lives in a pure
  `generate()` (`src/api/generate.ts`) that returns file contents in memory with no console output,
  `process.exit`, or prompts. `crucible add` is a thin shell over it; the same core will back the
  upcoming `update`/`diff` commands and the interactive wizard. Generated output is byte-identical.
- **Fewer redundant reads (internal).** The engine version is read once from `package.json` and
  cached (was re-read up to three times per `add`), and Prettier config is resolved once per `cwd`
  (cached) so multi-directory generation in a single process can't reuse a stale config.

- **Dependencies upgraded** across the CLI, dev tooling, and all playgrounds.
  - **CLI runtime:** `commander` 13 → **15**, `ansis` 3 → **4**, plus in-range bumps to
    `@inquirer/prompts`, `ajv`, and `prettier`.
  - **Node requirement raised to `>=22.12 <25`** (was `>=20 <25`). Commander 15 is ESM-only, and the
    CLI ships as CommonJS, so loading it via `require(esm)` needs Node **22.12+**.
  - **Dev tooling:** Vitest 3 → **4**, `concurrently` 9 → **10**, `eslint` 9 → **10**; declared the
    previously-transitive `glob` dependency; in-range bumps (`tsx`, `@types/*`, etc.).

- **Playgrounds rebuilt as standalone projects** (no longer npm workspaces). Each `playground/<fw>`
  is now scaffolded the recommended way — a fresh framework app (`npm create vite@latest` /
  `ng new`) plus official `npx storybook@latest init` — with its own `node_modules` and lockfile.
  - This **fixes the Angular Storybook build** (previously broken in the workspace because
    `storybook` core hoisted to the root while `@angular-devkit/build-angular` stayed nested).
  - Fresh scaffolds pull the latest toolchains: **Storybook 10.4.2**, **Vite 8**, **React 19**,
    **Vue 3.5**, and **Angular 22** — all three Storybooks build green. The Angular playground sets
    `legacy-peer-deps=true` (via `.npmrc`) because `@storybook/angular@10.4.2` peers an older devkit
    than Angular 22 ships — the resulting tree installs and builds correctly — and disables Compodoc
    on the Storybook targets (autodocs arg-tables, not needed and fragile to build).
  - The root `package.json` is de-coupled from the playgrounds: Storybook/browser-test deps
    (`@storybook/addon-vitest`, `@vitest/browser`, `@vitest/browser-playwright`, `playwright`) were
    removed and the root Storybook Vitest project dropped; `react`/`react-dom` are declared for the
    accessibility suite, which now dedupes React across the standalone playground.

- **Generated React/Vue type-only imports** now use the inline `type` modifier
  (`type Placement`, `type SortDirection`, `type VirtualState`) so generated components build under
  Vite 8's rolldown bundler (which, unlike esbuild, rejects importing a type as a value).

- **Hot-reload template watchers no longer run for installed CLIs.** The engine previously gated its
  `chokidar` watchers on `NODE_ENV !== 'production'`, which is rarely set, so a normal `crucible add`
  would spin up watchers on the `templates/` directory inside the user's `node_modules`. Gating now
  uses `IS_DEV_MODE` (a real Crucible checkout with `playground/` + `scripts/`), so installed users
  start no watchers while local development keeps hot-reload.

- **Package-manager-aware installs.** Auto-installing peer dependencies and Tailwind now detects the
  project's package manager from its lockfile (pnpm / yarn / bun / npm) instead of always shelling
  out to `npm install`, so non-npm projects no longer get a stray `package-lock.json`.

- **Fewer redundant reads during multi-component generation.** Manifest metadata
  (`engineVersion`, `configHash`) is now computed once per `crucible add` instead of re-reading
  `package.json` and `crucible.config.json` once per component. Generated output is unchanged.

- **Shared roving-focus utility.** The duplicated arrow-key / Home / End roving-focus logic in
  Accordion, Tabs, RadioGroup, and DropdownMenu is now a single framework-agnostic
  `utils/roving-focus.ts` (`RovingFocusManager`, key-generic for value- or index-keyed items),
  shipped next to the component and shared across React/Vue/Angular. (Select keeps its
  `aria-activedescendant` model; React DropdownMenu keeps floating-ui.) `crucible add` now only
  emits a manifest `utils` file when the generated component actually imports it, so frameworks that
  don't use a util no longer receive a dead file.

- **IDs no longer use `Math.random()`** in generated Vue and Angular components (CodeQL
  `js/insecure-randomness`). React already used `useId()`; Vue and Angular now match.
  - **Vue** — generated components use the native **`useId()`** composable (Vue **3.5+**) by
    default. The generator detects the consumer's installed Vue version at `crucible add` time;
    if an older Vue is found it emits a **deprecated fallback** (`getCurrentInstance()?.uid`) and
    prints a warning recommending an upgrade. Generated Vue code now targets **Vue 3.5+**.
  - **Angular** — generated components use a module-level incrementing counter
    (`let uid = 0; … ${++uid}`), the idiom used by Angular Material. No version requirement.
  - Deterministic, collision-free, and SSR-safe IDs; removes the recurring scanner finding.

### Fixed

- **Card compound/flat branch collision**: Resolved collisions in Card template branches and updated component READMEs to be React Native-aware.

- **`--framework` now affects generated output.** The flag previously only influenced
  dependency-existence checks; the generated component still followed the config's framework.
  `crucible add Button --framework vue` now actually emits a Vue component. (Also lets the
  interactive console honour its framework selection.)
- **Component dependencies are now actually auto-added.** `crucible add Dialog` correctly pulls in
  its `Button` dependency (when not already generated). The previous check tested whether a
  dependency was its *own* missing dependency — always false — so dependent components were never
  scaffolded. Dependency resolution now uses an on-disk existence check.
- **Consistent command error handling.** All CLI command actions run inside a single error boundary
  that reports failures uniformly, tears down template watchers, and exits non-zero — replacing the
  previously inconsistent per-command `try/catch`/`process.exit` and un-awaited action handlers.

- **Vue DropdownMenu no longer leaks styles onto other components.** Its teleported menu panel used
  a generic global `.content` class (with `position: absolute`, shadow, and border); because the
  styles are page-global, they bled onto every other `.content` element — most visibly making the
  Accordion's expanded panel render as a floating, overlapping box. The panel is now namespaced as
  `.menu-content` (CSS modules already isolate React; Tailwind is unaffected).

- **Generated component READMEs now show the correct engine version.** The component model hardcoded
  `engineVersion: '1.0.0'`, so every generated `README.md` reported `Generated by Crucible v1.0.0`
  regardless of the installed version. It now reads the real package version.

- **Tailwind auto-setup respects `--cwd`.** The automatic Tailwind install ran in the process
  working directory, ignoring `crucible add … --cwd <dir>`; it now installs into the target project.

- **SCSS Table styling was broken (React + Angular).** The scss modules emitted kebab-case class
  names (`.cell-bordered`, `.row-striped`, `.headerCell-sortable`) via `&-` concatenation, while the
  shared component references camelCase (`cellBordered`, `rowStriped`, `headerCellSortable`) — so
  bordered/striped/size/alignment styling never applied for SCSS users. The scss now concatenates to
  camelCase (`&Bordered`) to match.

- **Angular SCSS Button and Input were stale forks.** Their hand-nested scss had drifted from the
  data-driven css templates (Button missing the `outline` / `link` / `icon` variants; Input using a
  defunct `.input-field` class structure), so those styles were absent for Angular SCSS users. Both
  now reuse the same shared base partial as the css templates, keeping them in lock-step.

- **Docs:** corrected the SCSS border-width claim — SCSS uses `1px` like CSS (only Tailwind uses
  `border-[1.5px]`); the previous "SCSS = 1.5px" note in ARCHITECTURE / CONTRIBUTING was wrong.

- **Empty-string safety in template helpers.** The `capitalize` Handlebars helper and the internal
  `pascal` token helper no longer throw on an empty string; `readJson` now reports the offending
  file path on malformed JSON.

### Security

- **Prototype-pollution guard in token merging.** The config/theme `deepMerge` now skips
  `__proto__` / `constructor` / `prototype` keys, so a crafted `crucible.config.json` cannot pollute
  `Object.prototype`.

- **Hardened path-traversal check on write.** The generated-file write guard used a string
  `startsWith` comparison that admitted sibling directories sharing a name prefix
  (`Button` vs `Button-evil`); it now uses a `path.relative` boundary check.

- Eliminated cryptographically-weak `Math.random()` from all generated component ID generation
  (false-positive ARIA-id usage, but removed for correctness and to clear the CodeQL alert).

- **Template compilation no longer reads from a caller-derived path (CodeQL `js/code-injection`).**
  `renderComponent` / `renderGlobalTokens` first reject any `framework` / `styleSystem` / component
  name that isn't a known target (validated against the `Framework`/`StyleSystem` enums and the plugin
  registry). The compile step itself now feeds `Handlebars.compile` a source obtained by *looking up*
  the requested relative path in a per-root index that is populated by an untainted directory walk
  (`readdir`), so the compiled source can never originate from user-controlled input — only a known,
  in-tree `.hbs` file can be selected, and the resolved path is still confined to the trusted templates
  root. Templates are trusted bundled files, so this is defense-in-depth. No behaviour change for valid
  inputs.

- **Allowlist validation in playground scripts (CodeQL `js/path-injection`).** The dev-only
  `generate-playground` / `open-playground` scripts now validate the `framework` argument against the
  known set at the path-construction chokepoint, so an out-of-set argv value can't flow into a
  `path.join` / `execSync`. (These scripts are not shipped in the published package.)

## [1.1.0] - 2026-06-06

> **App-Building Kit** — 14 new components bring the library to **25**, enough to scaffold a
> minimal SaaS app, web app, form, or marketing site. Suite: **448 unit tests / 48 files /
> 238 E2E phases / 453 templates**. All components ship across React/Vue/Angular ×
> CSS/SCSS/Tailwind, are token-backed, and include snapshot + E2E coverage.

### Added

- **Label** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Accessible form label with `htmlFor` association and a `required` marker (`aria-hidden` `*`)
  - Sizes: sm/md/lg · `disabled` styling
  - Monolithic (single `forwardRef`/component); custom theming via `--label-*` CSS vars
  - Zero peer deps
- **Separator** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Visual or semantic divider; `orientation="horizontal" | "vertical"`
  - `role="separator"` + `aria-orientation`, or `decorative` mode (`role="none"`, dropped from a11y tree)
  - Optional centered `label` (the "OR" divider pattern) on horizontal separators
  - Custom theming via `--separator-*` CSS vars (color/thickness/spacing/label)
  - Zero peer deps
- **Badge** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - 7 variants: default, primary, secondary, outline, success, warning, destructive · Sizes: sm/md/lg
  - Tailwind variant classes sourced from the manifest `tailwindDefaults` (single source of truth)
  - Custom theming via `--badge-*` CSS vars (radius/font/severity backgrounds)
  - Zero peer deps
- **Skeleton** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Loading placeholder; variants: default, text, circle, rect · custom `width`/`height`
  - `aria-busy="true"` + `aria-live="polite"`; pulse animation (CSS keyframes / `animate-pulse`)
  - Respects `prefers-reduced-motion`; custom theming via `--skeleton-*` CSS vars
  - Zero peer deps
- **Avatar** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Image with **initials fallback on load error** (`onError`/`@error`/`(error)`)
  - Variants: circle, square · Sizes: xs/sm/md/lg · `role="img"` + `aria-label`
  - Custom theming via `--avatar-*` CSS vars (radius/fallback bg+color/font-weight)
  - Zero peer deps
- **Textarea** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Multi-line field with built-in label/hint/error wiring; `rows`, `maxLength`
  - Variants: default, error · Sizes: sm/md/lg · `disabled`
  - `aria-invalid`/`aria-describedby`/`aria-required`; vertical resize; Vue `v-model`
  - Monolithic; custom theming via `--textarea-*` CSS vars; zero peer deps
- **Checkbox** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Native `<input type="checkbox">` with `indeterminate` set imperatively (React/Vue ref effect,
    Angular `[indeterminate]` property binding — never a JSX attribute)
  - Variants: default, error · Sizes: sm/md/lg · `disabled`/`checked`/`error` states
  - `onCheckedChange` / `v-model` / `checkedChange`; label + error wiring; `accent-color` styling
  - Custom theming via `--checkbox-*` CSS vars; zero peer deps
- **Switch** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - `role="switch"` toggle (button with track + thumb), `aria-checked`
  - Controlled (`checked`) + uncontrolled (`defaultChecked`); Sizes: sm/md/lg · `disabled`
  - Per-size thumb translate; respects `prefers-reduced-motion`; label associated via `for`
  - Custom theming via `--switch-*` CSS vars (track on/off, thumb, transition); zero peer deps
- **Alert** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Inline `role="alert"` message; variants: default, info, success, warning, destructive
  - Per-variant `color-mix` tinted background + icon; optional dismiss button (`onClose`/`@close`/`(close)`)
  - Title + description (children/slot/`ng-content`); custom theming via `--alert-*` CSS vars
  - Zero peer deps
- **Progress** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - `role="progressbar"` with `aria-valuemin`/`max`/`now`; **linear bar or circular SVG ring**
  - Determinate (`value`/`max`) or **indeterminate continuous loader** (animated bar / spinning ring)
  - Sizes: sm/md/lg; circular ring driven by stroke-dash math; respects `prefers-reduced-motion`
  - Custom theming via `--progress-*` CSS vars (track/bar/transition); zero peer deps
- **Breadcrumb** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - `<nav aria-label="Breadcrumb">` → `<ol>`, items-driven; `aria-current="page"` on the last crumb
  - Custom `separator`, `maxItems` collapse-to-ellipsis · Sizes: sm/md/lg
  - Monolithic items API across all frameworks (inline separator, no extra dependency)
  - Custom theming via `--breadcrumb-*` CSS vars; zero peer deps
- **RadioGroup** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - WAI-ARIA radiogroup: `role="radiogroup"`/`role="radio"`, `aria-checked`, roving tabindex
  - Always-automatic activation (arrow keys move focus **and** select); horizontal/vertical orientation
  - Compound API: Root/Item (React/Vue); Angular monolithic (`items` array)
  - Reuses the shared roving-tabindex kernel; custom theming via `--radio-*` CSS vars; zero peer deps
- **Accordion** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Collapsible disclosure; `type="single" | "multiple"` with `collapsible`
  - `<button aria-expanded aria-controls>` triggers in headings + `role="region"` panels
  - Vertical roving keyboard nav (ArrowUp/Down/Home/End); rotating chevron indicator
  - Variants: default, bordered, separated · Sizes: sm/md/lg
  - Compound API: Root/Item/Trigger/Content (React/Vue); Angular monolithic (`items` array)
  - Custom theming via `--accordion-*` CSS vars; zero peer deps
- **DropdownMenu** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - `@floating-ui`-positioned menu (`offset`/`flip`/`shift`); `role="menu"` + `role="menuitem"`
  - React: `useListNavigation` (roving) + `useTypeahead` + `FloatingList`/`FloatingFocusManager`;
    Vue/Angular implement roving + dismiss manually (those floating-ui hooks are React-only)
  - Trigger `aria-haspopup="menu"` (`asChild` to use a Button); `closeOnSelect`; Escape/click-outside close
  - Variants: default, minimal · Sizes: sm/md/lg · default placement `bottom-start`
  - Compound API: Root/Trigger/Content/Item/Separator/Label (React/Vue); Angular monolithic (`items`)
  - Depends on **Button**; peer deps `@floating-ui/react` · `@floating-ui/vue` · `@floating-ui/dom`
  - Custom theming via `--menu-*` CSS vars (background/border/shadow/item hover/z-index)

- **Tooltip** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Floating label positioned via `@floating-ui` (`offset`/`flip`/`shift`/`arrow`)
  - `role="tooltip"` with `aria-describedby` wiring on the trigger
  - Triggers: hover (default) + keyboard focus for a11y parity, or click
  - Compound API: Root/Trigger/Portal/Content/Arrow (React/Vue); Angular monolithic
  - Variants: default, minimal · Sizes: sm/md/lg · default placement `top`
  - No focus trap and no Close (lightweight Popover variant); Escape dismisses
  - Custom theming via `--tooltip-*` CSS vars (background/border/text/shadow/radius/z-index)
  - Zero peer deps (import `@floating-ui/*` as needed)
- **Tabs** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - WAI-ARIA tabs pattern: `role="tablist"`/`role="tab"`/`role="tabpanel"`, roving tabindex
  - 4-part compound API: Root/List/Trigger/Content (Object.assign on Root)
  - Schema-driven monolithic mode when compound off (`items={[{value,label,content,disabled?}]}`)
  - Controlled (`value`) + uncontrolled (`defaultValue`) state
  - `orientation="horizontal" | "vertical"` and `activationMode="manual" | "automatic"`
  - Variants: default, underline, pills · Sizes: sm/md/lg
  - Keyboard nav: Arrow keys (orientation-aware), Home/End, skip-disabled wrap-around
  - Always-mounted with `hidden` attr (preserves panel state); `forceMount` escape hatch
  - Custom highlight via `--tabs-*` CSS vars (active-indicator, active-bg, hover-bg, thickness)
  - Custom item rendering across all frameworks:
    - **React**: `label`/`content` typed as `ReactNode` in monolithic `items`; children-as-anything in compound
    - **Vue monolithic**: named slots `#trigger-{value}` / `#content-{value}` per tab, with `item` slot prop (string label remains the fallback)
    - **Angular**: `TabTemplateDirective` on `<ng-template>` (`appTabTemplate="value" appTabTemplateSlot="trigger|content"`) for per-tab template refs; falls back to `item.label`/`item.content`
  - Zero peer deps
- **Form** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Validation: `required`/`pattern`/`min`/`max`/`minLength`/`maxLength`/custom, modes:
    onSubmit/onBlur/onChange/onTouched/all
  - Optional react-hook-form adapter
  - 8-part compound API: Root/Field/Item/Label/Control/Description/Message/Submit
  - Schema-driven mode when compound off
  - ARIA-wired (`aria-describedby`/`aria-invalid`/`aria-required`), `asChild`, `role="alert"` on
    Message
  - Zero peer deps
- **Toast** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Global `toast()` with `success`/`error`/`warning`/`info`/`loading`/`promise`
  - `<Toaster>` props:
    `position`/`duration`/`maxToasts`/`richColors`/`closeButton`/`pauseWhenPageIsHidden`/per-toast
    `action`
  - Inline keyframe animations, `aria-live`/`role="status"`
  - Zero peer deps
- **Popover** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Placement (top/bottom/left/right), alignment (start/center/end), variant (default/minimal), size
    (sm/md/lg)
  - Trigger (click/hover), modal, arrow, `@floating-ui`-powered
  - Focus trap, focus restore, full ARIA wiring
- **Table** (React/Vue/Angular × CSS/SCSS/Tailwind)
  - Client/server pagination, sortable headers, single/multi selection
  - Virtualization (5000+ rows), loading state, optional `caption`
  - React compound API: Header/Body/Pagination

### Fixed

- **Popover (Vue)**: open-flicker — use `top`/`left` instead of `transform`; CSS-driven entry after
  `isPositioned`
- **Popover (React)**: `Close asChild` — `cloneElement` instead of nested `<button>`
- **Table sort (all)**: remove `&& onSort` guard — sort works without parent callback
- **Table compound (React)**: orphan `<thead>`/`<tbody>` → wrap in real `<table>` for correct column
  sizing
- **Table virtualization (React)**: add missing `containerHeight` destructure
- **Table playgrounds (Vue/Angular)**: stripped mustaches → `v-text`/`[innerText]`
- **Popover stories (all)**: `variant="minimal"` → `"ghost"`; Angular uses `<app-button>`
- **CLI version**: `crucible --version` now reports the real package version instead of a hardcoded
  `1.0.0`
- **Plugin engine compatibility**: corrected the engine-version lookup path in the plugin loader
  (`../../package.json`) so `engineVersion` semver gating compares against the true engine version —
  previously it silently defaulted to `1.0.0`, which would wrongly reject plugins requiring `>=1.1.0`

### Accessibility

- **Table**: `scope="col"`, optional `<caption>`, `aria-busy` when loading, reduced-motion
- **Popover**: focus move/open → restore/close, `tabindex="-1"`, `aria-modal` only when modal,
  reduced-motion

## [1.0.4] - 2026-03-31

### Changed

- **Replace `chalk` with `ansis`**: Updated terminal styling library from chalk to ansis for better
  performance and modern API
- **Replace `fs-extra` with native `node:fs`**: Removed fs-extra dependency in favor of native
  Node.js fs modules for better performance and zero runtime dependencies
- **Shared fs utility module**: Created `src/utils/fs.ts` with reusable helpers (`pathExists`,
  `readJson`, `writeJson`, `ensureDir`, `remove`)

### Dependencies

- **Removed**: `chalk`, `fs-extra`, `@types/fs-extra`
- **Added**: `ansis`

### Testing

- Added `test:bun` script for running tests with bun via `bunx vitest`

### Fixed

- **tsconfig.json**: Updated rootDir and include paths to correctly compile CLI and scripts

## [1.0.3] - 2026-03-30

### Added

- **Manual dark mode strategy**: New `darkMode: { strategy: "manual" }` config option generates
  `.dark { }` CSS class instead of `@media (prefers-color-scheme: dark)`. This allows manual toggle
  control via JavaScript by adding/removing the `.dark` class on the `<html>` element.

### Fixed

- **Vue SCSS templates**: Fixed Handlebars parse errors in Button, Input, Card, and Select
  components

## [1.0.2] - 2026-03-30

### Fixed

- **Angular Dialog templates**: Renamed to lowercase for Linux compatibility

### Testing

- Add verbose flag and error handling for E2E tests
- Add debug output to Angular Dialog E2E test
- Show CLI output in E2E

### CI/CD

- Add workflow file for tests
- Debug test failures
- Clean up workflow to standard format

## [1.0.1] - 2026-03-29

### Added

- **Official Documentation Site**: https://crucible-docs.naveenr.in
- **Docs field in package.json**: Points to documentation site
- **README updates**: Documentation link added

## [1.0.0] - 2026-03-27

### Added

> **v1.0.0 is the first stable release of Crucible — a code generation engine that generates style
> system/spec-based components.**

- **230 Unit Tests**: Comprehensive test coverage across 24 test files
- **19 E2E Phases**: Full CLI automation testing
- **Multi-Framework Support**: React, Vue 3, and Angular with full feature parity
- **Three Style Systems**: CSS Modules, SCSS Modules, Tailwind CSS v4
- **Theme Presets**: Minimal (neutral) and Soft (rounded, pastel tints) with deep merge
- **Automatic Dark Mode**: OKLCH-based perceptually uniform color derivation
- **Compound Components**: React static property pattern, Vue named slots, Angular content
  projection
- **Interactive CLI**: @inquirer/prompts with guided setup and shorthand commands
- **Hash-Based Protection**: User edit detection before overwriting
- **Component Registry**: Path generator with ComponentMeta defaults
- **Template Audit**: Logic enforcement script (`npm run audit:templates`)
- **Prettier Integration**: Auto-formatting all generated code
- **Dependency Resolution**: Auto-scaffold Button for Select/Dialog components
- **Semantic Color Tokens**: Foreground variants for all colors (primary, secondary, destructive)
- **CLI Command Shorthands**: i, d, t, e, a, l, pg, po, pd, c, pcl, cfg
- **CLI New Flags**: `-s/--style`, `-t/--theme`, `-a/--all` for `add` command
- **CLI New Commands**: `clean`, `pg:clean`, `config`
- **Tailwind Auto-Setup**: Auto-detect and configure Tailwind CSS v4
- **Global Tokens**: tokens.css emission to public/**generated**/
- **Playground System**: Dev environments for all three frameworks

### Changed

- **Button Variants**: Added `default`, `outline`, `ghost`, `link`, `destructive` variants (standard
  pattern)
- **Button Sizes**: Added `xs` and `icon` sizes
- **Card Components**: Added `CardDescription` and `CardAction` sub-components
- **Focus Ring**: Standardized to `ring-2 ring-ring ring-offset-2` pattern
- **Modal → Dialog**: Component renamed to Dialog across all templates
- **DialogIn Animation**: Renamed to `dialog-open` for consistency
- **Angular 17+ Control Flow**: All Angular templates use `@if`/`@for` instead of `*ngIf`/`*ngFor`
- **Angular Slot Naming**: Consistent `{component}-{slotname}` convention across all components
- **Error Variant Support**: Added `variant === 'error'` support for Input and Select across all
  frameworks
- **Vue Stories**: Updated to use explicit prop binding (`:variant`, `:size`) for slot compatibility

### Fixed

- **Story Template Bugs**: Fixed duplicate Default export in Button stories, import placement in
  Dialog stories
- **Button Variant Test**: Updated to expect `destructive` instead of `danger`
- **Dialog Accessibility**: Added aria-labelledby and aria-describedby to Angular Dialog

## [1.0.0-rc1] - 2026-03-23

### Added

- **CLI Commands**: `tokens` command for regenerating global CSS variables
- **Manifest System**: Upgraded hash protection to track config and engine version
- **ComponentMeta**: Extended defaults schema with `ComponentMeta` interface for
  single-source-of-truth component configuration
- **Dynamic README Generation**: Automatic README generation for components
- **Template Audit**: Script to enforce logic-free templates (`npm run audit:templates`)
- **Accessibility Tests**: axe integration and interaction tests for React components
- **Theme Permutations**: Snapshot tests for all theme and style system combinations
- **Dark Mode A11y**: axe verification for dark mode rendering
- **Writer UX**: Improved hash mismatch warning message
- **Modular CLI**: Extracted command logic into modular files
- **Repository Documentation**: ARCHITECTURE.md, CONTRIBUTING.md, ROADMAP.md, CODE_OF_CONDUCT.md

### Changed

- **Core Refactoring**: Framework partials and global partials extraction
- **React Templates**: Refactored to use shared partials
- **Angular/Vue Templates**: Refactored to use framework-specific partials
- **Shared Component CSS**: Extracted across all frameworks
- **Framework-Aware Partial Caching**: With watch-mode invalidation
- **Component Enhancements**: Professional component library-quality improvements
- **Modal → Dialog Rename**: Consistent naming across all templates

### Fixed

- **Story Template Bugs**: Fixed duplicate Default export in Button stories, import placement in
  Dialog stories
- **Button Variant Naming**: `danger` → `destructive` for standard naming
- **DialogDescription Support**: Added to Vue and Angular templates with aria-describedby

## [0.9.0] - 2026-03-21

### Added

- **Multi-Framework Playground**: Storybook support for all three frameworks
- **Component Dependency Resolution**: Automatic dependency checking and resolution
- **Global CSS Tokens File**: `tokens.css` generation for Vue and Angular
- **Tokens Import**: Smart import of `tokens.css` into index.html
- **Playground Scripts**: Easy generation and opening commands

### Fixed

- Storybook integration fixes for Angular and Vue
- Select size prop
- Tokens.css path in index.html
- Angular component generation issues
- Vue select selection/hover logic

## [0.8.0] - 2026-03-18

### Added

- **Handlebars Partials Support**: Reusable template components
- **Template Caching**: Optimized template compilation
- **Shared Partials**: Focus ring, dark mode, variant types

### Changed

- Registry simplified with path generator
- Framework-aware partial caching with watch-mode invalidation

## [0.7.0] - 2026-03-15

### Added

- **Path Traversal Protection**: Security hardening
- **Config Path Constraints**: Restricted config file access

### Changed

- Core domains extracted to enums
- CLI flags refactored (cwd, verbose, quiet)

## [0.6.0] - 2026-03-12

### Added

- **Doctor Command**: `crucible doctor` for setup validation

### Changed

- **Template Caching**: Handlebars compiled templates cached
- **Prettier Config Caching**: Config resolved once per run
- **Parallelized File I/O**: Promise.all for batch operations

## [0.5.0] - 2026-03-09

### Added

- **Init Command**: `crucible init` with interactive prompts
- **Interactive Add**: Multi-select component selection
- **Tailwind Auto-Setup**: Automatic Tailwind CSS v4 integration
- **Eject Command**: `crucible eject` to copy preset to config
- **Stories Flag**: Opt-in Storybook story generation

### Changed

- CLI dependency check made framework-aware
- Framework parity for Select navigation

## [0.4.0] - 2026-03-05

### Added

- **SCSS Style System**: `.module.scss` templates with nested BEM
- **SCSS Template Fallback**: Reuses CSS templates where possible

### Changed

- Angular `styleUrls` made dynamic for SCSS support
- Removed redundant Angular/Vue/React templates using engine fallback

## [0.3.0] - 2026-03-01

### Added

- **Angular Support**: Idiomatic Angular templates with standalone components
- **Vue Support**: Script setup and named slots
- **Framework Parity**: Equal feature support across all frameworks

### Changed

- Angular templates rewritten in idiomatic style
- Vue migrated to script setup with named slots
- Select navigation parity across frameworks

## [0.2.0] - 2026-02-25

### Added

- **Compound Component Pattern**: React static property pattern
- **Stories Opt-In**: `generateStories` flag in config
- **Output Restructuring**: Component subfolder organization

### Changed

- Template files reorganized on disk
- Opt-in stories logic implemented
- React templates updated with sub-component support

## [0.1.0] - 2026-02-22

### Added

- **Dark Mode**: OKLCH-based automatic dark mode derivation
- **Tailwind Support**: Full Tailwind CSS integration
- **Input Component**: With password toggle
- **Select Component**: Type-ahead functionality
- **E2E Tests**: Comprehensive integration test suite
- **Phase 1 Tasks**: CLI init, interactive add, Tailwind setup, eject

### Changed

- Migration to v0.1 architecture

## [0.0.6] - 2026-02-18

### Added

- **Playground Setup**: Development environment for all frameworks
- **Storybook Integration**: For component preview and testing

## [0.0.5] - 2026-02-14

### Added

- **Select Component**: Dropdown with keyboard navigation and combobox pattern

## [0.0.4] - 2026-02-10

### Added

- **Dialog Component**: Dialog with focus trap and confirm variant

## [0.0.3] - 2026-02-07

### Added

- **Card Component**: Container with hover/clickable variants

## [0.0.2] - 2026-02-03

### Added

- **Input Component**: Text input with validation states

## [0.0.1] - 2026-02-01

### Added

- **Project Setup**: Initial engine core
- **Testing Infrastructure**: Vitest setup
- **Button Component**: Multi-variant button with loading state
- **Architecture Documentation**: Initial system design
