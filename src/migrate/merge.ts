import { diff3Merge, mergeDiff3 } from 'node-diff3';

export interface MergeResult {
  text: string;
  conflicts: number;
  clean: boolean;
}

/** Normalize CRLF to LF. Windows checkouts (autocrlf) make this a real, not hypothetical, case. */
export function toLF(s: string): string {
  return s.replace(/\r\n/g, '\n');
}

/**
 * 3-way merge of a generated file: BASE (pristine at last generation), THEIRS (current template
 * render), OURS (on disk). Wraps node-diff3's `mergeDiff3`, which defaults to splitting strings on
 * `/\s+/` (word-level) — overridden to `\n` here since these are source files, not prose.
 */
export function mergeThreeWay(base: string, theirs: string, ours: string): MergeResult {
  const baseLF = toLF(base);
  const theirsLF = toLF(theirs);
  const oursLF = toLF(ours);

  const { conflict, result } = mergeDiff3(oursLF, baseLF, theirsLF, { stringSeparator: '\n' });

  return {
    text: result.join('\n'),
    conflicts: result.filter((line) => line === '<<<<<<<').length,
    clean: !conflict,
  };
}

export type HunkChoice = 'ours' | 'theirs' | 'both' | 'base';

export interface ConflictHunk {
  /** 1-based position among this file's conflicts. */
  index: number;
  total: number;
  ours: string[];
  theirs: string[];
  base: string[];
  /** 0-based line in OURS where the hunk starts, for display. */
  oursLine: number;
}

/**
 * Like `mergeThreeWay`, but asks `resolve` to settle each conflicting hunk instead of emitting
 * markers. Non-conflicting regions merge exactly as in `mergeThreeWay`. Returns the resolved
 * text; `skipped` is true if the resolver returned `undefined` for any hunk, in which case the
 * caller should leave the file alone.
 */
export async function mergeThreeWayByHunk(
  base: string,
  theirs: string,
  ours: string,
  resolve: (hunk: ConflictHunk) => Promise<HunkChoice | undefined>,
): Promise<{ text: string; skipped: boolean; resolved: number }> {
  const regions = diff3Merge(toLF(ours), toLF(base), toLF(theirs), { stringSeparator: '\n' });
  const total = regions.filter((r) => r.conflict).length;
  const out: string[] = [];
  let index = 0;
  let resolved = 0;

  for (const region of regions) {
    if (region.ok) {
      out.push(...region.ok);
      continue;
    }
    index++;
    const c = region.conflict!;
    const choice = await resolve({
      index,
      total,
      ours: c.a,
      theirs: c.b,
      base: c.o,
      oursLine: c.aIndex,
    });
    if (choice === undefined) return { text: '', skipped: true, resolved };
    resolved++;
    if (choice === 'ours') out.push(...c.a);
    else if (choice === 'theirs') out.push(...c.b);
    else if (choice === 'base') out.push(...c.o);
    else out.push(...c.a, ...c.b);
  }

  return { text: out.join('\n'), skipped: false, resolved };
}
