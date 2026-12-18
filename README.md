# Elwood

**Transform data. Build and operate integrations.**

Elwood is an open-source data transformation language and integration runtime. Use the **DSL** inside an application, or use **Elwood Pipelines** to connect systems with YAML, transformation scripts and a code-based management portal. Organizations run the platform in their own infrastructure.

**Choose your cloud, keep your integration logic.** Hyperscaler independence and freedom from integration-platform lock-in are core product goals. Azure is the first native cloud deployment available today; **native AWS and Google Cloud support are planned**. The goal is to move integrations by changing deployment configuration and connection bindings while keeping their orchestration and Elwood scripts. See the [cloud portability roadmap](docs/cloud-portability.md) for current support, planned work and migration boundaries.

| Part | What it does | Start here |
|---|---|---|
| **Elwood DSL** | Navigate, filter, reshape and combine data in .NET or TypeScript/JavaScript | [Syntax reference](docs/syntax-reference.md) · [Playground](https://max-favilli.github.io/elwood/) |
| **Elwood Pipelines** | Accept triggers, call systems, transform and deliver data, retain history and recover failed work | [Introduction](docs/pipelines.md) · [First integration](docs/first-integration.md) |
| **Elwood Portal** | Edit YAML/scripts, test with real or mock connectors, deploy revisions and inspect executions | [Run locally](docs/getting-started.md) · [Portal repository](https://github.com/max-favilli/elwood-portal) |

**[Documentation home →](docs/README.md)**

## Elwood Pipelines

A pipeline describes an integration in a `.elwood.yaml` file. Sources accept or fetch data, maps build a shared **intermediate data model (IDM)**, and outputs transform that model for delivery. Inline Elwood expressions and `.elwood` scripts define the data mappings.

For example:

```text
Shop posts order → CRM creates record → combine order + CRM ID → warehouse receives new JSON
```

The runtime provides:

- HTTP, SQL Server stored-procedure and Azure Blob connectors, with external RabbitMQ and Event Grid ingress.
- Synchronous responses or durable asynchronous acceptance and recovery.
- Per-step retry policies, diagnostics, connector history, resume and acknowledged replay.
- Separate drafts and deployed revisions; running executions keep their original definition.
- Explicit real/mock testing and an optional Azure/Redis profile for concurrent work items and selected item recovery.
- Configurable retention, defaulting to 30 days for execution history and delivered Blob outputs.

The documented **[0.8.0-rc.1 pilot release](https://github.com/max-favilli/elwood/releases/tag/v0.8.0-rc.1)** supplies runtime archives, NuGet packages, native Azure templates and a consumer installation kit. That immutable pilot bundles Core 0.7.26; DSL package releases advance independently. AWS and Google Cloud adapters/installers are planned, with no release dates committed yet; the wider Eagle workload also remains future work. Use the [release handoff](docs/pilot-handoff.md) for supported profiles, measured limits and installation acceptance.

### Build your first integration

Clone `elwood` and `elwood-portal` into sibling folders. With Node.js 22+ and the .NET SDK selected by [global.json](global.json), run **from `elwood-portal`**:

```sh
npm ci
npm run dev:all
```

The portal runs at http://localhost:3000 and the Runtime API at http://localhost:5000. Sign in with the local token file whose path the API prints. The [local setup guide](docs/getting-started.md) covers this step and troubleshooting.

Then follow **[Build your first integration](docs/first-integration.md)**. You will create an order pipeline, write its DSL script, validate it, test with mocks and real local CRM/warehouse endpoints, explicitly deploy it, and inspect a live execution. The tutorial includes its own demo services; no cloud account or third-party test account is needed.

### Learn, build and operate

| Need | Documentation |
|---|---|
| Understand the model | [Pipeline introduction](docs/pipelines.md) |
| Write an integration | [First tutorial](docs/first-integration.md) · [YAML reference](docs/pipeline-yaml-reference.md) · [Connector contracts](docs/connectors.md) |
| Test and deploy | [Real/mock tests](docs/local-testing.md) · [Drafts and deployment](docs/management-and-deployment.md) |
| Recover and clean up | [Durable processing](docs/durable-processing.md) · [Retention](docs/storage-retention.md) · [Duplicate detection](docs/content-deduplication.md) |
| Install on Azure | [Installer](infra/azure-small/README.md) · [Operations](docs/azure-operations.md) · [Pilot handoff](docs/pilot-handoff.md) |
| Choose or change cloud | [Portability goals, AWS and Google Cloud roadmap](docs/cloud-portability.md) |
| Track future work | [Master checklist](docs/master-checklist.md) · [Implementation plan](docs/implementation-plan.md) |

## Use the DSL independently

DSL **0.7.28** aligns `Elwood.Core`, `Elwood.Json` and `@elwood-lang/core`, adding a [host-supplied clock for reproducible replay](docs/replay-clock.md). It includes 0.7.27's keyword property names such as `$.from.address`. Upgrade both engines together when sharing scripts between .NET and TypeScript. Existing CLI/runtime bundles retain their packaged engine version; this patch releases the libraries only. See the [changelog](docs/changelog.md).

Elwood combines JSONPath navigation, pipe operators, lambdas and built-in methods:

```elwood
$.orders[*]
| where order => order.status == "confirmed" && order.total > 100
| select order => { id: order.id, customer: order.customerName.toUpper() }
```

It supports filtering, mapping, grouping, joins, aggregation, key-based lookups, memoized functions, string/date operations and more. See the [syntax reference](docs/syntax-reference.md), [functional programming guide](docs/functional-programming.md) and [shared examples](spec/test-cases/). The .NET and TypeScript engines share conformance fixtures; runtime-specific limitations are recorded in [known issues](docs/known-issues.md).

### TypeScript / JavaScript

```sh
npm install @elwood-lang/core
```

```typescript
import { evaluate } from '@elwood-lang/core';

const result = evaluate(
  '$.users[*] | where user => user.active | select user => user.name',
  { users: [{ name: 'Alice', active: true }, { name: 'Bob', active: false }] }
);
console.log(result.value); // ["Alice"]
```

### .NET

```sh
dotnet add package Elwood.Core
dotnet add package Elwood.Json
```

```csharp
using Elwood.Core;
using Elwood.Json;

var engine = new ElwoodEngine(JsonNodeValueFactory.Instance);
var input = JsonNodeValueFactory.Instance.Parse("{\"value\":41}");
var result = engine.Evaluate("$.value + 1", input);
// result.Value is 42; inspect Success and Diagnostics before using a result.
```

Read the [.NET integration guide](docs/dotnet-integration-guide.md) for embedding, diagnostics and extensions.

### CLI and evaluation API

For the documented pilot's managed CLI:

```sh
dotnet tool install --global Elwood.Cli --version 0.8.0-rc.1
elwood eval '1 + 2'
elwood run transform.elwood --input data.json
```

The [release downloads](https://github.com/max-favilli/elwood/releases/tag/v0.8.0-rc.1) also include native Windows, macOS x64 and Linux x64 CLI binaries. Native binaries support DSL evaluation/scripts/REPL. Offline YAML `pipeline` commands require the managed .NET tool and transform supplied input files; use the Runtime API or portal for connector execution, durable history and real/mock tests. See [the CLI boundary](docs/local-testing.md#offline-cli-boundary).

`Elwood.Api` is the separate DSL evaluation HTTP service. `Elwood.Runtime.Api` runs pipelines and provides management endpoints; the [local setup guide](docs/getting-started.md) starts the latter.

## Repository structure

```text
elwood/
├── dotnet/src/
│   ├── Elwood.Core/                  # DSL parser and evaluator
│   ├── Elwood.Json/                  # System.Text.Json adapter
│   ├── Elwood.Cli/                   # Managed/native CLI
│   ├── Elwood.Pipeline/              # YAML, execution and recovery
│   ├── Elwood.Pipeline.*/            # Azure, SQL, RabbitMQ and Redis adapters
│   ├── Elwood.Runtime.Api/           # Standalone pipeline host
│   ├── Elwood.Runtime.Hosting/       # Shared management/hosting behavior
│   └── Elwood.Runtime.Azure.*/       # Native Functions and ingress hosts
├── ts/                              # TypeScript DSL
├── spec/                            # Shared language/pipeline fixtures
├── docs/                            # Guides, references and runnable examples
├── infra/                           # Installation templates
└── scripts/                         # Packaging, bootstrap and verification
```

The portal is maintained in the sibling [elwood-portal repository](https://github.com/max-favilli/elwood-portal).

## Build from source

From the backend repository root:

```sh
dotnet build dotnet/Elwood.slnx
dotnet test dotnet/tests/Elwood.Core.Tests/
```

For the TypeScript DSL:

```sh
cd ts
npm ci
npm test
```

See the [documentation index](docs/README.md) for hosting, connector and integration verification. Development history and future plans live in the [changelog](docs/changelog.md) and [master checklist](docs/master-checklist.md).

## License

[MIT](LICENSE)
