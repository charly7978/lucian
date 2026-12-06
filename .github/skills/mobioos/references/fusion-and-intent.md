# Fusion features, findings, work items, managed contexts and Git history

Local code tools (`code grep`, `code impact`, and `mobioos-mixer-agent-mcp`)
read only the local checkout. They have no access to Fusion features, SonarQube
or Aikido findings, Azure DevOps or GitHub work items, deploys, or cross-repo
managed contexts. Use `ask`, `search --layers`, `feature`, `navigation`,
`index lifecycle`, `contexts`, `git`, or the server API MCP (`agent mcp`) for
all business, quality, security, delivery and history questions.

## Choose the right surface

- **Natural-language business, quality or delivery question** (`ask`): use
  `mobioos-mixer ask --intent-search auto --sync never --format json -- QUERY`
  for structured `EvidencePack` output, or add `--answer` for a cited synthesis.
  On managed user sessions, `/ask` runs code retrieval plus context-scoped
  Fusion features and connector findings (SonarQube, Aikido, Azure DevOps,
  GitHub) inside the authorized project/domain context.
- **Combined code + intent keyword/vector search** (`search --layers`): use
  `mobioos-mixer search --mode keyword --layers code,intent --limit 10 --format json -- QUERY`
  (or `--layers intent` for business/finding artifacts only).
- **Certified feature-to-code declarations** (`feature` / `navigation` /
  `code features`): use when you need exact declared/certified links with
  projection witnesses rather than similarity search. Discover schemas first
  with `mobioos-mixer agent manifest feature` and
  `mobioos-mixer agent manifest navigation`.
- **Direct lifecycle artifact inspection** (`index lifecycle`): list or inspect
  features, findings, work items, deploys, specs and direct links.
- **Git commit DAG and file history** (`git`): inspect branches, commits,
  diffs, trees and merge bases without uploading source blobs.

## Closed intent operations in `ask`

When `ask` runs with `--intent-search auto` (or `keyword`/`semantic`/`hybrid`),
the server's closed intent planner maps business/quality questions onto five
exact operations without ever generating SQL or inventing records:

1. **`files`** — list declared files mapped to a named Fusion feature
   ("which files implement feature Checkout?").
2. **`coverage`** — declared feature-to-code mapping coverage across visible
   features or one named feature.
3. **`findings`** — list or prioritize quality/security findings (with optional
   `order=severity` and feature associations).
4. **`feature_counts`** — rank or count findings per feature (`order=count`).
5. **`work_items`** — list delivery work items linked to features or projects.

### Supported closed predicates and sources

- **Sources**: `sonarqube`, `aikido`, `azure_devops` (or omitted for generic
  findings). Never assume an unrequested source filter or relabel one provider
  as another.
- **Finding predicates**:
  - `finding_type`: native canonical labels (bugs, code smells, vulnerabilities,
    security hotspots). Generic themes like "security" or "technical debt" are
    not native types.
  - `severity`: native severity label (e.g. `CRITICAL`, `BLOCKER`, `HIGH`).
  - `rule`: exact literal rule identifier (e.g. `python:S1234`), case-preserved.
  - `impact_quality` + `impact_severity`: must appear together as one pair
    (`SECURITY`, `RELIABILITY`, or `MAINTAINABILITY` paired with `LOW`,
    `MEDIUM`, or `HIGH`).
- **Work-item predicates**: `feature`, `identifier`, `source`, plus native
  exact-literal predicates `work_item_type`, `work_item_state`,
  `work_item_priority` (nonnegative integer) and `source_capture_id` when an
  explicit `source` is stated.
- **Honest interpretation**: inspect planner `conditions` (`bound`,
  `unsupported`, `unresolved`), `warnings`, `abstain`, and `edge_provenance`
  (`declared` vs `extracted` vs `inferred`). An `unsupported` or `unresolved`
  clause prevents silent predicate dropping; report the gap rather than
  guessing. Static mappings never certify runtime performance, release
  readiness, or behavioral completeness.

### Ready-to-run `ask` examples

```bash
# Fusion feature → mapped files and code anchors
mobioos-mixer ask --intent-search auto --sync never --format json -- \
  "which files implement feature Checkout?"

# Feature-to-code mapping coverage
mobioos-mixer ask --intent-search auto --sync never --format json -- \
  "what is our declared feature mapping coverage?"

# SonarQube findings by severity and rule
mobioos-mixer ask --intent-search auto --sync never --format json -- \
  "list CRITICAL SonarQube vulnerabilities ordered by severity"

# Aikido findings ranked per feature, with synthesized cited answer
mobioos-mixer ask --intent-search auto --sync never --answer -- \
  "which features have the most Aikido findings?"

# Azure DevOps work items for a feature
mobioos-mixer ask --intent-search auto --sync never --format json -- \
  "list Azure DevOps work items for feature Checkout"

# Graphless metadata-only intent discovery (non-managed APIs; needs explicit pin)
mobioos-mixer ask --intent-discovery keyword --repo REPO --commit-sha SHA \
  --project PROJECT --sync never --format json -- "settlement"
```

