# Command reference: discover before choosing a backend workflow

These are workflow examples, not a complete flag catalog. Use
`agent manifest PATH` and `PATH --help` for the running CLI. Backend admission is
separate from Click parsing: a flag in shared help can be refused by PostgreSQL.
The client discovers API capabilities before selecting ask behavior.

## Connection and setup

Use the executable resolution in SKILL.md. Existing `.mobioos/agent.env` supplies
private defaults; process values take precedence. Do not print its token or
assume that the legacy development token form works on an authenticated API.

```bash
mobioos-mixer configure show --json
mobioos-mixer configure check --json
mobioos-mixer doctor --json
mobioos-mixer doctor --freshness --json
```

`configure show/check` inspect configuration offline. Doctor checks the actual
authenticated navigation contract; `--freshness` adds local byte observations.
Neither a listening port nor `/healthz` proves that the selected tenant is ready.
Use `configure set` with explicit operator values and `--token-file` or
`--token-stdin` to connect; `repair` previews syntax repairs unless `--apply` is
supplied. Preserve private backups. Use `configure providers test --help` for
provider probes; a healthy probe checks usable text or finite, nonzero vectors
of the expected dimension, not just a successful HTTP response.

When local setup is part of the task:

```bash
mobioos-mixer configure embeddings --check
mobioos-mixer start .
```

`start` uses PostgreSQL + Qdrant, installs skills, saves a private checkout,
indexes it and starts background sync. New setups default to the Ollama
`embeddinggemma-2:270m` encoder at 768 dimensions. `configure embeddings --pull`
can download the model; use it when encoder setup is needed. Existing explicit
embedding/watch choices should be preserved. Ollama receives source chunks
locally by default, or at the configured endpoint; the Mixer API receives
metadata and vectors. Hash encoders prove protocol plumbing, not semantic quality.

`daemon start/down`, `atlas start`, `down` and `recover` operate the configured
runtime. Shutdown retains settings, indexes and volumes. Recovery uses saved
publication inputs; do not discard a pending attempt to get a new token.

## Skill maintenance

```bash
mobioos-mixer agent skill update --hosts all
mobioos-mixer agent skill install --dest PATH
```

An installed package uses its bundled skill; update Mixer first for a newer
bundled version. In this source repository, edit `skills/mobioos`, then install
with `--src skills/mobioos --hosts all --project-root .`. Host copies are generated,
not independent sources. Changed predecessors are preserved in sibling backups.
The question bank is generated from `eval/gold/agent_questions.jsonl`; its header
comes from `mixer_core.eval.question_bank`. Do not hand-edit the generated table.

## PostgreSQL: current checkout and evidence

```bash
mobioos-mixer sync . --check --json --summary
mobioos-mixer sync . --json
mobioos-mixer ask "where is path.py::Symbol defined?" --mode local --no-dense --format json
mobioos-mixer ask "who calls path.py::Symbol?" --mode local --no-dense --format uris
mobioos-mixer code find 'path.py::Symbol' --checkout-id current --verify-local . --format json
```

`ask` defaults to automatic sync; `--sync never` still observes the source clock
but does not publish it. Check freshness and abstention, not just exit status.
Caller/callee/importer questions use a single structural hop and bypass query
embedding. Other queries may call the configured local encoder unless
`--no-dense` is set. Sync may still encode source under the saved publication
policy. PostgreSQL ask supports global/hybrid evidence, explicit model routing
and cited reduction, literal composition, explicit tombstone reads and repository
identity selectors. See [advanced-ask.md](advanced-ask.md). Source spans still
require a matching explicit `--grant-id`. Checkout intent needs its certified
published base and compatible extraction producers. Unique full content hashes
can admit moves or shifted coordinates. Changed bodies and duplicate matches
refuse projection. Original Fusion declarations retain their published pins.

`mobioos-mixer ask '...'` uses an enabled checkout's configuration when available.
After edits, run `mobioos-mixer sync` before the next locate. It leaves the
configured LLM choice unset for PostgreSQL.

