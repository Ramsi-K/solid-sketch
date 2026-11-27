import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createImportQueue } from './importQueue';

const run = (jobs: { slot: 'a' | 'b'; file: number }[], cancelAt = -1) => {
  const decoded: number[] = [], done: Record<string, number> = {}, order: string[] = [];
  const q = createImportQueue<'a' | 'b', number, number>(async f => { decoded.push(f); return f; });
  jobs.forEach((j, i) => {
    q.enqueue(j.slot, j.file, { onStart: () => order.push('start' + j.file), onDone: (_, r) => { done[j.slot] = r; }, onFail: () => {} });
    if (i === cancelAt) q.cancel(j.slot);
  });
  return { q, decoded, done, order };
};
describe('import queue', () => {
  it('never decodes a superseded queued import', async () => {
    const { q, decoded, done } = run([{ slot: 'a', file: 1 }, { slot: 'a', file: 2 }, { slot: 'a', file: 3 }]);
    await q.idle();
    expect(decoded).toEqual([3]);
    expect(done.a).toBe(3);
  });
  it('a cancelled slot is not decoded and shows no result', async () => {
    const { q, decoded, done } = run([{ slot: 'a', file: 1 }, { slot: 'b', file: 2 }], 0);
    await q.idle();
    expect(decoded).toEqual([2]);
    expect(done).toEqual({ b: 2 });
  });
  it('failure reports only for the latest request', async () => {
    const fails: number[] = [];
    const q = createImportQueue<'a', number, number>(async f => { throw new Error('x' + f); });
    q.enqueue('a', 1, { onStart() {}, onDone() {}, onFail: id => fails.push(id) });
    const id2 = q.enqueue('a', 2, { onStart() {}, onDone() {}, onFail: id => fails.push(id) });
    await q.idle();
    expect(fails).toEqual([id2]);
  });
  it('property: each slot ends with its last file; decodes run one at a time', async () => {
    await fc.assert(fc.asyncProperty(fc.array(fc.record({ slot: fc.constantFrom('a' as const, 'b' as const), file: fc.nat(99) }), { minLength: 1, maxLength: 12 }), async jobs => {
      let active = 0, maxActive = 0;
      const done: Record<string, number> = {};
      const q = createImportQueue<'a' | 'b', number, number>(async f => { active++; maxActive = Math.max(maxActive, active); await Promise.resolve(); active--; return f; });
      for (const j of jobs) q.enqueue(j.slot, j.file, { onStart() {}, onDone: (_, r) => { done[j.slot] = r; }, onFail() {} });
      await q.idle();
      for (const s of ['a', 'b'] as const) { const last = [...jobs].reverse().find(j => j.slot === s); expect(done[s]).toBe(last?.file); }
      expect(maxActive).toBeLessThanOrEqual(1);
    }), { numRuns: 100 });
  });
});
