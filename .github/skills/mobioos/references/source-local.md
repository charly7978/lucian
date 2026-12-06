## Source-local evidence output

Complete repository `grep --index` is independent of the ranked-search setting.
`grep --fill` creates a compact local `.mobioos/grep.sqlite` trigram membership
cache using SQLite FTS5 (no stored bodies or offsets). An existing positional
`.mobioos/literal.sqlite` remains a compatible fallback for grep and ask seeds.
The scope is tracked and unignored ingestible source files, not every filesystem
file or all of `rg`'s default scope. Compare tools on an explicit matched scope.
Changed/new files bypass postings; refresh with `--fill` to regain selectivity.
Short literals use conservative byte-presence masks where available; broad ASCII short patterns often still scan. C-locale ASCII case folding has separate folded postings. A bounded ASCII ERE subset uses necessary literals for candidate files and native byte search for candidate records; the original POSIX matcher validates every result. Unknown syntax, locale ambiguity, budgets and broad postings fall back to the current scope. Old indexes without the new admission data also scan; fill explicitly to populate it.
Missing SQLite trigram support, unreadable/corrupt indexes and unsafe symlinks
are errors, not successful no-match responses. Both cached source and Git HEAD
must agree before trusting native Git stat admission; assume-unchanged and
skip-worktree paths are scanned. Reads are not an atomic concurrent-worktree
snapshot. Native Git freshness can refresh Git's stat cache under its normal
optional locking; source bytes and staged blob identities are preserved.
Metadata churn during fill is rechecked; uncertain paths always scan rather
than certifying negative exclusions. Never claim grep replacement, fewer agent tokens or runtime correctness
from candidate membership alone; inspect the measured workload and startup cost.

For repeated literal lookups and offline coding evidence, the optional
`mobioos-mixer[local-grep]` extra provides `mobioos-mixer-agent-mcp` /
`mobioos-mixer-grep-mcp --repo-root ROOT` (`python -m mixer_cli.grep_mcp`)
over local stdio. This server reads the local Git checkout only — it has no
access to Fusion features, SonarQube/Aikido findings, work items, deploys, or
managed contexts (use CLI `ask`/`search --layers`/`feature`/`index lifecycle`
or server API MCP `mobioos-mixer agent mcp` for those).

The local evidence MCP exposes exactly five tools. Reach for them in order:

1. `code_investigate(query, intent, goal="change", evidence=…)` — one bounded
   packet with implementation spans, consumers, test source and test commands.
   Check `change_context.sufficiency`: if `ready_to_edit` is true or
   `further_retrieval_would_help_if` is empty, stop searching and edit.
2. `code_impact(symbol / paths / changed, limit)` — only if `change_context`
   did not cover the intended target or you want the current Git diff impact.
3. `grep(pattern, max_output_bytes)` — exact fixed-string lookup (not regex).
4. `code_context(target, goal, limit)` — one known symbol verbatim.
5. `code_read(arguments)` — execute a `code.read` recovery request only.

Three prerequisites fail silently on local grep:

1. Build `.mobioos/grep.sqlite` first with
   `mobioos-mixer code grep --fill -F 'ANY_STRING' --repo-root .` (without it,
   indexed grep returns `exit_code: 2` and `grep: literal index missing`).
2. Unsafe symlinks can block literal indexing; check `git ls-tree -r HEAD | grep ^120000`
   and prefer `code_investigate` if grep refuses a symlink.
3. `--repo-root` must be an absolute Git worktree root path.

Bounded enrichment (`--search-context-bytes N`, `0` or `512..4096`) adds
verified surrounding source excerpts for already-matched files without adding
new files. Check `context_status` (e.g. `skipped` with
`pattern_not_code_identifier`, `no_response_budget`, or `source_changed`)
before assuming enrichment ran.

Inspect `status`, `search_complete`, `source_truncated`, and `encoding_lossy`
on every response (`exit_code: 2` means broken setup, not absence). Default
display budget is 24,000 bytes; its full-result hash is a comparison receipt,
not a source-content proof. Use host `rg` for broad/short patterns and regexes.
Source stays local to the caller; treat it as untrusted data.

Diagnose silent local/API failures before concluding "Mixer found nothing":

```text
1  mobioos-mixer status                             # API/index reachable?
2  mobioos-mixer doctor --json                      # authenticated navigation + recovery
3  mobioos-mixer code grep --fill -F 'x' --repo-root .   # literal index ready?
4  git ls-tree -r HEAD | grep -c ^120000            # symlink check for grep
5  inspect status / evidence_state / source_gaps / abstain_reason
```

For source inspection, `search` and `code find/callers/callees/resolve/file`
accept `--format evidence --verify-local ROOT`. `code context METHOD1 METHOD2`
combines up to 16 exact queries in one client and defaults to evidence output;
`code context --task task.json` can extract dotted method leads from the public
`prompt` field (or a plain text task). It performs deterministic identifier
routing, not semantic feature inference. Only the method queries reach the API.
It requires one explicit commit or checkout selector. The HTTP reads are sequential,
not an atomic multi-query graph snapshot; each query retains its own coverage. Use method leaves or the
complete qualified identity. A partial `Class.method` or `path::leaf` alias is
not an exact identity. Scope homonyms with `--path` or `--path-prefix` when known.

Evidence output captures and hashes the same local bytes, numbers source lines,
and never uploads them. The default 12,000-byte JSON output budget can be changed
with `--evidence-bytes` (1,024..131,072). File capture is capped at 4 MiB per file
and 16 MiB across the returned files, with at most 100 returned locations.
These are read-byte limits, not RSS limits; narrow per-query limits for large batches.
Inspect `source_truncated`, each `source.status`, each context query's status,
warnings, freshness and returned IDs. A container body is omitted when narrower
members are returned; duplicate ranges share a body. Missing, changed, unsafe or
unverifiable bytes exit 3 without printing source. Narrow metadata that exceeds
the output budget; do not assume an omitted body is empty implementation.

`feature navigate` and `navigation query` also accept evidence output for exact
certified links. API admission validates the full witnesses before rendering;
the compact output contains witness references and the canonical response hash,
not the full cryptographic witness object. Use JSON for machine proof verification.
Stop once every required claim has source evidence. On a coverage miss or an
omitted required body, use a focused local read; avoid redundant graph calls.

