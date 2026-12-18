import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { evaluate, execute, type ElwoodEvaluationOptions } from '../../src/index.js';
import { evaluateExpression, evaluateScript } from '../../src/evaluator.js';
import { parseExpression, parseScript } from '../../src/parser.js';

interface ClockCase {
  name: string; clock: string; expression?: string; script?: string; input: unknown; expected: unknown;
}
const cases: ClockCase[] = JSON.parse(readFileSync(resolve(__dirname, '../../../spec/host-options/clock.json'), 'utf8'));

describe('per-evaluation clock', () => {
  it.each(cases)('$name', c => {
    const options: ElwoodEvaluationOptions = { clock: () => new Date(c.clock) };
    const result = c.script ? execute(c.script, c.input, undefined, options)
      : evaluate(c.expression!, c.input, undefined, options);
    expect(result.diagnostics).toEqual([]);
    expect(result.success).toBe(true);
    expect(result.value).toEqual(c.expected);
  });

  it('reads once per clock-function invocation, not once per evaluation', () => {
    let calls = 0;
    const result = execute("return [now(), utcNow(), utcnow(), now('HH:mm:ss', 'UTC'), toUnixTimeSeconds()]", null,
      undefined, { clock: () => new Date(calls++ * 1000) });
    expect(result.success).toBe(true);
    expect(result.value).toEqual(['1970-01-01T00:00:00Z', '1970-01-01T00:00:01Z', '1970-01-01T00:00:02Z', '00:00:03', '4']);
    expect(calls).toBe(5);
  });

  it.each([
    ["toUnixTimeSeconds('1970-01-01T00:00:42Z')", '42'],
    ["'1970-01-01T00:00:42Z'.toUnixTimeSeconds()", '42'],
    ["'2020-07-12T14:57:08Z'.add('01:00:00')", '2020-07-12T15:57:08Z'],
    ["'2020-07-12T14:57:08Z'.dateFormat('yyyy-MM-dd')", '2020-07-12'],
  ])('does not read the clock for explicit dates: %s', (expression, expected) => {
    const result = evaluate(expression, null, undefined, { clock: () => { throw new Error('Clock must not be read'); } });
    expect(result.success).toBe(true);
    expect(result.value).toBe(expected);
  });

  it('keeps the system-clock default without options or a callback', () => {
    const before = Math.floor(Date.now() / 1000);
    const results = [evaluate('toUnixTimeSeconds()', null), evaluate('toUnixTimeSeconds()', null, undefined, {}), execute('return utcnow()', null)];
    const after = Math.floor(Date.now() / 1000);
    for (const result of results) {
      expect(result.success).toBe(true);
      const seconds = /^\d+$/.test(String(result.value)) ? Number(result.value) : Date.parse(String(result.value)) / 1000;
      expect(seconds).toBeGreaterThanOrEqual(before);
      expect(seconds).toBeLessThanOrEqual(after);
    }
  });

  it('isolates interleaved calls and reentrant fixed/live evaluations', async () => {
    const results = await Promise.all([10, 20].map(async seconds => {
      await Promise.resolve();
      return execute('return [toUnixTimeSeconds(), toUnixTimeSeconds()]', null, undefined, {
        clock: () => {
          const inner = evaluate('toUnixTimeSeconds()', null, undefined, { clock: () => new Date(30000) });
          expect(inner.value).toBe('30');
          const before = Math.floor(Date.now() / 1000);
          const live = evaluate('toUnixTimeSeconds()', null);
          expect(Number(live.value)).toBeGreaterThanOrEqual(before);
          expect(Number(live.value)).toBeLessThanOrEqual(Math.floor(Date.now() / 1000));
          return new Date(seconds * 1000);
        },
      });
    }));
    expect(results.map(r => r.success)).toEqual([true, true]);
    expect(results.map(r => r.value)).toEqual([['10', '10'], ['20', '20']]);
  });

  it('supports bindings and direct AST entry points', () => {
    const options = { clock: () => new Date(0) };
    expect(evaluate('$prefix + now()', null, { $prefix: 'at ' }, options).value).toBe('at 1970-01-01T00:00:00Z');
    expect(evaluateExpression(parseExpression('now()').ast, null, undefined, options)).toBe('1970-01-01T00:00:00Z');
    expect(evaluateScript(parseScript('return now()').ast, null, undefined, options)).toBe('1970-01-01T00:00:00Z');
  });

  it('reports an invalid clock result as a diagnostic', () => {
    const result = evaluate('now()', null, undefined, { clock: () => new Date(NaN) });
    expect(result.success).toBe(false);
    expect(result.diagnostics[0].message).toContain('clock must return a valid Date');
    // A failed evaluation must not leave the bad callback installed anywhere.
    expect(evaluate('now()', null).success).toBe(true);
  });
});
