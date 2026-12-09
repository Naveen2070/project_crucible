import { describe, it, expect } from 'vitest';
import { getPaginationRange as range } from '../../../templates/shared/utils/pagination-range';

describe('getPaginationRange', () => {
  it('shows every page when they all fit', () => {
    expect(range(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(range(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('collapses the end when near the start', () => {
    expect(range(1, 10)).toEqual([1, 2, 3, 4, 5, 'ellipsis-end', 10]);
  });

  it('collapses both sides in the middle', () => {
    expect(range(5, 10)).toEqual([1, 'ellipsis-start', 4, 5, 6, 'ellipsis-end', 10]);
  });

  it('collapses the start when near the end', () => {
    expect(range(10, 10)).toEqual([1, 'ellipsis-start', 6, 7, 8, 9, 10]);
  });

  it('keeps the item count constant while paging (no width jump)', () => {
    const sizes = new Set(Array.from({ length: 20 }, (_, i) => range(i + 1, 20).length));
    expect(sizes.size).toBe(1);
  });

  it('honours siblingCount and boundaryCount', () => {
    expect(range(10, 20, { siblingCount: 2 })).toEqual([1, 'ellipsis-start', 8, 9, 10, 11, 12, 'ellipsis-end', 20]);
    expect(range(10, 20, { boundaryCount: 2 })).toEqual([1, 2, 'ellipsis-start', 9, 10, 11, 'ellipsis-end', 19, 20]);
  });

  it('clamps out-of-range input and handles empty', () => {
    expect(range(99, 10)).toEqual(range(10, 10));
    expect(range(-3, 10)).toEqual(range(1, 10));
    expect(range(1, 0)).toEqual([]);
  });
});
