# Build your first integration

[Documentation home](README.md) · [Pipeline concepts](pipelines.md) · [Local setup](getting-started.md)

Build an order integration that receives JSON over HTTP, creates a record in a CRM, combines the returned CRM ID with the order, and sends a new JSON document to a warehouse. You will test with **Mocks**, make **real HTTP calls to local demo services**, deploy a saved revision, and call its live endpoint.

The example uses the `0.8.0-rc.1` runtime contract. Its [complete files](examples/first-integration/README.md) are in this repository. No cloud account, external test service or connector credentials are needed. The CRM and warehouse are deliberately small local fixtures using synthetic data.

## 1. Start the Runtime API and portal

Follow [Run Elwood locally](getting-started.md) through management sign-in. Keep `npm run dev:all` running from the **`elwood-portal`** folder. Open **http://localhost:3000**.

Commands below run from the **backend `elwood` repository root**, in additional terminals. The API uses port 5000 and the demo services will use port 4010. This tutorial assumes these processes run directly on the same machine; `127.0.0.1` inside a container or cloud host would refer to that host instead.

## 2. Create a blank draft

In **Pipelines → New Pipeline**:

1. Select **Blank pipeline** under **Start from**.
2. Set **Pipeline ID** to `first-order-integration` and create it.
3. If you already created that ID in an earlier attempt, open its existing draft.

The pipeline ID identifies the saved bundle. The YAML's `endpoint` chooses the incoming HTTP route. The endpoint becomes live only after deployment.

## 3. Describe the flow in YAML

Replace the draft YAML with [pipeline.elwood.yaml](examples/first-integration/pipeline.elwood.yaml):

```yaml
version: 2
name: first-order-integration
description: Receive an order, create a CRM record, and deliver a warehouse order
mode: sync

sources:
  - name: order
    trigger: http
    endpoint: /tutorial/orders
    map: '{ order: $ }'

  - name: crm
    trigger: pull
    depends: order
    from:
      http:
        url: http://127.0.0.1:4010/crm/orders
        method: POST
        body: '{ externalId: $idm.order.id, email: $idm.order.customer.email }'
    map: '{ crm: $ }'

outputs:
  - name: warehouse
    map: prepare-order.elwood
    response: true
    destinations:
      http:
        - url: http://127.0.0.1:4010/deliveries
          method: POST
```

The `order` source wraps the incoming body in an `order` property. The `crm` source waits for `order`, posts selected fields, and adds the response under `crm`. That shared document is the **intermediate data model**, or IDM. Source maps explicitly choose these property names.

The `warehouse` output will map the completed IDM, deliver it, and return the same mapped document to the HTTP caller. This is a synchronous integration: the caller waits for the result. A POST belongs in a pull source here because we need its response before preparing the final delivery.

## 4. Write the transformation script

Use the editor's file tree to add **`prepare-order.elwood`**. If the YAML reference already appears in the tree, select it. Paste the contents of [prepare-order.elwood](examples/first-integration/prepare-order.elwood):

```elwood
let order = $.order
let lines = order.items | select item => {
  sku: item.sku,
  quantity: item.quantity,
  lineTotal: item.quantity * item.unitPrice
}
return {
  orderId: order.id,
  crmId: $.crm.id,
  customerEmail: order.customer.email.toLower(),
  lines: lines,
  total: lines | select line => line.lineTotal | sum
}
```

Here `$` is the completed IDM because this is an output map without a `path`. The script calculates line totals, sums them and includes the CRM ID. It does not make HTTP requests; the YAML connectors do that.

Choose **Save draft**, then **Validate**. Expect **Valid**. Saving stores the YAML and script together; neither action deploys the endpoint. If validation reports a missing script, check the exact filename and that it is included in the draft.

## 5. Test without contacting any system

Open **Test draft** and choose **Mocks** under **Connectors**.

Paste [input.json](examples/first-integration/input.json) into **Input payload**:

```json
{
  "id": "ORD-1001",
  "customer": { "email": "ada@example.test" },
  "items": [
    { "sku": "NOTEBOOK", "quantity": 2, "unitPrice": 12.5 },
    { "sku": "PEN", "quantity": 3, "unitPrice": 2 }
  ]
}
```

Paste the **entire contents** of [mocks.json](examples/first-integration/mocks.json) into **Mock fixtures**, then choose **Run**. You do not need the demo server yet.

The fixtures supply the CRM response and warehouse acknowledgement. Their `expectBody` fields also assert the exact outgoing JSON, so a wrong mapping fails the test instead of silently receiving a successful response. Only the `crm` pull source and `warehouse` destination need fixtures; the trigger uses the input above.

