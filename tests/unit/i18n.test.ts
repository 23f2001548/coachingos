import en from '../../messages/en.json';
import hi from '../../messages/hi.json';

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? keys(v, `${p}${k}.`) : [`${p}${k}`],
  );

test('hi has exactly the same keys as en', () => {
  expect(keys(hi).sort()).toEqual(keys(en).sort());
});
