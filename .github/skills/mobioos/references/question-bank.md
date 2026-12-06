# Question bank (generated)

Do not hand-edit this file. SSOT: `eval/gold/agent_questions.jsonl`.
Regenerate from `eval/gold/agent_questions.jsonl`.

These rows are the legacy SurrealDB evaluation corpus, not PostgreSQL recipes.
For PostgreSQL use local ask without --answer/--reduce, --llm or literal
composition; use explicit code/search commands for traversal. See commands.md.
Explicit SourceGrants are supported by ask; local file reading needs no grant.

Start shallow: `--depth locate`, `--limit 8`, `--format uris`.
Widen: `--depth neighbors`, then `blast`, or `expand --k N`.
Never start with `--format debug` or `--answer`.

If a view is truncated, follow all emitted `next` flags at the same revision.
This pages the retrieved pack, not the corpus or graph relationships; do not
assume the graph had only `--limit` callers.

| id | job | prompt | cli |
|----|-----|--------|-----|
| QB-1 | locate | where is format_name | `ask "where is format_name" --format uris --depth locate --mode local` |
| QB-1-mixer | locate | where is EvidencePack | `ask "where is EvidencePack" --format uris --depth locate --mode local` |
| QB-2 | locate | where is the user formatter defined | `ask "where is the user formatter defined" --format uris --depth locate` |
| QB-3 | traverse | who calls get_user | `ask "who calls get_user" --format uris --depth neighbors --limit 8` |
| QB-3-mixer | traverse | who calls QueryService.ask | `ask "who calls QueryService.ask" --format uris --depth neighbors --limit 8` |
| QB-4 | traverse | what imports app | `ask "what imports app" --format uris --depth neighbors` |
| QB-4-mixer | traverse | what imports mixer_core.pack | `ask "what imports mixer_core.pack" --format uris --depth neighbors` |
| QB-5 | traverse | what does class User contain | `ask "what does class User contain" --format uris --depth neighbors --mode local` |
| QB-6 | entry | entry point of toy-cli | `ask "entry point of toy-cli" --format uris --mode local` |
| QB-6-mixer | entry | entry point of mobioos-mixer | `ask "entry point of mobioos-mixer" --format uris --mode local` |
| QB-7 | arch | blast radius of get_user | `ask "blast radius of get_user" --format md --depth blast --mode local` |
| QB-7-mixer | arch | blast radius of route_and_retrieve | `ask "blast radius of route_and_retrieve" --format md --depth blast --mode local` |
| QB-8 | delivery | what implements feature checkout | `ask "what implements feature checkout" --format md` |
| QB-help-md | traverse | who calls QueryService.ask | `ask "who calls QueryService.ask" --format md --depth neighbors` |
| QB-help-json | traverse | who calls QueryService.ask | `ask "who calls QueryService.ask" --format json --limit 8` |
| QB-help-page | traverse | who calls QueryService.ask | `ask "who calls QueryService.ask" --format uris --depth neighbors --offset 8 --limit 8` |
| QB-9 | locate | find the user name formatter | `ask "find the user name formatter" --format uris --depth locate` |
| QB-10 | traverse | who calls the user service create_user | `ask "who calls the user service create_user" --format uris --depth neighbors --limit 8` |
| QB-11 | traverse | what modules import utils | `ask "what modules import utils" --format uris --depth neighbors` |
| QB-12 | traverse | what is inside class User | `ask "what is inside class User" --format uris --depth neighbors --mode local` |
| QB-13 | arch | what breaks if route_and_retrieve changes | `ask "what breaks if route_and_retrieve changes" --format md --depth blast --mode local` |
| QB-14 | delivery | which code implements the checkout work | `ask "which code implements the checkout work" --format md` |
| QB-15 | entry | entry point of the toy cli | `ask "entry point of the toy cli" --format uris --mode local` |
| QB-16 | locate | show me the helper that cleans names | `ask "show me the helper that cleans names" --format uris --depth locate` |
| QB-R1 | locate | where does get_user live | `ask "where does get_user live" --format uris --depth locate --mode local` |
| QB-R2 | locate | where is create_user defined | `ask "where is create_user defined" --format uris --depth locate --mode local` |
| QB-R3 | locate | find the main entry function | `ask "find the main entry function" --format uris --depth locate --mode local` |
| QB-R4 | locate | where is the UserService class | `ask "where is the UserService class" --format uris --depth locate --mode local` |
| QB-R5 | locate | where is helper in utils | `ask "where is helper in utils" --format uris --depth locate --mode local` |
| QB-R6 | locate | where is the python format_name helper | `ask "where is the python format_name helper" --format uris --depth locate --mode local` |
| QB-R7 | locate | find unused_helper | `ask "find unused_helper" --format uris --depth locate --mode local` |
| QB-R8 | locate | where is the Entity dataclass | `ask "where is the Entity dataclass" --format uris --depth locate --mode local` |
| QB-R9 | locate | where is NamedEntity | `ask "where is NamedEntity" --format uris --depth locate --mode local` |
| QB-P1 | traverse | who calls create_user | `ask "who calls create_user" --format uris --depth neighbors --mode local --limit 8` |
| QB-P2 | traverse | what is inside app | `ask "what is inside app" --format uris --depth neighbors --mode local --limit 8` |
| QB-P3 | traverse | what is inside utils | `ask "what is inside utils" --format uris --depth neighbors --mode local --limit 8` |
| QB-P4 | traverse | who calls format_name | `ask "who calls format_name" --format uris --depth neighbors --mode local --limit 8` |
| QB-P5 | traverse | what does the UserService class contain | `ask "what does the UserService class contain" --format uris --depth neighbors --mode local --limit 8` |
| QB-P6 | arch | blast radius of create_user | `ask "blast radius of create_user" --format md --depth blast --mode local` |
| QB-P7 | arch | blast radius of main | `ask "blast radius of main" --format md --depth blast --mode local` |
| QB-P8 | locate | show me the get_user method | `ask "show me the get_user method" --format uris --depth locate --mode local` |
| QB-P9 | locate | where is the create_user coroutine | `ask "where is the create_user coroutine" --format uris --depth locate --mode local` |
| QB-P10 | traverse | who calls UserService | `ask "who calls UserService" --format uris --depth neighbors --mode local --limit 8` |
| QB-P11 | traverse | who calls unused_helper | `ask "who calls unused_helper" --format uris --depth neighbors --mode local --limit 8` |
| QB-M1 | locate | where is pack_projection | `ask "where is pack_projection" --format uris --depth locate --mode local` |
| QB-M2 | locate | where is regions_from_spans | `ask "where is regions_from_spans" --format uris --depth locate --mode local` |
| QB-M3 | locate | where is the explore function | `ask "where is the explore function" --format uris --depth locate --mode local` |
| QB-M4 | locate | where is rec_l defined | `ask "where is rec_l defined" --format uris --depth locate --mode local` |
| QB-M5 | locate | find ndcg_at_budget | `ask "find ndcg_at_budget" --format uris --depth locate --mode local` |
| QB-M6 | locate | where is gold_regions | `ask "where is gold_regions" --format uris --depth locate --mode local` |
| QB-M7 | locate | where is run_matrix | `ask "where is run_matrix" --format uris --depth locate --mode local` |
| QB-M8 | locate | where is apply_category_demotion | `ask "where is apply_category_demotion" --format uris --depth locate --mode local` |
| QB-M9 | locate | where is run_ask_once | `ask "where is run_ask_once" --format uris --depth locate --mode local` |
| QB-M10 | locate | where is render_pack_md | `ask "where is render_pack_md" --format uris --depth locate --mode local` |
| QB-M11 | locate | where is error_envelope | `ask "where is error_envelope" --format uris --depth locate --mode local` |
| QB-M12 | locate | where is build_manifest | `ask "where is build_manifest" --format uris --depth locate --mode local` |
| QB-M13 | locate | where is the SyncClock class | `ask "where is the SyncClock class" --format uris --depth locate --mode local` |
| QB-M14 | locate | where is QueryService.expand | `ask "where is QueryService.expand" --format uris --depth locate --mode local` |
| QB-M15 | locate | find the evaluate_candidate metric | `ask "find the evaluate_candidate metric" --format uris --depth locate --mode local` |
| QB-M16 | locate | where is apply_rerank | `ask "where is apply_rerank" --format uris --depth locate --mode local` |
| QB-M17 | traverse | who calls pack_projection | `ask "who calls pack_projection" --format uris --depth neighbors --mode local --limit 8` |
| QB-M18 | traverse | who calls regions_from_spans | `ask "who calls regions_from_spans" --format uris --depth neighbors --mode local --limit 8` |
| QB-M19 | traverse | who calls error_envelope | `ask "who calls error_envelope" --format uris --depth neighbors --mode local --limit 8` |
| QB-M20 | traverse | who calls run_ask_once | `ask "who calls run_ask_once" --format uris --depth neighbors --mode local --limit 8` |
| QB-M21 | traverse | who calls apply_category_demotion | `ask "who calls apply_category_demotion" --format uris --depth neighbors --mode local --limit 8` |
| QB-M22 | traverse | what does class QueryService contain | `ask "what does class QueryService contain" --format uris --depth neighbors --mode local --limit 8` |
| QB-M23 | traverse | what imports mixer_core.explore | `ask "what imports mixer_core.explore" --format uris --depth neighbors --mode local --limit 8` |
| QB-M24 | traverse | what imports mixer_core.rerank | `ask "what imports mixer_core.rerank" --format uris --depth neighbors --mode local --limit 8` |
| QB-M25 | traverse | who calls the explore loop | `ask "who calls the explore loop" --format uris --depth neighbors --mode local --limit 8` |
| QB-M26 | traverse | what modules import mixer_core.pack | `ask "what modules import mixer_core.pack" --format uris --depth neighbors --mode local --limit 8` |
| QB-M27 | arch | blast radius of pack_projection | `ask "blast radius of pack_projection" --format md --depth blast --mode local` |
| QB-M28 | arch | blast radius of regions_from_spans | `ask "blast radius of regions_from_spans" --format md --depth blast --mode local` |
| QB-M29 | arch | blast radius of run_ask_once | `ask "blast radius of run_ask_once" --format md --depth blast --mode local` |
| QB-M30 | arch | blast radius of the SyncClock level | `ask "blast radius of the SyncClock level" --format md --depth blast --mode local` |
| QB-M31 | arch | what breaks if pack_projection changes | `ask "what breaks if pack_projection changes" --format md --depth blast --mode local` |
| QB-M32 | arch | what breaks if regions_from_spans changes | `ask "what breaks if regions_from_spans changes" --format md --depth blast --mode local` |
| QB-M33 | locate | where is the EvidencePack defined | `ask "where is the EvidencePack defined" --format uris --depth locate --mode local` |
| QB-M34 | locate | find the ask command implementation | `ask "find the ask command implementation" --format uris --depth locate --mode local` |
| QB-M35 | locate | where is explore_cmd | `ask "where is explore_cmd" --format uris --depth locate --mode local` |
| QB-M36 | locate | where is _shape_tool_result | `ask "where is _shape_tool_result" --format uris --depth locate --mode local` |
| QB-M37 | locate | find the question bank loader | `ask "find the question bank loader" --format uris --depth locate --mode local` |
| QB-M38 | locate | where is aggregate_rows | `ask "where is aggregate_rows" --format uris --depth locate --mode local` |
| QB-M39 | locate | where is the sweep_blocks merger | `ask "where is the sweep_blocks merger" --format uris --depth locate --mode local` |
| QB-M40 | locate | find pagination_next | `ask "find pagination_next" --format uris --depth locate --mode local` |
| QB-M41 | locate | where is ctx_eff defined | `ask "where is ctx_eff defined" --format uris --depth locate --mode local` |
| QB-M42 | locate | where is first_useful_hit | `ask "where is first_useful_hit" --format uris --depth locate --mode local` |
| QB-M43 | traverse | who calls evaluate_regions | `ask "who calls evaluate_regions" --format uris --depth neighbors --mode local --limit 8` |
| QB-M44 | traverse | who calls aggregate_rows | `ask "who calls aggregate_rows" --format uris --depth neighbors --mode local --limit 8` |
| QB-M45 | traverse | who calls build_manifest | `ask "who calls build_manifest" --format uris --depth neighbors --mode local --limit 8` |
| QB-M46 | traverse | who calls render_pack_md | `ask "who calls render_pack_md" --format uris --depth neighbors --mode local --limit 8` |
| QB-M47 | traverse | who calls the SyncClock | `ask "who calls the SyncClock" --format uris --depth neighbors --mode local --limit 8` |
| QB-E1 | traverse | explore who calls get_user | `explore "explore who calls get_user" --lines 200 --max-asks 3` |
| QB-E2 | arch | explore blast radius of get_user | `explore "explore blast radius of get_user" --lines 300 --max-asks 4` |
| QB-E3 | traverse | explore who calls regions_from_spans | `explore "explore who calls regions_from_spans" --lines 400 --max-asks 4` |