## Managed contexts, cross-repo and branch scoping

In managed Fusion deployments (Keycloak/OIDC login):

```bash
mobioos-mixer contexts list --json            # authorized orgs, projects, domain contexts
mobioos-mixer context show --json             # active saved selection
mobioos-mixer context select --help           # switch context explicitly
```

Scope `ask` explicitly across authorized contexts or branches without widening
silently:

```bash
mobioos-mixer ask --intent-search auto --domain-context CONTEXT_UUID --branch main \
  --sync never --format json -- "list SonarQube bugs in Billing"

mobioos-mixer ask --intent-search auto --domain-context '*' --sync never \
  --answer -- "which features touch authentication across authorized contexts?"
```

Managed `/ask` admits code plus context-scoped Fusion features and connector
findings (`intent_search`, `intent_planning`, `intent_query`). It denies
server-side source grants (`--grant-id`, `--content on`), direct navigation
payloads, and graphless `--intent-discovery`. Use `--ask-scope FILE` for a
closed JSON multi-project/repo/context scope (mutually exclusive with
`--domain-context` and `--branch`).

## Certified feature and navigation contracts

Intent similarity (`search --layers code,intent`) ranks related descriptions;
it does not certify ownership. For governed Fusion declarations and certified
semantic/code projection witnesses, use the closed `feature` and `navigation`
commands:

```bash
mobioos-mixer agent manifest feature
mobioos-mixer agent manifest navigation
mobioos-mixer feature scopes --request-file scopes.json --format json
mobioos-mixer feature navigate --request-file feature.json --format json
mobioos-mixer navigation status --request-file status.json --format json
mobioos-mixer navigation query --request-file navigation.json --format json
mobioos-mixer code features --request-file navigation.json --format evidence --verify-local .
```

## Direct lifecycle artifacts and connectors

Inspect stored lifecycle artifacts and links read-only:

```bash
mobioos-mixer index lifecycle list --kind feature --limit 50
mobioos-mixer index lifecycle list --kind finding --limit 50
mobioos-mixer index lifecycle list --kind work_item --limit 50
mobioos-mixer index lifecycle show work_item:PAY-100 --hops 1
mobioos-mixer index lifecycle links "cg://TENANT/work_item/jira/PAY-100"
mobioos-mixer index lifecycle resolve-deploy --help
```

Ingestion commands (`index lifecycle ingest-fusion`, `ingest-delivery`,
`ingest-github`, `ingest-github-issues`, `ingest-git-tickets`,
`ingest-manifest`, `ingest-deploy`, `ingest-pointers`, `resolve-pending`,
`reset-delivery`) mutate indexed state; run them only when the user explicitly
asks to ingest or repair delivery data. See [commands.md](commands.md).

## Git commit DAG and file history

Published Git history is metadata-only (no source blobs uploaded) and works
against the API or a local SQLite history catalog (`--local`):

```bash
mobioos-mixer git overview --repo REPO
mobioos-mixer git refs --repo REPO
mobioos-mixer git history --repo REPO --ref HEAD --path src/auth.py --limit 20
mobioos-mixer git graph --repo REPO --format mermaid --limit 30
mobioos-mixer git commit SHA --repo REPO
mobioos-mixer git diff BASE HEAD --repo REPO
mobioos-mixer git merge-base REF_A REF_B --repo REPO
mobioos-mixer git tree --ref HEAD --repo REPO
```

## Server API MCP vs local evidence MCP

- **Server API MCP** (`mobioos-mixer agent mcp --api URL --tenant NAME`):
  exposes `search`, `ask`, `navigate`, `navigation_status`,
  `navigation_scopes`, `expand`, `explore`, `digest`, `languages`,
  `lifecycle.show`, `planes.list`, and `ingest_status` over stdio. It stays
  metadata-only, never syncs, and never calls an answer model.
- **Local evidence MCP** (`mobioos-mixer-agent-mcp` / `mobioos-mixer-grep-mcp`):
  exposes `code_investigate`, `code_impact`, `grep`, `code_context`, and
  `code_read` over the local Git worktree only. Pair it with the CLI or API MCP
  whenever the question involves Fusion features, SonarQube/Aikido findings,
  work items, deploys, or cross-repo context.
