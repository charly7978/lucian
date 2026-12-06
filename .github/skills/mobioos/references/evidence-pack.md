# EvidencePack Reference

REST, MCP and CLI ask views share the core evidence contract. Compact formats
project that evidence; raw HTTP and debug retain the full pack. Relay the
identifiers and revision when you use evidence.

## Fields

| Field             | Type          | Meaning                                   |
|-------------------|---------------|-------------------------------------------|
| `uris`            | `cg://…[]`    | Evidence anchors (files, symbols, deploys)|
| `qnames`          | `string[]`    | Qualified names (`app.main`, `Billing.charge`) |
| `link_rels`       | `string[]`    | Relation kinds used (`implements`, `tracks`…)|
| `edge_provenance` | `object[]`    | Per-edge class: extracted/declared/inferred |
| `spans`           | `object[]`    | Anchors (path/line); `text` only when granted |
| `mode`            | `string`      | Route taken: local / global / hybrid        |
| `ip_proof`        | `bool`        | Bodies withheld on the wire unless granted  |
| `content_mode`    | `string`      | `off` under IP-Proof, `on` with grant/local |
| `project`         | `string?`     | Containment project                         |
| `scope`           | `string`      | Tenant                                      |
| `source_grant_id` | `string?`     | Grant used (null otherwise)                 |
| `answer`          | `string?`     | Reduced prose when `--answer`               |
| `trace_id`        | `string?`     | OTel trace id when the server has one       |
| `freshness`       | `object`      | See below                                   |
| `seed_status`     | `string`      | `empty` / `sparse` / `ok` (022; cite vs empty)|
| `reduce_confidence` | `number?`   | Prose-reduce confidence (orthogonal to seeds)|
| `category_risk`   | `object?`     | Top spans mostly tests/examples             |
| `seed_count`      | `int`         | Hop-0 seed count                            |
| `vector_coverage` | `number?`     | Measured vector coverage; null is unknown |
| `dense_source`    | `string`      | Includes `server_configured_qvec`, `client_qvec` or `none` |
| `semantic_available` | `bool?` | False for a selected graph-only code publication; absent/null is unmeasured |
| `truncated`       | `bool`        | More URI hits or code-region lines remain |
| `shown` / `total` / `offset` / `limit` | ints | Pagination envelope on json/md |
| `next`            | `string?`     | Complete continuation flags for both windows |
| `metadata_window` | `object?`     | Selected graph context and omission counts |
| `depth_requested` | `string?`     | `locate` / `neighbors` / `blast`             |
| `channel_truncated` | `bool?`     | Retrieve channel cap (distinct from view)    |

## Local open (preferred body path)

Use verified local `source.spans` directly. These local captures are distinct
from the server's anchor-only `spans`. When only anchors or incomplete source
were delivered, read the missing path/range from the matching local checkout.
Do not reread a span already supplied, or call `index grant` for it. Reserve
grants for authorized server-side source materialization.

`semantic_available: false` describes the selected code publication, not the
separate intent plane. Default ask can still use keyword/graph evidence without
loading a query encoder. Prefer those paths for this publication. An explicit
semantic request still needs a matching encoded index and configured provider;
retrying an encoder cannot create a missing index. Missing/null capability
metadata does not establish semantic availability.

## `freshness` — the staleness verdict

The shape depends on the backend. PostgreSQL packs report
`manifest_merkle`, `server_merkle`, `extractor_revision`, `producer_status`,
`base_commit_sha`, `checkout_id`, `generation` and `visibility`. Compare both
source bytes and the producer identity; matching hashes alone do not certify
that the current extractor produced the graph. Pending or concurrently changed
checkout publications also invalidate the current-view claim.

The following fields/example describe the legacy SurrealDB clock:

```json
{
  "base_commit_sha": "e8ccd89f…",
  "overlay_merkle": "4f793c00…",
  "synced_at": "2026-08-08T15:31:46Z",
  "stale": false,
  "stale_reason": null
}
```

