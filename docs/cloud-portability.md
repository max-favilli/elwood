# Cloud portability: Azure, AWS and Google Cloud

[Documentation home](README.md) · [Pipeline introduction](pipelines.md) · [Delivery checklist](master-checklist.md#planned-cloud-portability)

**Elwood Pipelines is intended to be hyperscaler agnostic.** An organization should be able to choose its cloud and later change it without rewriting its integration logic or adopting another integration platform. Open-source code, portable YAML/scripts and provider-native installation packages are central to that goal.

This is a product commitment and an engineering roadmap, not a claim that all three cloud deployments already exist. **Status: 13 December 2026.**

## Available today and planned

| Target | Current status | Meaning |
|---|---|---|
| Local filesystem runtime | Available | Development, synchronous execution and local durable processing; no cloud account required. It does not certify a native cloud deployment. |
| Microsoft Azure | Published bounded pilot, `0.8.0-rc.1` | Native hosting, storage/queue adapters, installation templates and operations guidance. The optional distributed profile adds Redis. Consumer installation/load acceptance still applies. |
| Amazon Web Services (AWS) | Planned; no native provider package released | Native runtime hosts, adapters, infrastructure, configuration, tutorials and equivalent acceptance checks remain to be built. |
| Google Cloud (GCP) | Planned; no native provider package released | Native runtime hosts, adapters, infrastructure, configuration, tutorials and equivalent acceptance checks remain to be built. |

**AWS and GCP release dates and their delivery order are not committed.** Both are roadmap targets. Azure was implemented first to support the initial Deldo and Eagle pilots; it does not define the product's long-term cloud boundary. The [master checklist](master-checklist.md) tracks remaining pilot work separately from these planned provider tracks.

Running the standalone process on another cloud does not establish support for that provider's native/serverless services, durable recovery, retention or operating limits. The goal is a supported native installation on each provider, with the same authoring and management experience.

## What should remain portable

- **Integration logic:** dependencies, transformations, routing intent, retry decisions and retention policy belong to the pipeline, not to an Azure-only execution model.
- **Language and authoring:** the same Elwood DSL, YAML concepts, portal and real/mock workflow should work across supported deployments.
- **Execution behavior:** version pinning, durable acceptance, diagnostics, recovery, uncertain-write handling and selected item recovery must retain their documented meaning.
- **Installation choice:** compute, internal messaging, state, document storage, secrets and identity use provider-specific implementations behind shared contracts.

The current core has provider-neutral contracts and a separate Azure adapter package. The shipped hosting composition and some connector configuration are still Azure-specific. A second provider must prove those abstractions through implementation and tests; interfaces alone do not prove portability.

## Hosting and business connectors are different choices

**Hosting** is where Elwood runs and stores its own execution data. **Business connectors** are the systems an integration reads and writes.

For example, moving Elwood from Azure to AWS should not require changing an HTTP order-to-CRM transformation. Credentials, ingress URLs, identities and deployment settings will change. An Azure Blob business destination can remain Azure Blob if the organization still wants to use it, subject to connectivity and access configuration.

If the organization also replaces that business destination with S3 or Google Cloud Storage, its connector and connection bindings must change. The existing Azure `blobStorage` configuration is not already a universal object-storage connector. Portable connection bindings and the missing object-storage connectors are explicit roadmap work below.

The portability target is to preserve orchestration and scripts while making environment-specific changes explicit and small. It does not promise that arbitrary provider-specific integrations can move without configuration changes, data transfer or cutover planning.

## Delivery tracks

All items below are **planned acceptance work**, not completed features. AWS and GCP can share the contract work and proceed as independent provider tracks; no implementation order or calendar estimate is implied.

### Shared portability contract

- [ ] Audit core/hosting boundaries so a non-Azure installation does not require an Azure service, identity or account.
- [ ] Define environment connection bindings and a capability model, including how existing provider-specific YAML migrates without changing existing pipeline behavior.
- [ ] Run a common provider contract suite for state ownership/fencing, catalog revisions, scheduling, documents, secrets, identity, diagnostics and retention.
- [ ] Reject unsupported capabilities at validation/deployment with clear diagnostics; document differences such as request deadlines, sizes and concurrency limits.
- [ ] Keep ordinary durable and distributed profiles explicit; preserve the distributed cache/recovery contract where that profile is offered.

### Native AWS support

- [ ] Supply native compute/ingress hosts and internal queue, state, document, secret and identity adapters. The earlier Lambda/SQS/DynamoDB/S3 design is a starting proposal, subject to measured workload constraints.
- [ ] Supply AWS object-storage business connectors and connection bindings for integrations that choose to move their business files too.
- [ ] Ship versioned infrastructure-as-code, configuration examples, bootstrap/upgrade/cleanup commands and a first-install tutorial.
- [ ] Verify ordinary and distributed profile behavior, recovery, default 30-day retention, finite storage growth, security and observability; publish any unsupported profile explicitly.
- [ ] Measure native deployment capacity and costs, publish limits, and pass the shared acceptance and migration checks before advertising AWS as supported.

### Native Google Cloud support

- [ ] Select and implement native compute/ingress, messaging, state, object storage, secrets and identity services against the same contracts; validate service choices against workflow duration and concurrency needs.
- [ ] Supply Google Cloud Storage business connectors and connection bindings for integrations that choose to move their business files too.
- [ ] Ship versioned infrastructure-as-code, configuration examples, bootstrap/upgrade/cleanup commands and a first-install tutorial.
- [ ] Verify ordinary and distributed profile behavior, recovery, default 30-day retention, finite storage growth, security and observability; publish any unsupported profile explicitly.
- [ ] Measure native deployment capacity and costs, publish limits, and pass the shared acceptance and migration checks before advertising GCP as supported.

### A demonstrated cloud move

- [ ] Deploy the same representative HTTP integration bundle on each supported provider and compare its output, diagnostics and recovery behavior.
- [ ] Demonstrate a file integration using provider-specific storage bindings while retaining its transformation script and orchestration.
- [ ] Document export/import of pipeline bundles, credential rebinding, test/validation, ingress cutover and rollback.
- [ ] Define the treatment of retained history, deduplication records, output ownership and in-flight work during migration. The initial cutover procedure should drain or explicitly reconcile active work; transparent live transfer of running executions is not currently promised.
- [ ] Supply a consumer checklist and repeatable commands so another team or AI-assisted session can perform the move using the installation kit.

## Intended consumer workflow

Once the target provider is supported:

1. Select the destination provider/profile and review its documented limits and measured cost.
2. Provision Elwood using its published templates and configuration guide.
3. Import pipeline bundles, bind connections/secrets and validate required capabilities.
4. Run mock and real-system acceptance tests, including recovery and retention checks.
5. Follow the documented cutover procedure, then retire the previous installation when its retained-data obligations are resolved.

That is the experience the roadmap must deliver: a documented deployment and configuration task that preserves integration logic. For what can be installed now, use the [published Azure pilot handoff](pilot-handoff.md).
