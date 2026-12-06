import { parsePrice, knownPrice, isFree } from '../src/pricing.mjs';
import { strictJson } from '../src/strict-json.mjs';
import { selectKnowledge, knowledgeRefs } from '../src/knowledge.mjs';
import { createContextBroker } from '../src/context-broker.mjs';
import type { PriceCandidate, KnowledgeRecord, EvidenceRequest, SourceRef } from './contracts.js';
// Compiler-only consumer examples. Never imported by the runtime.
function check(candidate: PriceCandidate, records: KnowledgeRecord[], request: EvidenceRequest) {
  const price: number | null = parsePrice(candidate.pricing);
  const free: boolean = isFree(candidate);
  if (knownPrice(candidate)) {
    const parsed: number | null = parsePrice(candidate.pricing.prompt);
    void parsed;
  }
  const parsed = strictJson('{}');
  // @ts-expect-error Untrusted JSON requires runtime narrowing before use.
  parsed.approved;
  // @ts-expect-error No string return from a numeric parser.
  const invalidPrice: string = parsePrice('0');
  // @ts-expect-error Source revisions are numeric, never string-coerced.
  const invalidRef: SourceRef = {kind:'document',sourceId:'x',revision:'1'};
  const packet = selectKnowledge(records, 'revenue');
  const refs: SourceRef[] = knowledgeRefs(packet.records);
  const broker = createContextBroker(packet, (q, o) => selectKnowledge(records,q,o), () => {});
  broker.expand(packet, [request], 'daniel');
  // @ts-expect-error Evidence requests cannot authorize arbitrary network destinations.
  broker.expand(packet, [{...request,source:'network'}], 'daniel');
  // @ts-expect-error Query must be a string.
  selectKnowledge(records, false);
  return {price,free,refs};
}
void check;
