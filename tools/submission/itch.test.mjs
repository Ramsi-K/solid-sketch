import { describe, expect, it } from 'vitest';
import { inflateRawSync } from 'node:zlib';
import fc from 'fast-check';
import { checkSite, listZip, makeZip, reachable } from './itch.mjs';

const files = {
  'index.html':
    '<script type="module" src="./assets/main-A.js"></script><link href="./assets/styles-B.css" rel="stylesheet">',
  'assets/main-A.js':
    'import"./styles-C.js";new URL(`reconstruct.worker-D.js`,import.meta.url)',
  'assets/styles-C.js': 'x="http://www.w3.org/2000/svg"',
  'assets/styles-B.css': 'body{}',
  'assets/reconstruct.worker-D.js': '1',
  'assets/compare-E.js': 'import"./styles-C.js"',
  'compare.html': '<script src="./assets/compare-E.js"></script>',
};
const read = (n) => files[n];

describe('itch packing', () => {
  it('keeps what index.html reaches and drops compare', () => {
    const names = reachable(Object.keys(files), read);
    expect(names).toEqual([
      'assets/main-A.js',
      'assets/reconstruct.worker-D.js',
      'assets/styles-B.css',
      'assets/styles-C.js',
      'index.html',
    ]);
    expect(checkSite(names, read)).toEqual([]);
  });
  it('fails on an absolute http(s) URL', () => {
    const bad = {
      ...files,
      'assets/main-A.js': 'fetch("https://example.com/x.js")',
    };
    const problems = checkSite(
      ['index.html', 'assets/main-A.js', 'assets/reconstruct.worker-D.js'],
      (n) => bad[n],
    );
    expect(
      problems.some((p) => p.includes('external URL https://example.com/x.js')),
    ).toBe(true);
  });
  it('fails on a root-absolute html reference', () => {
    const bad = {
      ...files,
      'index.html': '<script src="/assets/main-A.js"></script>',
    };
    expect(
      checkSite(
        ['index.html', 'assets/reconstruct.worker-D.js'],
        (n) => bad[n],
      ).join(),
    ).toContain('root-absolute');
  });
  it('fails when the worker or index.html is missing or compare is present', () => {
    expect(checkSite(['index.html'], read)).toContain('worker file missing');
    expect(checkSite(['assets/reconstruct.worker-D.js'], read)).toContain(
      'index.html is not at the root',
    );
    expect(
      checkSite(
        ['index.html', 'compare.html', 'assets/reconstruct.worker-D.js'],
        read,
      ),
    ).toContain('compare file included');
  });
  it('fails when a shipped file links to the unshipped compare page', () => {
    const names = [
      'index.html',
      'assets/main-A.js',
      'assets/reconstruct.worker-D.js',
    ];
    const withLink = (n) =>
      n === 'assets/main-A.js' ? 'a.href="compare.html"' : '';
    expect(checkSite(names, withLink)).toContain(
      'assets/main-A.js links to compare.html, which is not shipped',
    );
    expect(
      checkSite(names, () => '').filter((p) => p.includes('compare')),
    ).toEqual([]);
  });
  it('zip round trip: names and contents survive (property)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.tuple(
            fc.stringMatching(/^[a-z]{1,8}\.[a-z]{2}$/),
            fc.uint8Array({ maxLength: 200 }),
          ),
          { selector: (e) => e[0], maxLength: 6 },
        ),
        (list) => {
          const entries = list.map(([name, d]) => ({
            name,
            data: Buffer.from(d),
          }));
          const zip = makeZip(entries);
          const listed = listZip(zip);
          expect(listed.map((e) => e.name)).toEqual(entries.map((e) => e.name));
          // local header data matches
          let p = 0;
          for (const e of entries) {
            const method = zip.readUInt16LE(p + 8),
              csize = zip.readUInt32LE(p + 18),
              nl = zip.readUInt16LE(p + 26);
            const body = zip.subarray(p + 30 + nl, p + 30 + nl + csize);
            expect(
              Buffer.from(method === 8 ? inflateRawSync(body) : body).equals(
                e.data,
              ),
            ).toBe(true);
            p += 30 + nl + csize;
          }
        },
      ),
    );
  });
  it('is deterministic', () => {
    const e = [{ name: 'a.txt', data: Buffer.from('hello hello hello') }];
    expect(makeZip(e).equals(makeZip(e))).toBe(true);
  });
});