Search/find/file/callers/callees do not sync or claim local freshness. Pair their
revision selector with `--verify-local ROOT` before opening lines. Resolve requires
exactly one `--checkout-id` or `--commit-sha` selector. Read [search.md](search.md)
for raw requests, semantic vectors, filters, bounds and verification failures.
Read [sync-loop.md](sync-loop.md) for source/producer clocks and durable publication.

## Fusion, findings, managed contexts and Git history

See [fusion-and-intent.md](fusion-and-intent.md) for the complete Fusion
feature, SonarQube/Aikido finding, Azure DevOps/GitHub work-item, deploy,
managed-context (`contexts list`, `context select`, `--domain-context`,
`--branch`), and Git history (`git history`, `git graph`, `git diff`,
`git merge-base`) playbook.

On PostgreSQL and the legacy API, `ask --intent-search auto` runs closed intent
planning over code plus context-scoped Fusion features and connector findings
(including managed user `/ask`), while `search --layers code,intent` discovers
feature/finding metadata and declared mappings. Similar descriptions do not
certify an implementation relationship.
PostgreSQL intent similarity checks current SQL artifact metadata, live mappings
and vector receipts at the selected published revision or a checkout's certified
published base. Checkout results additionally require unchanged bytes and
coordinates and identify the projection separately from its declaration. Metadata
changes invalidate old vectors; refresh the manifest rather than changing models.
SQL code and intent vectors use separate collections. Certified navigation
additionally supplies governed projection witnesses for published Fusion/code links.
For exact feature declarations and certified semantic/code links, discover
`agent manifest feature` and `agent manifest navigation`, then their focused
`scopes`, `status`, `navigate` or `query` contracts. Preserve the authorized source
scope and exact semantic/code revision pair; do not fabricate request fields or
resolve a pending mapping by matching a function name. `navigation backfill` and
`index lifecycle` ingestion mutate indexed evidence and are not query recovery.

PostgreSQL accepts Fusion snapshots and intent CRUD through the authenticated API.
`index lifecycle ingest-fusion`, `ingest-delivery`, `show` and `reset-delivery`
can select `--api URL` with the tenant token. Use `--project` for delivery and
show when needed; a tenant with several active projects requires an explicit
project on writes and PostgreSQL reads. Omitted PostgreSQL reads infer the sole
active project; stored default restrictions still apply. Mutation commands print
their operation key. Direct `--db`
selects the legacy transport and does not authorize a portable fallback.
`index lifecycle ingest-github`, `ingest-github-issues`, `ingest-git-tickets` and
`ingest-pointers`, `ingest-manifest` and `ingest-deploy` also support the PostgreSQL API. Select `--api` or use saved
connection settings; an explicit `--db` selects the legacy implementation.
API cursors are bound to authority and resolved project. Writes compare the
previous cursor inside the same SQL transaction as facts and navigation capture.
Inspect HTTP 409's error code: it can mean a changed or regressing cursor,
different bytes under the same key, or an operation still running/indeterminate.
For a rejected stale cursor, read current state before preparing a new operation.
For an unknown outcome, reconcile the retained original operation first.
Never fall back to a native database after an API error.
The CLI prints a key and retains its exact prepared metadata under the current
directory's `.mobioos/connector-operations`. Use `--idempotency-key KEY` from
that directory to replay that body, even after the input file changes. A corrupt
journal fails before submission. Preserve it when the acknowledgement is unknown.
Successful connector facts include SQL completion evidence, so receipt recovery
after a committed write does not rerun ingestion. Owner loss without a stored
HTTP response or SQL completion proof remains indeterminate; stored failed HTTP
responses can replay their failure. Live GitHub Issues uses a separate
`GITHUB_TOKEN`, follows all `next` links within the configured API origin and
fails before writing on page errors, cycles or its 500-page budget. `--github-api`
or `GITHUB_API_URL` selects an enterprise/provider origin.
Manifest and deploy inputs are read once: the cursor acknowledges the bytes
actually parsed. A malformed link or deploy event rejects the batch before a
write; do not expect partial success. New pending records include their resolved
project in identity and payload. Automatic resolution on manifest/deploy ingestion
examines at most 200 open records and returns `pending_resolve`, including
`truncated` and `next_after`. It requires actual, live artifact endpoints or exact
published code endpoints admitted by project repository/path policy. A hint or
HEAD is not proof; bare names without a repository/revision remain pending.
Rank policy can leave an existing endpoint pending. Unstamped historical records
remain untouched and are counted as `unowned`; they need ownership reconciliation.
`index lifecycle resolve-pending --api URL --tenant TENANT --project PROJECT
--limit 200` performs a bounded pass. For `truncated=true`, use `--after NEXT_AFTER`
with a new operation key to inspect later records. Restart with no `--after` for
a new sweep after endpoints become available. This operation stores its exact ACK
with links and navigation capture in SQL. Repeating the same key/body recovers
that result; it is not a new sweep. An explicit project, continuation or key
requires API mode. Other unlisted native-only commands remain retirement gaps. Connector command support does not qualify
existing-tenant migration or driver-free installation.