| Field             | Meaning                                        |
|-------------------|------------------------------------------------|
| `base_commit_sha` | Commit the active view is anchored to          |
| `overlay_merkle`  | Active overlay merkle (null when pure base)    |
| `synced_at`       | When the server last ingested for this repo    |
| `stale`           | **tri-state**: true / false / null (= unknown) |
| `stale_reason`    | `client_manifest_mismatch` when stale          |

The CLI observes source bytes for checkout ask, including `--sync never`.
Published pins do not compare the current checkout. `null` means unknown, not
fresh; use `sync --check --json --summary` for a current checkout proof.
PostgreSQL can also report stale when a producer identity or publication head
is invalid. Search's unknown freshness stays unknown even after per-file
`--verify-local`: that check covers only the files returned, not the whole tree.

## `edge_provenance` classes

Compact ask views keep incident relationships for visible hits/line ranges,
including an off-page endpoint needed to explain a shown caller. `--limit` also
caps relationship rows. Inspect `metadata_window.edge_provenance`: `omitted`
counts applicable rows beyond that limit, `off_page` counts other relationships,
and `unresolved` counts rows without canonical endpoint identities. Neither
omission nor an empty page proves that a relationship does not exist.

Follow every flag in `next` to continue hits/regions. It is not a relationship
cursor. Request the same query/revision with `--format debug` for full provenance;
REPL `:more` uses the cached pack. MCP `expand` uses `mixer.expand/1` with the
same windows: `nodes`, `edges` and `metadata_window.edges` carry graph metadata.
HTTP expansion opts in with `format=json`; omitting it retains the raw graph.
For MCP continuation, translate every flag in `next` to its argument name
(`--region-line-offset` becomes `region_line_offset`) and preserve the query,
project and revision selection. `content=on` is rejected by `expand`; use ask's
source-grant workflow when server-side source materialization is required.

| Class      | Origin                                      |
|------------|---------------------------------------------|
| `extracted`| Tree-sitter parse of the code (CALLS/IMPORTS)|
| `declared` | Explicit lifecycle/delivery ingest (manifest)|
| `inferred` | Heuristic joins (deploy sha → commit)        |

When you tell the user "X implements Y", prefer `declared`/`extracted` edges
and say when you relied on `inferred` ones.

## `abstain`

Report abstention instead of guessing. Inspect `abstain_reason`, `freshness` and
`expansion_coverage` before recovery. A budget limit needs a narrower request or
larger budget; stale evidence needs an authorized refresh. These are different
conditions.

`expansion_coverage.scope` is `selected_traversal`. A `limited` result discloses
`character_budget`, `node_limit` or `missing_node` and cannot establish absence
of callers. `complete` covers the selected seeds, relations, direction, hops and
graph view; it does not prove runtime/extraction completeness. Missing coverage
metadata is unknown. Use JSON/debug to inspect these diagnostics.

`abstain=true` with non-empty `uris`/`qnames`/`spans` may retain useful local
anchors. It does not always mean prose reduction was withheld. PostgreSQL has
no prose reduction and can return a target anchor while withholding a caller
claim because no edge was delivered. Inspect the reason, selected revision and
provenance; cite an anchor only for the narrower fact it establishes.

PostgreSQL reasons also include `no_code_evidence`, `no_relationship_evidence`,
`checkout_stale` and `checkout_changed_during_ask`. A changed checkout clears
locations instead of allowing a mixed-generation answer.

REPL / `--answer` shows plain-language copy (what happened + what to try next);
the pack field `abstain_reason` stays the machine code below (JSON / `--format uris`).

Typed miss reasons:

| Reason | Meaning |
|--------|---------|
| `plane_miss:provides_entry` | Process-entry hubs missing |
| `expand_miss:reverse_calls` | Completed selected traversal found no indexed callers |
| `expand_miss:reverse_imports` | Completed selected traversal found no indexed importer files |
| `expand_budget_exhausted` | Relationship traversal limited; narrow scope or increase budget |
| `expand_incomplete` | A graph endpoint was missing; inspect graph integrity |
| `no_credible_seed` | Truly empty evidence set |
| `low_confidence_or_empty_evidence` | Anchors may exist; reduce confidence low |
