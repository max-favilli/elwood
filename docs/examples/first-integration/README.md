# First integration example

Follow the [step-by-step tutorial](../../first-integration.md) to create and deploy this bundle through the portal.

| File | Purpose |
|---|---|
| `pipeline.elwood.yaml` | HTTP order → CRM HTTP call → transformed warehouse delivery and HTTP response |
| `prepare-order.elwood` | Combines the order with the CRM ID and calculates line totals |
| `input.json` | Synthetic order to paste into Test draft |
| `mocks.json` | Connector responses and assertions for offline mock testing |
| `expected.json` | Expected warehouse payload and successful live trigger response |
| `server.mjs` | Local CRM/warehouse fixture on `127.0.0.1:4010`, with deliveries held in memory |
| `send.mjs` | Sends `input.json` to the deployed local trigger and checks `expected.json` |

Node.js 22+ is sufficient for the two helper scripts; they have no npm dependencies. From the backend repository root:

```sh
node docs/examples/first-integration/server.mjs
```

In a second terminal, after saving and deploying the pipeline through the portal:

```sh
node docs/examples/first-integration/send.mjs
```

The demo API binds only to loopback, accepts at most 64 KiB per request and keeps at most 100 deliveries. It is intentionally disposable: restarting it clears the data. Use synthetic orders. Mock tests do not need this server. A real draft test and a live trigger each create a separate demo delivery; this example does not suppress duplicates.

Verification on 13 December 2026 used the published `0.8.0-rc.1` API bundle with isolated filesystem state and loopback ports. Draft creation/validation, strict mocks with zero demo calls, a controlled CRM 503, real connector calls, expected delivery/response, explicit deployment, revision pinning after draft edits, execution inspection and the shipped `send.mjs` client passed. This checks the tutorial's runtime flow; it does not certify external services or cloud performance.
