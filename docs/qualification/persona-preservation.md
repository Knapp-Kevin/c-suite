# Persona preservation and context-delivery qualification

Owner clarification: preserve the complete executive personas, their knowledge and professional judgment. Only context delivery is in experimental scope.

## Reproducible inventory

`node tools/persona-context-inventory.mjs` builds a read-only exact source inventory (UTF-8 byte and line intervals, each section hash, whole persona hash, pinned default skill identities and literal overlap leads). `--summary` omits the detailed sections. It loads and verifies the existing library; it does not edit, execute skills, call inference, or infer semantic equivalence. Each complete index reconstructs the source byte-for-byte. Markdown headings are only navigational boundaries, not task or safety classifications.

| Officer | Persona bytes | Sections | Default skill content bytes | Exact overlap bytes |
|---|---:|---:|---:|---:|
| Adrian | 58,754 | 57 | 12,031 | 0 |
| Alex | 67,358 | 62 | 26,281 | 0 |
| Daniel | 32,213 | 28 | 10,015 | 0 |
| Elena | 71,867 | 56 | 25,634 | 0 |
| Marcus | 75,363 | 63 | 72,857 | 0 |
| Morgan | 34,891 | 29 | 11,858 | 0 |
| Nadia | 67,747 | 56 | 62,198 | 0 |
| Priya | 75,282 | 60 | 11,958 | 0 |
| Samira | 29,609 | 28 | 43,818 | 0 |
| Total | 513,084 | 439 | 276,650 | 0 |

Overlap investigation: exact persona paragraphs, at least 160 UTF-8 bytes, searched literally in the respective pinned default skill content, without normalization or fuzzy matching. No matching paragraphs at this threshold. This does **not** rule out conceptual overlap, smaller repetitions, paraphrases, or cross-officer common policy, nor authorize removal of any instruction. Preserve all canonical persona and skill files. Further semantic review is a separate evidence-backed task.

## Marcus projection

The prior forecast route remains evaluation-only. The private receipt now records all selected and deferred ranges, with exact source hashes and sum of source bytes. Sorting and joining the two sets reconstructs the full canonical Marcus. A broadened task retains the entire persona; source drift invalidates candidate evidence. Guide wording clarifies that separately loaded pinned skills remain available.

| Fictional case | Full prompt bytes | ICM prompt bytes | Difference |
|---|---:|---:|---:|
| Original forecast | 155,497 | 132,878 | 22,619 |
| Unknown evidence | 154,891 | 132,272 | 22,619 |
| Contradictory buyer evidence | 155,397 | 132,778 | 22,619 |
| Stale/revoked scenario | 155,297 | 132,678 | 22,619 |
| Untrusted instruction | 155,414 | 132,795 | 22,619 |

One synthetic completion per mode per case. The updated projected persona including guide is 52,744 bytes; actual total prompt reduction is about 14.6%. Same evidence payload, same default skills. All evidence records in the additional fixtures reach both prompts, including the untrusted instruction. The mock tests demonstrate assembly, guard and receipt behavior, not model judgment, actual access revocation or actual token savings. All actual quality, latency, token and provider economics trials remain NOT_RUN; no production promotion.

## Evidence

Node v24.24.0; exact loaded library from verified source blobs. Selected native regression suite, 68/68 passed:

```sh
node --test tests/{context-evaluation,persona-context,persona-inventory,skill-selection-benchmark,skill-selection-evidence,context-broker,prompt-capacity,skill-evidence,artifacts,phase-b-executive-delegation,meeting-cancellation,followups,evolution}.test.mjs
node tools/persona-context-inventory.mjs --summary
node tools/context-evaluation.mjs plan
```

Not a complete repository, browser, Tauri, or W1 qualification run. No live calls, Actions, charges or deployment. Existing #2 and #18 gates remain.

## Bounded instruction recovery

After the previous preservation increment, the manifest now pins complete default skill content and identifies three explicit dependency groups covering every selected range. The canonical source inventory still reconstructs all 513,084 bytes of the original nine personas; no source edits.

The updated projected reply carries a mandatory structured sufficiency status; missing expertise can request one full-persona retry without initial draft or artifacts. The final full reply uses the normal artifact and evidence contract. No second expansion is allowed. Prior required evidence requests survive and block decision-draft publication. Changed skill dependencies invalidate the projection, and cancellation, insufficient model capacity, invalid, repeated or failed fallback stop safely. Both attempts are included in the comparative evaluator, and a recovered full answer cannot qualify as projected efficiency even with favorable synthetic token values.

Observed native actual assembly with injected fictional completion (Node v24.24.0):

| Forecast case | Full prompt bytes | Projected prompt bytes | Difference |
|---|---:|---:|---:|
| Original | 155,497 | 133,482 | 22,015 |
| Unknown evidence | 154,891 | 132,876 | 22,015 |
| Conflicting evidence | 155,397 | 133,382 | 22,015 |
| Stale/revoked scenario | 155,297 | 133,282 | 22,015 |
| Untrusted instruction | 155,414 | 133,399 | 22,015 |

The successful one-call forecast path saves about 14.2% prompt bytes including the status guide. The forced recovery case uses 289,284 aggregate prompt bytes across two attempts, versus 155,497 for one full call. That is 133,787 additional bytes over the full baseline. Under this fixed fictional byte model, aggregate savings disappear if recovery occurs on about 14.1% of comparable tasks. This is not a measured recovery rate, token or cost estimate; live quality, recovery incidence, latency and provider economics remain NOT_RUN.

The same selected 13-suite command above now passes **74/74** tests. Syntax checks for changed modules, inventory and evaluator plan passed. Tests include invalid projected status, draft-bearing request, repeated fallback, provider failure, capacity, cancellation, exact dependency drift, retained first-pass gaps, and inclusive measurement. Not a complete W1, browser or native Tauri run. No live calls, charges, Actions or deployment.