Expect a successful run and this `warehouse` output, also stored in [expected.json](examples/first-integration/expected.json):

```json
{
  "orderId": "ORD-1001",
  "crmId": "crm-ORD-1001",
  "customerEmail": "ada@example.test",
  "lines": [
    { "sku": "NOTEBOOK", "quantity": 2, "lineTotal": 25 },
    { "sku": "PEN", "quantity": 3, "lineTotal": 6 }
  ],
  "total": 31
}
```

Expand **Steps and data** to inspect `order`, `crm`, the IDM and `warehouse`. Expand **Connector calls** to see request/response data and headers. Mock HTTP calls use a synthetic `mock.invalid` transport URL; they have not contacted the loopback URLs in your YAML.

## 6. Observe a controlled failure

In the fixtures, change only **`sources.crm.statusCode` from `201` to `503`**, then run again in **Mocks** mode.

Expect the `crm` step to fail, a diagnostic explaining the rejected response, and no warehouse delivery. A test API request can complete successfully at the HTTP layer while the pipeline itself reports failure; the portal shows that pipeline outcome.

Restore the original fixtures and run once more. Expect success before continuing. These fixtures belong to the test input, not to the deployed YAML bundle.

## 7. Make real HTTP calls locally

From a second terminal at the backend repository root:

```sh
node docs/examples/first-integration/server.mjs
```

Leave it running. It exposes:

| Endpoint | Behavior |
|---|---|
| `POST http://127.0.0.1:4010/crm/orders` | Accepts `externalId` and `email`; returns a CRM ID |
| `POST http://127.0.0.1:4010/deliveries` | Records a warehouse delivery in memory |
| `GET http://127.0.0.1:4010/deliveries` | Lists received warehouse payloads |

In **Test draft**, switch **Connectors** to **Real systems**, keep the same input and choose **Run**. This mode uses the actual HTTP connectors and the local server. It should produce the same output as the mock test.

Open **http://127.0.0.1:4010/deliveries** in your browser. After one real test on a fresh demo server, expect one entry matching the warehouse JSON above. The earlier mock tests created none. In **Connector calls**, check the resolved loopback URLs, request bodies, CRM status `201` and warehouse status `202`.

“Real systems” means real connector I/O. In this lesson the systems are disposable local fixtures. Later, the same mode can write to your actual configured systems, using their scoped Test credentials.

## 8. Deploy and invoke the live integration

Choose **Save draft** if there are unsaved changes, then **Deploy**. The editor's **Deployed** revision should match the saved **Draft** revision.

The YAML endpoint `/tutorial/orders` is now served at:

```text
POST http://localhost:5000/api/v1/trigger/tutorial/orders
```

From another terminal at the backend repository root:

```sh
node docs/examples/first-integration/send.mjs
```

This client POSTs `input.json` to the live endpoint, checks HTTP 200 and compares the response with `expected.json`. It prints the returned JSON and the **`X-Elwood-Revision`** header. It does not use a management token: this teaching pipeline has no trigger authentication and is intended only for the loopback development runtime.

Refresh the demo's `/deliveries` page. After one real draft test and one live trigger on a fresh server, expect **two** entries. Each invocation is a new delivery; this tutorial does not add an idempotency policy.

In the portal's **Executions** view, open the live execution and inspect its revision, steps and connector calls. The earlier draft tests are marked as tests. A later draft edit will not change this live endpoint until you save and deploy that new revision.

## 9. Stop and continue learning

Ctrl+C stops the demo service and clears its in-memory deliveries. Ctrl+C in the `dev:all` terminal stops the portal and API. Your local draft and execution history remain in the API's ignored `.elwood` state directory; stopping a terminal does not erase them.

From here:

- [Connector contracts](connectors.md) and [scoped secrets](management-and-deployment.md#secret-and-filesystem-boundaries) explain how to replace the fixtures with actual CRM/warehouse systems and authentication.
- [Durable processing](durable-processing.md) explains async acceptance, retries, uncertain writes, resume and replay. Changing to async changes the caller's response contract; it does not automatically add distributed fan-out.
- [Storage retention](storage-retention.md) explains the default 30-day history and delivered-Blob policy.
- [Azure installation and pilot acceptance](pilot-handoff.md) covers deploying outside local development.
- [Pipeline YAML](pipeline-yaml-reference.md) and [DSL syntax](syntax-reference.md) are the field and language references.

The [complete example bundle](examples/first-integration/README.md) can stay in your source control alongside your own integration files. Saving a draft through the portal does not create a Git commit.
