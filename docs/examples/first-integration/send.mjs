// Run from any directory after deploying the tutorial pipeline locally.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const input = JSON.parse(await readFile(new URL('./input.json', import.meta.url), 'utf8'));
const expected = JSON.parse(await readFile(new URL('./expected.json', import.meta.url), 'utf8'));
const port = Number(process.env.ELWOOD_TUTORIAL_API_PORT ?? 5000);
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535, 'ELWOOD_TUTORIAL_API_PORT must be a valid port.');
const response = await fetch(`http://127.0.0.1:${port}/api/v1/trigger/tutorial/orders`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(input), signal: AbortSignal.timeout(30000),
});
const body = await response.text();
assert.equal(response.status, 200, `Trigger returned ${response.status}: ${body}. Save and deploy the tutorial pipeline, and start server.mjs first.`);
assert.deepEqual(JSON.parse(body), expected);
console.log(JSON.stringify(JSON.parse(body), null, 2));
console.log('Matches expected.json. Deployed revision:', response.headers.get('x-elwood-revision'));
