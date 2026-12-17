# Keeping generated components up to date

Crucible records what it generated in `.crucible/manifest.json` (manifest v2 stores the pristine
text of every file as its *base*). That is enough to merge template improvements into files you
have edited.

## The four states

| State | Meaning | `upgrade` does |
| --- | --- | --- |
| clean | disk, base and the current template agree | nothing |
| upstream-updated | you did not touch it, the template changed | writes the new template |
| user-edited | you changed it, the template did not | leaves it alone |
| diverged | both changed | 3-way merges base / template / yours |

Files whose plugin has gone away are reported as `orphaned` and are never touched or deleted.
Manifests written before v2 have no base, so such files can only be `clean` or `user-edited`.

## Commands

```bash
crucible audit                 # list states; exits 1 if anything diverged (--strict: any drift)
crucible diff Button           # line diff of what a template update would change
crucible upgrade --dry-run     # preview
crucible upgrade               # merge; conflicts get <<<<<<< markers, exit code 1
crucible upgrade -i            # resolve conflicts hunk by hunk
crucible upgrade --strategy theirs|ours
crucible upgrade --from 1.2.2  # also run codemods introduced after 1.2.2
crucible restore --list        # backups written before every upgrade
crucible restore               # put the newest backup back (or --from <timestamp>, or a component)
```

`crucible add Button --upgrade-safe` does the same thing for components you name: ones you already
have are previewed (a dry run, nothing written), then merged after a confirmation (`-y` skips it) with
the backups below; ones you don't have yet are scaffolded as usual. It refuses to run with `--force`,
and `--dry-run` stops after the preview.

Every `upgrade` run first copies the files it is about to change into
`.crucible/backups/<timestamp>/` (the five newest runs are kept; `--no-backup` skips this).

`restore` only puts file contents back. The manifest is left as it is, so a restored file will show
up as `user-edited` or `diverged` on the next `audit`.

## Codemods

A codemod rewrites your edited file so it follows a convention a newer template introduced, before
the merge runs. They are idempotent, listed in `src/migrate/codemods.ts`, and keyed by the version
that introduced the template change.
