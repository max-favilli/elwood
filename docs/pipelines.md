# What is Elwood Pipelines?

[Documentation home](README.md) · [Run locally](getting-started.md) · [First integration tutorial](first-integration.md)

Elwood Pipelines is an open-source integration runtime for moving and transforming data between systems. You describe an integration in YAML, write data transformations in the Elwood DSL, and use the portal to validate, test, deploy and inspect its executions. An adopting organization runs the platform in its own infrastructure.

**Hyperscaler independence is a central product goal.** Azure is the first supported native cloud deployment; AWS and Google Cloud support are planned. The intended experience is to keep pipeline orchestration and scripts when changing clouds, and change deployment settings and connection bindings. The [cloud portability roadmap](cloud-portability.md) explains the remaining work, including provider-specific business connectors and migration checks. Those deployments are not available yet, and no release dates are committed.

For example, an online shop can POST an order to Elwood. The pipeline sends selected fields to a CRM, captures the CRM's returned identifier, combines that identifier with the original order, and sends a different JSON document to a warehouse API.

## The language, runtime and portal

| Part | Responsibility |
|---|---|
| **Elwood DSL** | Transform data: select fields, filter and map collections, calculate values and combine records. It can be embedded independently in .NET or TypeScript applications. |
| **Pipeline runtime** | Accept triggers, order connector calls, evaluate transformations, deliver outputs and retain execution history. Durable modes add acceptance/recovery and authored retry policies. |
| **Portal** | Edit YAML/scripts, save drafts, validate, choose real or mock testing, deploy revisions and inspect executions/items. |

YAML decides **when and where** work happens. The DSL decides **what the data looks like**. The first release is designed for developers comfortable with code; authoring uses YAML and script editors.

## Follow an order through a pipeline

```mermaid
flowchart LR
    Shop[Shop HTTP request] --> Order[Order trigger source]
    Order --> CRM[CRM HTTP pull source]
    CRM --> IDM[Shared intermediate data]
    IDM --> Map[Output transformation]
    Map --> Warehouse[Warehouse HTTP destination]
    Warehouse --> Response[Return mapped output to caller]
```

1. **A trigger starts an execution.** A source with `trigger: http` and `endpoint: /tutorial/orders` receives the body posted to `/api/v1/trigger/tutorial/orders`, after that pipeline is deployed.
2. **Sources build shared data.** The trigger's `map: '{ order: $ }'` contributes an `order` property. A later source with `depends: order` can read it and call the CRM.
3. **Connector responses become more data.** The CRM source's `map: '{ crm: $ }'` contributes the returned CRM object.
4. **An output transforms the combined data.** Its map produces the warehouse schema using the order and CRM ID.
5. **Destinations deliver that output.** A destination can POST the mapped JSON. In a synchronous flow, `response: true` also selects the mapped output returned to the original caller after successful execution.

A pull source can make an HTTP **POST**, not just a read: use one when a subsequent transformation needs the remote response. Destination receipts are available in execution history; they are not automatically merged back into the shared data model.

## The intermediate data model (IDM)

The IDM is the JSON document sources build for the rest of the execution. Source names identify steps and dependencies; they do not automatically create properties in that document. The source maps choose its shape.

After the two maps above, it could contain:

```json
{
  "order": { "id": "ORD-1001", "customer": { "email": "ada@example.test" }, "items": [] },
  "crm": { "id": "crm-ORD-1001" }
}
```

The most useful bindings are:

| Location | `$` | `$idm` |
|---|---|---|
| Trigger/source map | Incoming payload or that source's fetched response | Shared data accumulated so far |
| Output map without `path` | Completed IDM | Completed IDM |
| Output map with `path` | The selected value | Completed IDM |

Use `$idm` explicitly when building a pull request body from completed dependencies. In a source map, `$source` exposes source metadata; it is not an output-map binding. Distributed fan-out additionally exposes item bindings such as `$slice` and `$index`. See the [YAML reference](pipeline-yaml-reference.md) for precise contexts and [fan-out example](examples/distributed-fanout/README.md) before using them.

Small maps can be inline expressions. Larger transformations can live in `.elwood` files referenced by the YAML. A deployable bundle contains the YAML **and** all referenced scripts.

## From draft to a running integration

```text
Create/edit → Save draft → Validate → Test draft → Save final draft → Deploy
```

- **Save draft** stores the definition. It does not activate its endpoint.
- **Validate** checks the editor snapshot. It does not execute external systems.
- **Test draft** runs the current snapshot with an explicit choice of **Mocks** or **Real systems**, including unsaved edits. Mock runs cannot fall through to real connectors. Real tests can write to their configured destinations.
- **Deploy** activates the saved revision. Each execution keeps the revision it started with; editing or deploying a newer draft does not replace a running execution's scripts.

Draft tests execute synchronously even when the YAML declares `mode: async`. They help verify transformations and connector behavior; they do not simulate process crashes or broker redelivery. The [first tutorial](first-integration.md) walks through each action.

## Synchronous, asynchronous and distributed execution

| Mode/profile | What it means |
|---|---|
| `mode: sync` | The caller waits for the execution and its designated response output. Request cancellation and the configured synchronous budget apply. |
| `mode: async` | The runtime durably accepts the input before acknowledging it, then processes it through workers. An HTTP trigger returns 202 with an execution ID. Inspect history for the eventual outcome. |
| Explicit Azure/Redis distributed profile | Sources/outputs can expand into independently owned work items with bounded concurrency, item inspection and selected recovery. It must be enabled in the host as well as configured in YAML. |

Async does not automatically mean distributed fan-out. The ordinary durable profile processes steps within an execution serially. Local real/mock tests can exercise fan-out mappings sequentially, but the filesystem development host does not provide the cloud distributed execution profile.

## Failures, recovery and retention

An invalid transformation or missing script fails its step with diagnostics. Warnings are retained even on successful steps. Execution history includes step data, attempts and connector details; sensitive credential headers are redacted.

The pipeline maintainer authors retry policy. A timed-out write may already have reached the destination, so an uncertain write follows that policy or waits for explicit operator acknowledgement. **Resume/selected retry** preserves recorded completed work; **replay** starts a new execution and may repeat deliveries. Elwood cannot make an arbitrary remote API's writes exactly once. Use destination idempotency where appropriate.

Internal execution history and delivered Blob outputs default to **30-day retention**, configurable per pipeline/destination. Source-owned files are not deleted by this policy. Optional file-content duplicate detection has its own configurable history window; the default is to process inputs unless skipping is explicitly configured.

Read [durable processing](durable-processing.md), [storage retention](storage-retention.md) and [duplicate detection](content-deduplication.md) when moving beyond the first example.

## What is available in the documented pilot?

The `0.8.0-rc.1` pilot includes HTTP, SQL Server stored procedures and Azure Blob connectors, external RabbitMQ ingress, Event Grid Blob-created ingress, the portal and native Azure installation assets. Internal scheduling can use Storage Queue or Service Bus. The distributed profile uses Redis alongside durable storage.

Native AWS and Google Cloud support are planned in the [portability roadmap](cloud-portability.md). They, dedicated SFTP/TQL connectors and the wider Eagle large-payload/production-volume envelope are not supplied by this pilot. A local successful example is a starting point for an integration, not cloud load certification. Use the [connector contracts](connectors.md) and [release handoff](pilot-handoff.md) for exact supported behavior and limits.

**Next:** [start the local runtime and portal](getting-started.md), then [build your first integration](first-integration.md).
