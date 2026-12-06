# Investigation recipes

Use graph evidence to find the relevant local source, then support each claim
with inspected code. Keep revision, relationship proof and search coverage separate.

## Search / Traverse / Retrieve

- **Search:** locate a qualified symbol with `code find`, or ask a small question
  using `scripts/ask-uris "…"` (local URI output, rules routing, no query embeddings,
  automatic sync). The wrapper accepts a question, not CLI flags.
- **Traverse:** use `code callers`, `code callees`, or `search --mode graph` for
  explicit relation/direction/hops. PostgreSQL ask recognizes one-hop caller/callee/
  importer questions; legacy `--depth` and `code expand` are separate contracts.
- **Retrieve:** open verified local paths/ranges with the host Read tool. Use a
  grant only when the server must materialize authorized spans; local reading
  requires no source upload.

Use `--format json` when diagnosing freshness/abstention/coverage, and
`--format uris` for quiet compose. Follow only emitted pagination flags for the
same query and revision. The [question bank](question-bank.md) contains legacy
examples, not universal backend recipes.

## Architecture or technical documentation

1. Confirm the source clock with `sync --check --json --summary`; refresh after
   edits with `sync` or `ask --sync auto`. Read [sync-loop.md](sync-loop.md) on failure.
2. Locate named cores, then separately trace their write gate, read gate, API
   boundary and packaging entry. Prefer qualified product paths over broad phrases.
3. Verify local bytes and read the cited implementation, callers and important
   tests. A test expectation is evidence of intended behavior; inspect the
   implementation before saying that behavior exists.
4. Explain why the behavior exists, then its high-level flow, data and invariants,
   algorithms, failure paths and boundaries. For each algorithm describe its
   actual loops/queries before estimating complexity. Label inferred bounds and
   distinguish local CPU work from database/network/model costs.
5. Cite the selected source revision and mark gaps. A diagram, score, method name
   or prose reduction cannot substitute for the missing implementation.
6. Sync the edit batch and re-check the claims affected by changed source.

## Maintainability / coupling / DRY audit

Locate the named subsystem, then inspect callers, importers and inheritance at
an explicit revision. Static edges reveal supported extraction, not exhaustive
runtime coupling. Use `--include-ambiguous` only to review candidate relationships;
keep their confidence and call-site provenance.

Legacy `code structure` reports extract-time `code_file.loc`, derived `span_loc`,
fan-in/out and same-name collisions. Do not assume that the current PostgreSQL
API supports that report because shared CLI help lists it. Inspect its contract
and the selected backend first. If it returns `substrate_miss`, diagnose the
scope/index; do not infer that local files are absent.

### Host-metric escape table

| Claim | Graph evidence | Local verification / fallback |
|---|---|---|
| Where is symbol S | Exact `code find` or qualified ask | Verify hash and open the returned range |
| Who calls/imports S | Explicit typed relation and delivered edge | Narrow `rg` on an uncovered call/import; report static coverage limits |
| LOC / function size | Legacy structure `loc` / `span_loc`, when supported | Count local lines at a recorded revision and label as a host metric |
| Clone method / DRY | Same-name candidates or file outlines | Compare actual bodies; identical names do not prove duplication |
| Empty or unsupported report | Status/error identifies the limitation | Inspect config/scope; use a bounded local metric without claiming graph provenance |

Do not discard test/example evidence automatically: it can prove public usage.
For product implementation questions, narrow accidental test-only seeds to the
actual product path. Markdown inclusion depends on the extraction configuration;
do not assume a docs-only edit is invisible to the source clock.

## Recovery and stopping

- `stale=true`: refresh the identified source view before current-code claims.
  `stale=null`: unknown; check source or verify returned files.
- Fresh but empty/wrong-category: try a qualified symbol/path, then a narrow host
  search if it still misses. A coverage miss does not warrant re-priming.
- Nonempty abstaining pack: anchors can locate code, but inspect the reason.
  `expand_miss:reverse_calls`/`reverse_imports` does not establish a caller/importer.
- Publication/permission/protocol failure: follow its specific diagnostic and
  [sync-loop.md](sync-loop.md); avoid a competing writer or repeated rebuild.
- Stop when each required claim has inspected evidence or an explicit gap. Do
  not pursue more URIs or an answer LLM merely to make the result look complete.

## Language adapters

Locate the actual adapter class/path, its query file and shared extraction
helpers (`assemble_*_symbols`, `run_query`, `parse_tree`, registry/extract dispatch).
Do not ask for an adapter's "process entry point": that is a packaging question.
Read supported bindings and unresolved cases before claiming language coverage,
inheritance resolution, or runtime-complete callers.
