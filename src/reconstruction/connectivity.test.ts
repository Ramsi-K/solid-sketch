import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { componentSizes } from './connectivity';

describe('componentSizes', () => {
  it('counts face-adjacent pieces; diagonal cells are separate', () => {
    // 2D 3x3: a plus sign is one piece, a diagonal pair is two.
    const plus = [0, 1, 0, 1, 1, 1, 0, 1, 0];
    expect(componentSizes(plus, 3, 3, 1)).toEqual([5]);
    const diagonal = [1, 0, 0, 0, 1, 0, 0, 0, 0];
    expect(componentSizes(diagonal, 3, 3, 1)).toEqual([1, 1]);
  });

  it('3D: two voxels touching along an edge are two pieces; face neighbours are one', () => {
    const grid = (cells: Array<[number, number, number]>) => {
      const a = new Uint8Array(27);
      for (const [i, j, k] of cells) a[(j * 3 + k) * 3 + i] = 1;
      return a;
    };
    expect(componentSizes(grid([[0, 0, 0], [1, 0, 0]]), 3, 3, 3)).toEqual([2]);
    expect(componentSizes(grid([[0, 0, 0], [1, 1, 0]]), 3, 3, 3)).toEqual([1, 1]);
    expect(componentSizes(grid([[0, 0, 0], [1, 1, 1]]), 3, 3, 3)).toEqual([1, 1]);
  });

  it('property: sizes add up to the number of filled cells', () => {
    fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 24, maxLength: 24 }), (bits) => {
        const data = Uint8Array.from(bits, (b) => (b ? 1 : 0));
        const total = componentSizes(data, 4, 3, 2).reduce((a, b) => a + b, 0);
        expect(total).toBe(data.reduce((a, b) => a + b, 0));
      }),
    );
  });
});
