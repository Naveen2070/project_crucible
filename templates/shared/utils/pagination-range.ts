/**
 * Framework-agnostic page-range calculator for Pagination.
 *
 * Returns the sequence of items to render: page numbers plus `'ellipsis-start'` /
 * `'ellipsis-end'` placeholders where pages are collapsed. The first and last `boundaryCount`
 * pages and `siblingCount` pages around the current one are always shown, and the number of
 * items stays constant while paging, so the control does not change width as you click through.
 */
export type PaginationItem = number | 'ellipsis-start' | 'ellipsis-end';

export interface PaginationRangeOptions {
  /** Pages shown on each side of the current page. Default 1. */
  siblingCount?: number;
  /** Pages always shown at the start and the end. Default 1. */
  boundaryCount?: number;
}

const range = (from: number, to: number): number[] =>
  to < from ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function getPaginationRange(
  page: number,
  pageCount: number,
  { siblingCount = 1, boundaryCount = 1 }: PaginationRangeOptions = {},
): PaginationItem[] {
  const total = Math.max(0, Math.floor(pageCount));
  if (total === 0) return [];
  const current = Math.min(Math.max(1, Math.floor(page)), total);
  const sibling = Math.max(0, Math.floor(siblingCount));
  const boundary = Math.max(0, Math.floor(boundaryCount));

  // boundary + ellipsis + (siblings, current, siblings) + ellipsis + boundary
  const slots = boundary * 2 + sibling * 2 + 3;
  if (total <= slots + 2) return range(1, total);

  const startPages = range(1, boundary);
  const endPages = range(total - boundary + 1, total);

  const siblingsStart = Math.max(
    Math.min(current - sibling, total - boundary - sibling * 2 - 1),
    boundary + 2,
  );
  const siblingsEnd = Math.min(
    Math.max(current + sibling, boundary + sibling * 2 + 2),
    endPages.length > 0 ? endPages[0] - 2 : total - 1,
  );

  const before: PaginationItem[] =
    siblingsStart > boundary + 2
      ? ['ellipsis-start']
      : boundary + 1 < total - boundary
        ? [boundary + 1]
        : [];
  const after: PaginationItem[] =
    siblingsEnd < total - boundary - 1
      ? ['ellipsis-end']
      : total - boundary > boundary
        ? [total - boundary]
        : [];

  return [...startPages, ...before, ...range(siblingsStart, siblingsEnd), ...after, ...endPages];
}
