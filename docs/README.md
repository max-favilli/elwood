# Elwood documentation

Elwood has two parts: a **DSL for transforming data** and **Pipelines for running integrations**. You can use the DSL independently. Pipelines use YAML to describe orchestration and Elwood expressions or scripts to transform the data. The separate [portal repository](https://github.com/max-favilli/elwood-portal) provides the editor and execution history.

**Hyperscaler independence is a core goal:** Azure is the first native cloud release, with AWS and Google Cloud planned. See the [portability roadmap](cloud-portability.md) for what moving an integration should involve and what remains to be built.

## Start here

1. [What is Elwood Pipelines?](pipelines.md) — concepts, a worked data flow, execution modes and supported scope.
2. [Run locally](getting-started.md) — start the Runtime API and portal, then sign in.
3. [Build your first integration](first-integration.md) — receive an order, call a CRM, transform the result and deliver it to a warehouse; test with mocks and real local HTTP services, then deploy.

For standalone transformations, start with the [DSL syntax reference](syntax-reference.md), [.NET integration guide](dotnet-integration-guide.md) or [browser playground](https://max-favilli.github.io/elwood/).

## Build and test pipelines

| Guide | Use it for |
|---|---|
| [Pipeline YAML reference](pipeline-yaml-reference.md) | Sources, dependencies, maps, IDM, outputs and exact field names. Read its implementation limits first: some sections describe planned capabilities. |
| [DSL syntax](syntax-reference.md) | Expressions, scripts, pipes, lambdas, methods and diagnostics |
| [Connector contracts](connectors.md) | HTTP authentication, SQL procedures, Blob reads/writes, RabbitMQ and Event Grid ingress |
| [Local testing](local-testing.md) | Real/mock selection, fixtures, connector details and management test API |
| [Drafts and deployments](management-and-deployment.md) | Save, validate, test, deploy, revision pinning, permissions and secrets |
| [Durable processing](durable-processing.md) | Async acceptance, retries, uncertain writes, resume and replay |
| [Distributed work items](distributed-work-items.md) | Explicit source/output fan-out, Redis, ordered aggregation and the installed profile |
| [Item inspection and recovery](item-inspection-recovery-design.md) | Item states, inspection endpoints, selected retry and replay acknowledgements |

## Examples

| Example | What you build |
|---|---|
| [First integration](examples/first-integration/README.md) | A complete local order flow, with its own disposable CRM/warehouse API |
| [Public HTTP examples](examples/public-http/README.md) | Echo, cart creation, error and timeout cases; public services are optional |
| [Connector examples](examples/connectors/README.md) | Authenticated orders, RabbitMQ/SQL/SAP and Deldo Blob/SQL imports |
| [Distributed fan-out](examples/distributed-fanout/README.md) | Explicit concurrent work items and local fixtures |

The first tutorial is created from a **Blank pipeline**. The public HTTP and connector examples are also available through **New Pipeline → Start from** in the portal.

## Install and operate

| Guide | Use it for |
|---|---|
| [Published pilot handoff](pilot-handoff.md) | Release artifacts, supported profiles, Deldo/Eagle setup and consumer acceptance |
| [Native Azure installation](../infra/azure-small/README.md) | Bicep provisioning, identity, configuration, bootstrap and runtime deployment |
| [Cloud portability roadmap](cloud-portability.md) | Current cloud support, planned AWS/GCP packages and migration acceptance criteria |
| [Azure operations](azure-operations.md) | Readiness, retention health, recovery, upgrades and operating limits |
| [Storage retention](storage-retention.md) | Default 30-day history/output retention, ownership and cleanup |
| [File-content duplicate detection](content-deduplication.md) | Optional content-hash suppression, expiry and replay override |
| [Large-file capacity profile](capacity-profile.md) | Measured file workload and hosting assumptions |
| [Pilot release evidence](m7-pilot-evidence.md) | Verified package availability, tests, measurements and retained failures |

The documented pilot supplies native Azure hosting. AWS/GCP native adapters and installers are planned, without committed release dates; the wider Eagle workload is separate future work. Local filesystem development, emulator checks and a successful deployment each establish different things; the handoff identifies the consumer's remaining load, cost and business acceptance checks.

## Language and development

- [Functional programming](functional-programming.md) — design background.
- [.NET embedding](dotnet-integration-guide.md) and [editor integration](editor-integration-guide.md) — use the language in another application.
- [Shared language fixtures](../spec/test-cases/) — executable examples for the .NET and TypeScript engines.
- [Changelog](changelog.md) and [release publishing](release-publishing.md) — version policy and publication procedure.

## Product direction and delivery history

These documents explain decisions and planned work. They are **not a substitute for the released feature contracts** above.

- [Master checklist](master-checklist.md) and [implementation plan](implementation-plan.md) — current WBS and dated milestone evidence.
- [Product direction](product-direction.md), [architecture vision](architecture-vision.md) and [platform AI handoff](elwood-live-platform-ai-handoff.md) — intent and target behavior.
- [Wider Eagle capacity plan](eagle-capacity-plan.md) — later scale and large-payload requirements.
- [M6 release evidence](m6-release-evidence.md), [repository assessment](repository-assessment-2026-09-26.md) and [roadmap](roadmap.md) — historical checkpoints and evolution.

When a dated milestone note conflicts with a later release entry, use the [pilot handoff](pilot-handoff.md), current implementation limits and [master checklist](master-checklist.md).
