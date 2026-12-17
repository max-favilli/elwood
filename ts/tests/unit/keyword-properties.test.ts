import { describe, it, expect } from 'vitest';
import { evaluate } from '../../src/index.js';
import { parseExpression } from '../../src/parser.js';

const keywords = ['let', 'if', 'then', 'else', 'match', 'return', 'true', 'false', 'null',
  'asc', 'desc', 'on', 'equals', 'into', 'from', 'memo', '_'];

function value(expression: string, input: unknown = null) {
  const result = evaluate(expression, input);
  expect(result.diagnostics).toEqual([]);
  expect(result.success).toBe(true);
  return result.value;
}

describe('keyword property names', () => {
  it.each(keywords)('reads %s in root, nested, wildcard and postfix contexts', word => {
    const fields = { [word]: 42 };
    const input = { ...fields, nested: fields, missing: null, items: [fields, fields] };
    for (const prefix of ['$.', '$?.', '$.nested.', '$?.nested?.', '($.nested).', '($.nested)?.'])
      expect(value(prefix + word, input)).toBe(42);
    for (const expression of [`$.items[*].${word}`, `$.items[*]?.${word}`,
      `$.items | select item => item.${word}`, `$.items | select item => item?.${word}`])
      expect(value(expression, input)).toEqual([42, 42]);
    expect(value(`$.missing?.${word}`, input)).toBeNull();
    expect(value(`$?.${word}`, null)).toBeNull();
    expect(value(`$.${word}?`, input)).toBe(42);
  });

  it.each(keywords)('accepts %s in object keys, interpolation and recursive descent', word => {
    const fields = { [word]: 42 };
    expect(value(`{ ${word}: 42 }`)).toEqual(fields);
    expect(value('`value={$.' + word + '}`', fields)).toBe('value=42');
    expect(value(`$.nested..${word}`, { nested: fields })).toEqual([42]);
  });

  it.each(keywords)('keeps %s(...) as a method call after a dot', word => {
    for (const prefix of ['$.', '$?.', '$.nested.', '$.nested?.', '($.nested).', '($.nested)?.', '$.items[*].', 'row.', 'row?.']) {
      const { ast, diagnostics } = parseExpression(prefix + word + '(1)');
      expect(diagnostics).toEqual([]);
      expect(ast).toMatchObject({ type: 'MethodCall', methodName: word, arguments: [{ type: 'Literal', value: 1 }] });
    }
  });

  it('evaluates the Eagle mail expression and optional chain', () => {
    const input = { from: { address: 'a@b.c' } };
    expect(value("$.from.address == 'a@b.c'", input)).toBe(true);
    expect(value("$?.from?.address == 'a@b.c'", input)).toBe(true);
    expect(value('$.from.address.toUpper()', input)).toBe('A@B.C');
  });

  it.each([
    ['[1, 2] | reduce (acc, x) => acc + $?.from from 10', 16],
    ['if $?.true then $?.from else 0', 3],
    ['[true, false, null]', [true, false, null]],
    ['[{ from: 1 }, { from: 2 }] | orderBy row => row.from desc | select row => row.from', [2, 1]],
  ])('preserves keyword grammar in %s', (expression, expected) => {
    expect(value(expression as string, { from: 3, true: true })).toEqual(expected);
  });

  it.each(['($.nested)?.42', "($.nested)?.'from'", '{ 42: 1 }', '{ +: 1 }'])
    ('rejects non-word property names in %s', expression => {
      expect(() => parseExpression(expression)).toThrow();
    });
});
