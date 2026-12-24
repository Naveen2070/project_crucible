import { diff3Merge } from 'node-diff3';

/** Formatting (whitespace, letter case) is not an edit. */
export const normalizeLine = (line: string) => line.replace(/\s+/g, '').toLowerCase();
/** `--color-text: …` in CSS, `"colorText": …` in the React Native files. */
const keyOf = (line: string) => line.match(/^\s*"?([\w-]+)"?\s*:(?!:)/)?.[1];

/**
 * Reconstructs what was generated, for a token file with no recorded original: the lines of
 * `ours` that Crucible could have generated (`generated`, normalized), plus a stand-in for each
 * edited value so the merge sees it as changed. Lines and blocks the user added are left out.
 */
export function guessBase(ours: string, theirs: string, generated: Set<string>): string {
  const known = new Set(theirs.split('\n').map(keyOf));
  const seen = new Set<string>();
  const blocks: { path: string; generated: boolean }[] = [];
  const base: string[] = [];

  for (const line of ours.split('\n')) {
    const norm = normalizeLine(line);
    const parent = blocks[blocks.length - 1] ?? { path: '', generated: true };
    const closes = norm.startsWith('}');
    if (norm.endsWith('{')) {
      // Each generated block occurs once: a second `:root {` is the user's own.
      const at = `${parent.path}>${norm}`;
      const own = !parent.generated || !generated.has(norm) || seen.has(at);
      seen.add(at);
      blocks.push({ path: at, generated: !own });
      if (!own) base.push(line);
      continue;
    }
    if (closes) blocks.pop();
    if (!parent.generated) continue;
    const key = keyOf(line);
    if (generated.has(norm)) base.push(line);
    else if (key && known.has(key)) base.push(`${key}: <edited>`);
  }
  return base.join('\n');
}

/**
 * 3-way merge of a token file, per value: a value the user changed wins, everything else follows
 * `theirs`. A line merge alone is not enough, as a config change touches runs of adjacent lines.
 * `kept` lists the user's values that the new version would have set differently.
 */
export function mergeTokens(base: string, theirs: string, ours: string) {
  const kept: string[] = [];
  const out: string[] = [];
  const regions = diff3Merge(ours, base, theirs, { stringSeparator: '\n' });
  for (const region of regions) {
    out.push(...(region.ok ?? mergeHunk(region.conflict!, kept)));
  }
  return { text: out.join('\n'), kept };
}

function mergeHunk({ a: ours, o: base, b: theirs }: Record<'a' | 'o' | 'b', string[]>, kept: string[]) {
  const unedited = new Set(base.map(normalizeLine));
  const baseKeys = new Set(base.map(keyOf));

  if (theirs.length === 0) {
    // Removed upstream (e.g. dark mode switched off). Values edited inside a removed block have
    // nowhere to live any more, so leave them as a comment.
    const live: string[] = [];
    const orphaned: string[] = [];
    let depth = 0;
    for (const line of ours) {
      const removed = unedited.has(normalizeLine(line));
      if (depth > 0 || (removed && line.trimEnd().endsWith('{'))) {
        if (line.trimEnd().endsWith('{')) depth++;
        else if (line.trim().startsWith('}')) depth--;
        else if (!removed && line.trim()) orphaned.push(line.replace(/\/\*|\*\//g, '').trim());
      } else if (!removed) live.push(line);
    }
    if (orphaned.length > 0) {
      kept.push(...orphaned.map((l) => keyOf(l) ?? l));
      live.push('/* Your values from a block the config no longer generates:', ...orphaned, '*/');
    }
    return live;
  }

  const out = [...theirs];
  let at = 0; // position in `out` that corresponds to the current line of `ours`
  const find = (match: (line: string) => boolean) => out.findIndex((l, i) => i >= at && match(l));

  for (const line of ours) {
    const key = keyOf(line);
    const same = key ? find((l) => keyOf(l) === key) : -1;
    if (unedited.has(normalizeLine(line))) {
      if (same >= 0) at = same + 1;
      else if (line.trimEnd().endsWith('{')) {
        const open = find((l) => l.trimEnd().endsWith('{'));
        if (open >= 0) for (at = open + 1; out[at]?.trimEnd().endsWith('{'); ) at++;
      } else if (line.startsWith('}')) {
        const close = find((l) => l.startsWith('}'));
        if (close >= 0) at = close + 1;
      }
    } else if (same >= 0 && baseKeys.has(key)) {
      if (normalizeLine(out[same]) !== normalizeLine(line)) kept.push(key!);
      out[same] = out[same].match(/^\s*/)![0] + line.trimStart();
      at = same + 1;
    } else {
      out.splice(at++, 0, line);
    }
  }
  return out;
}
