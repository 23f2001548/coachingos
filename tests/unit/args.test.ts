import { parseArgs } from '../../scripts/lib/args';

test('parses --name value pairs', () => {
  expect(parseArgs(['--slug', 'abc', '--name', 'A B'], ['slug', 'name'])).toEqual({ slug: 'abc', name: 'A B' });
});

test('throws for a missing required flag', () => {
  expect(() => parseArgs(['--slug', 'abc'], ['slug', 'name'])).toThrow('Missing --name');
});

test('throws for a flag without a value', () => {
  expect(() => parseArgs(['--slug'], ['slug'])).toThrow('Missing --slug');
});
