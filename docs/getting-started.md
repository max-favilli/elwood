# Run Elwood locally

[Documentation home](README.md) · [What is Elwood Pipelines?](pipelines.md) · [First integration tutorial](first-integration.md)

This guide starts the **Runtime API and portal** for local pipeline development. The runtime stores local drafts and execution history on disk. No Azure account, Redis or Docker is required for the first HTTP integration.

For a deployed installation, use the [published pilot handoff](pilot-handoff.md) and [Azure installer](../infra/azure-small/README.md).

## 1. Install prerequisites

- Git.
- Node.js **22+** and npm.
- The .NET SDK selected by the backend's [global.json](../global.json), currently a .NET 10 SDK with roll-forward to later .NET 10 minor versions.
- Available local ports **3000** (portal) and **5000** (Runtime API). The first tutorial also uses **4010** for its demo systems.

## 2. Clone both repositories side by side

From your chosen workspace folder:

```sh
git clone https://github.com/max-favilli/elwood.git
git clone https://github.com/max-favilli/elwood-portal.git
```

If the repositories already exist, use those checkouts. The portal launcher expects these sibling names:

```text
workspace/
├── elwood/
└── elwood-portal/
```

The walkthrough uses the examples in this repository and the `0.8.0-rc.1` runtime contract. The release handoff pins artifacts for cloud deployment separately.

## 3. Start both applications

From **`workspace/elwood-portal`**:

```sh
npm ci
npm run dev:all
```

Leave this terminal running. The first startup builds the backend and compiles the portal. Open **http://localhost:3000** once both are ready. The Runtime API listens at **http://localhost:5000**; `/api/health` is its basic health endpoint.

The PowerShell `start-dev.ps1` and shell `start-dev.sh` wrappers invoke the same launcher. `npm run dev` alone starts only the portal. Ctrl+C in the launcher terminal stops both applications.

## 4. Sign in to management

The development launcher explicitly enables **loopback-only management access**. The runtime prints the path of a generated token file, normally:

```text
elwood/dotnet/src/Elwood.Runtime.Api/.elwood/state/management-token
```

Open the printed file locally and paste its contents into the portal's management sign-in field. Keep it private; do not commit it or put it in pipeline YAML. The portal retains the token in this browser tab's session storage. The standalone DSL playground is available without management sign-in.

If you start the API independently, it denies management access until identities or explicit local development access are configured. See [management access](management-and-deployment.md#local-startup).

## 5. Build the first integration

Continue with **[Build your first integration](first-integration.md)**. It supplies the YAML, transformation script, input, mock fixtures, a local CRM/warehouse server and a client for the deployed endpoint.

The workflow is **Save draft → Validate → Test draft → Deploy**. A saved draft does not expose a live trigger. Test draft requires an explicit **Mocks** or **Real systems** selection.

## Local troubleshooting

| Symptom | Check |
|---|---|
| Launcher cannot find the API | Both repositories must be siblings named `elwood` and `elwood-portal`. |
| Port already in use | Use the existing development session or stop the process you started on that port. Do not start a second copy over it. |
| Portal opens but cannot reach the API | Confirm the Runtime API is running on port 5000. Check `.env.local` for an old `NEXT_PUBLIC_API_URL` pointing elsewhere. Restart the portal after changing it. |
| Management requests return 401 | Use the token file printed by this API instance and a loopback URL. Do not reuse a token from another installation. |
| Trigger returns 404 | Save and explicitly deploy the pipeline; use `/api/v1/trigger/` followed by its YAML endpoint. |
| Validate succeeds but a real test fails | Validation does not prove a destination is reachable. Inspect Steps and data, then check the URL, service and secret grants. |

## Connecting actual systems

The tutorial needs no connector secrets. For real credentials, use host-owned secret providers and pipeline-specific **Test** and **Run** grants as described in [management and deployment](management-and-deployment.md#secret-and-filesystem-boundaries). Putting a secret in a provider does not grant every pipeline access to it.

Use the [connector guide](connectors.md) for supported authentication and fields. Use [local testing](local-testing.md) for fixtures and API access. Shared/cloud deployments require their own identities, HTTPS, retention bootstrap and installation checks; `dev:all` is the local development launcher.
