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
