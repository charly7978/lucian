# Freshness and publication: select the backend first

## PostgreSQL: source bytes, producer and durable publication

`sync --check --json --summary` is read-only: it observes source bytes before
and after HTTP and compares the existing checkout identity, base, complete
manifest and extractor revision. Inspect the status/error code. The summary
keeps exact counts without dumping file paths. It neither registers a checkout
nor writes local caches; missing identity and producer mismatch need their own
recovery, not a fabricated fresh verdict.

Normal sync captures the complete current checkout when refresh is needed,
not a legacy dirty-file overlay. It retains its metadata artifact, vectors,
encoder journal and publication checkpoint under `.mobioos/portable-sync/`.
Staged upload verifies page coverage and vector identities before committing
the active catalog generation, then rechecks the local source clock. Source or
producer changes, an unconfirmed receipt, and a pending generation are distinct
from a healthy completed publication. Preserve the original saved inputs/token
for recovery; a timeout does not prove the server abandoned its worker.

Use one writer for a checkout. Bound polling by the reported operation and its
recovery guidance; do not delete state, generate another operation key, restart
an active writer, or rebuild a healthy graph merely because a query missed.
`sync --force` is not permission to replace an unconfirmed attempt's inputs.
`--max-files` bounds the complete capture; exceeding it refuses publication.

`ask --sync auto` runs this refresh before checkout retrieval; `--sync never`
still observes current bytes and sends the producer/base clock but does not
publish. Inspect `freshness.stale`, `producer_status`, generation and abstention.
Structural caller/importer queries bypass query embedding. Other ask queries
may use the configured encoder unless `--no-dense`; source encoding during sync
follows existing publication settings. Do not silently disable indexing models.

## Legacy SurrealDB: base snapshot plus overlay

The remaining protocol/schema/producer rollout notes describe the legacy
SurrealDB workflow. They are not PostgreSQL staging instructions. Use them only
for an existing compatible legacy service and consult live capabilities/help.

The server graph is **commit-centric**: `index extract` + `index push` capture HEAD.
You work in the **working tree**: edits exist the moment you save. The sync
loop is how the edit clock catches up with the commit clock — without
committing, and without re-uploading the repo.

## Mental model

A file is identified by `(path, content_hash)`. A sync manifest is the set of
pairs your working tree currently has. The server holds the set it currently
answers from (the **active view** = latest base snapshot ∪ active overlay,
minus tombstones). Ask **defaults to this checkout** (`checkout_id` =
`.mobioos/instance_id`): overlay ∪ this HEAD. Legacy CLI/MCP checkout operations normally send that UUID; explicit
published revision selectors omit the overlay. `--commit-sha SHA` is **published team truth**
(no overlay). An unpushed HEAD is a private base until remote-tracking contains
the SHA — it is not served to other clones. After an overlay-salt change
(`working_{base}_{cid8}_{merkle}`), run `project start --reprime` so symbol ids join.

HTTP `/ask` with no `checkout_id` and no `commit_sha` resolves only a
published team revision. If none exists, the result is empty/fail-closed; it
never combines unrelated private overlays. Explicit `commit_sha` pins published
truth. Product CLI/MCP normally send `.mobioos/instance_id`. An explicit
`checkout_id=""` denotes the legacy overlay slot.

One set difference answers "is the server behind?":

- path in client, different/absent server-side → `want`
- path server-side, absent client-side → `tombstone`
- neither → `fresh`

Content hashes alone cannot certify a completed publication. An interrupted
API overlay sets `recovery_required=true` in the manifest plan and remains stale
even when hashes match. Normal sync then reconciles the full submitted overlay;
`sync --force` also bypasses a local fresh verdict. Search, ask and expand refuse
incomplete or changing publications with `graph_view_unavailable` (503/tool
error). Bound retries; recover by syncing after the writer stops. Use one API
writer process; old direct-database overlay writers do not participate.

## Legacy overlay protocol (2 calls)

| Step | Call                        | Cost                    |
|------|-----------------------------|-------------------------|
| 1    | `POST …/sync/manifest`      | O(repo) local hash walk |
| 2    | `POST …/sync/overlay`       | full-context resolution + changed facts — when stale/forced |

Step 2 ships a `kind=overlay` GraphArtifact: the **full current dirty set**
(modified + untracked files), base repairs, sources with changed resolved
calls/imports/heritage, plus `deleted_paths` tombstones. A new overlay
replaces the previous one, so partial payloads would lose files — always send
the whole dirty set (the CLI does this for you). Bodies never travel
(IP-Proof): only symbols, edges, hashes.

## CLI

For a lost artifact-upload response, retain the artifact and retry `index push`
with the same connection/tenant/principal. The client preserves the operation key.
A completed receipt with `outcome_source=graph_journal` has a saved native ACK;
replay repairs the HTTP receipt without ingesting or reactivating old code.
Without this proof, indeterminate remains indeterminate. Never substitute a
matching head, early ledger or a fresh operation key for completion evidence.

```bash
mobioos-mixer sync . --api $MOBIOOS_API_URL --repo <name>          # sync now
mobioos-mixer sync . --api $MOBIOOS_API_URL --repo <name> --check  # diff only
mobioos-mixer sync . --api $MOBIOOS_API_URL --check --json         # machine output
mobioos-mixer sync . --api $MOBIOOS_API_URL --publish-base --json  # missing HEAD base + edits
```