PostgreSQL `/graph-publications` and `/graph-publication-stages` accept named
project artifacts. Both enforce live repository/file policy; a rejected project
is HTTP 422. Paged structural transfer can accept a repository-admitted header
before its files arrive. Publication still checks every submitted file, and seal
rechecks the persisted path census. Keep the exact artifact/token on policy
rejection; restoration of policy can permit its replay. `sync --project NAME`,
`sync --check --project NAME`, `ask --project NAME --sync auto`, and named watch
forward that selection. Unselected diagnostic comparison remains a complete
repository/checkout clock. Explicit project comparison checks repository/status;
a write preflight checks every captured path before encoding. Fresh subset reads
reuse the complete view; a stale complete replacement must admit all files.
Non-default journal directories include the project in their identity. Do not
copy or rename a pending journal to switch projects.

## Optional local legacy client workflows

The Mixer server no longer supports SurrealDB or SQLite. These examples apply
only to explicitly installed local legacy clients or retained implementation
history. They cannot start or select a legacy Mixer server.

Use this section only for an existing legacy API/direct-store workflow. Legacy
activation and storage have their own compatibility gates; shared CLI help does
not make them part of the PostgreSQL path.

`index extract` emits a local metadata-only GraphArtifact by default; `index push`
publishes that exact artifact. `project start --reprime` rebuilds a base and can
start supporting services. Use it for a diagnosed missing/outdated legacy base,
not to repair a fresh coverage miss. See [sync-loop.md](sync-loop.md) for overlay
replacement, base repair, upload receipts and source-grant boundaries.

- `ask --mode local` selects an evidence plane, not keyword ranking.
  `--route-backend rules --no-dense` avoids query classification/embedding work.
  `ask --mode hybrid` combines legacy evidence planes; it is not vector ranking.
  Legacy test setups can use `project start --embed local -m hash` for deterministic
  protocol vectors; that fixture encoder does not establish semantic quality.
- `--depth locate`, `neighbors`, `blast` request 0, 1, 2 hops; policy can narrow
  them. `--answer`/`--reduce` request prose. `--llm auto` inherits configuration;
  a named vendor on the API path uses server credentials. Inspect reduction status.
- If prose abstains, re-ask `--mode local --format uris` without reduction and
  inspect the anchors/reason. A missing caller edge is still a missing caller edge.
- `code explore` performs bounded iterative asks; use focused help for budgets.
  `code structure` exposes extract-time `code_file.loc`, derived `span_loc`, fan-in/
  fan-out and name collisions. `substrate_miss`/exit 4 requires inspecting the
  connection and indexed scope, not immediately restarting a healthy server.
- Local bodies: open cited files with the host Read tool. Use `index grant` only
  when authorized server-side span materialization is necessary. Never request
  a grant merely because a metadata-only pack has empty text.

## Output and completion

Ask defaults to JSON; use `--format uris` for compact anchors and `--format debug`
once for full diagnostics. `--limit`/`--offset` page the retrieved pack, not the
corpus. Follow all emitted `next` flags at the same query and revision; they are
not a graph-edge cursor. Search and file outlines have their own truncation
contract, so do not invent continuation flags.

Ask can exit 0 with an abstaining pack. A nonzero sync can mean stale, unavailable,
missing base, or publication failure. Inspect the JSON report and focused help
for the applicable exit code. Typed errors and free-text Click errors differ;
do not interpret an empty stdout or a parse failure as successful no-match.
