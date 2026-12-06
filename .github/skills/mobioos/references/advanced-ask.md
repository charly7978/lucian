# WHY: evidence and conclusions need separate checks

The Mixer server stores durable state in PostgreSQL and vectors in Qdrant.
A local metadata query remains a useful first step. Wider retrieval and model
calls require explicit options; success does not establish answer quality.

## Locate without requesting a model

A closed `where is TARGET defined|implemented|declared|located?` question can
return an indexed location and URI citation directly. Exact admitted targets
and a complete local lane are required. Multiple declarations are disclosed.
Stale or truncated evidence cannot produce this answer. General questions still
need explicit reduction. No source body is loaded for a location answer.

## Add detail deliberately

- `--mode global` builds bounded reports from the exact pin. `hybrid` combines
  reports with local evidence. `auto` follows the reported route.
- `--route-backend llm` can send the question to the configured provider.
  Identifier questions may use the existing rules fast path. Explicit modes
  win. Inspect `route.route_backend`; errors disclose rules fallback.
- `--reduce --llm BACKEND --format json` exposes reduction diagnostics. JSON
  `--answer` needs `--reduce`. Citations must occur in the answer. This textual
  check does not semantically verify every claim. Uncited answers abstain;
  provider errors disclose extractive fallback.
- `--grep PATTERN` uses local files and joins coordinates to the selected pin.
  `--compose exclusive|union|filter` selects combination behavior. Locators are
  client reported; the API cannot inspect local literal bytes. Verify locally.
- Explicit tombstones can expose retained mappings. Inspect status: closed
  mappings are historical evidence. Defaults exclude tombstones.
- Repository selectors require the certificate's normalized remote and derived
  UID. An old unbound publication cannot assert an invented identity.
- Explicit vector audit scrolls actual current points for the exact pin and
  measures complete declaration coverage in the selected project. It does not
  reconcile original numerical manifests or prove extraction or answer quality.

## Preserve the source boundary

Bodies require an explicit grant for the exact repository, revision and project.
Local reading needs no grant. A changed selected checkout head or source clock discards
retrieved/model evidence and audit results. Retry the current state. API-backed
MCP stays metadata only, never synchronizes and never calls an answer model.
Direct database MCP is retired; use `--api` or MOBIOOS_API with stdio. Retained
legacy databases are not migrated or deleted by server configuration.

## Diagnose a refused projection

An unchanged file hash and symbol coordinates provide the fast path. A unique
full file hash admits a move; a unique full symbol body hash with matching
language/method/class/receiver metadata admits a shift or move. Compatible
producer hashes are mandatory. Duplicates, changed/deleted bodies and missing
hashes refuse remapping. Ask projections are inferred evidence. Updating
original Fusion declarations requires the ordinary governed publication path.