Exit codes: `0` fresh or synced · `1` stale (`--check`) or failure ·
`2` API unreachable · `3` `base_mismatch` (no published/private **base
snapshot for this HEAD** — use `sync --publish-base`). Overlay SHA lag with a base
present is `stale`: overlay push rebases; it is not exit 3.

`--publish-base` also bootstraps an unknown repository when the server returns
`error.details.code=repo_not_indexed`. It uses immutable HEAD blobs, saves a
metadata-only artifact in `.mobioos/artifacts/sync/`, follows the durable upload
receipt, applies the overlay, and verifies the server plan against local content.
It preserves private-commit visibility. Inspect exit code and `revision.verified`;
an ACK alone is not freshness proof. If an upload is indeterminate, sync reports
`status=error`, exit 1 and `error_code=ingest_indeterminate`; this is not an
unreachable API. Preserve `base_publication.artifact_path` and the operation ID.
Read `GET /v1/tenants/{tenant}/operations/{operation_id}` with the original
tenant/principal. A proven `completed` receipt permits same-artifact/key replay
to retrieve its ACK; `running` permits bounded polling. Without native completion
evidence, `indeterminate` requires reconciliation, not another automatic push or
a fresh key. Rerun sync only after a confirmed ACK. Explicit `retryable=false`
and saved receipt failures stop artifact retries immediately.
This is bounded to one base publication and one overlay retry, does not rebuild
an existing base for an extractor upgrade, and conflicts with `--check`.
It does not enable models; existing configuration still applies.

`mobioos-mixer ask --api …` runs `--sync auto` by default: it syncs first
when your cwd is the repo, then asks. `--sync never` keeps the read pure
(the ask still carries your manifest merkle, so `freshness.stale` stays
honest).

For the legacy Jina ask/sync workflow, `mixer-watchd` owns sentence-transformers
weights. Query vectors use `embed_query` RPC; overlay fill uses `embed_fill` RPC.
`MOBIOOS_WATCH=0` skips that legacy dense path; it is not a PostgreSQL encoder
switch. Provider diagnostic commands can have their own model-loading behavior.

## Worked example

```text
$ mobioos-mixer index extract . --name myrepo && mobioos-mixer index push out/*.graph.jsonl --api $URL
# → 202 base snapshot …

<edit app.py: add def sync_probe()>

$ mobioos-mixer sync --check --repo myrepo
# → ✗ stale — want 1, tombstone 0   (exit 1)

$ mobioos-mixer sync --repo myrepo
# → ✓ synced overlay: 1 files, 1 symbols, 0 tombstoned → snapshot:myrepo_working_e8ccd89f_

$ mobioos-mixer ask "where is sync_probe defined?" --repo myrepo
# → freshness.stale: false; uris include cg://…/sample-repo@working_…/app.py::sync_probe

<delete utils.py, then sync again>

$ mobioos-mixer ask "what calls format_name?" --repo myrepo
# → utils.py is tombstoned: no spans/uris cite it; base rows are untouched
```

## Guarantees and limits

- **RYW**: after a successful `sync`, your symbols are immediately citable.
- **Idempotent**: re-running `sync` with no changes pushes nothing new
  (ledger dedup; ack says `idempotent: true`).
- Resolved edges cross overlay/base boundaries within the requested checkout.
  Incomplete publication fails closed; absent static edges do not prove runtime absence.
- Deleted/replaced paths are masked consistently in ask, search and expansion.

## Structural artifact v5 rollout

Upgrade the server before new sync clients. Readiness must advertise
`overlay_schema_version: 5`; base extraction remains `schema_version: 4`.
Then force-sync existing dirty checkouts. The server preserves incoming facts
from unchanged base sources using exact typed target identities. Sync publishes
sources whose outgoing facts changed, including unchanged files with changed
bindings. `--max-files` counts uploaded files and fails before partial upload.

The manifest plan's `base_repair_paths` compares client bytes with the immutable
base. It preserves missing-base repairs while removing obsolete promoted files
and restored HEAD files. `want` still describes active-view freshness. Older
servers reject v5 artifacts. Search commands and local source reading do not change.

Python inheritance extraction now includes local classes and explicit lexical/
import/export bindings. Re-extract and re-ingest old bases to update their facts,
then force-sync dirty checkouts. A server restart or hash-fresh verdict alone
cannot reconstruct relationships omitted by an older producer.

Receiver-binding producer upgrades require re-extracting/re-ingesting published
bases and then `sync --force` on dirty checkouts. This replaces old guessed CALLS
as well as adding supported instance callers; a hash-fresh overlay does not mean
unchanged base files were re-extracted. That producer upgrade retained base artifact v4 and storage 0.14; overlays use
v5. Current storage 0.15 separately adds the successful artifact ACK journal.

The C3/bound-parameter producer upgrade needs the same base re-ingestion and
checkout force-sync. Reader upgrades preserve distinct stored call sites between
one caller/callee pair. No schema bump or new search flag is required.

The super-dispatch producer adds implicit-scope metadata and receiver-context
analysis. Re-ingest published bases and force-sync old checkouts. A newly added
subclass can change an unchanged caller's targets or confidence; sync includes
that caller because its resolved outgoing facts changed.

The dataclass producer retains decorator options locally and uses explicit class
identity/member-generation semantics. Re-extract affected published revisions,
restart services and force-sync checkouts after upgrading. Old artifact replay
does not create the newly resolvable calls.

Graph sync refreshes an existing local literal index; it does not construct a
cold index. The first literal search or `code grep --fill` owns activation. No new
flags are needed, and `literal_ms` alone does not prove that an index exists.
