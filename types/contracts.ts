/** Compile-time contracts for existing runtime boundaries; no runtime code or authority. */
export type DecimalPrice = number | string;
export interface PriceCandidate { id?: unknown; pricing?: unknown }
export interface PricedModel extends PriceCandidate {
  pricing: Record<string, DecimalPrice> & { prompt: DecimalPrice; completion: DecimalPrice };
}
export interface SourceRef { kind: 'document' | 'decision'; sourceId: string; revision: number }
export interface KnowledgeRecord extends SourceRef { title: string; body: string; evidenceStatus?: string }
export interface KnowledgeOptions { exclude?: readonly SourceRef[]; maxRecords?: number; maxChars?: number }
export interface BrokerCoverage { officerId: string; reason: 'assignment' | 'required-evidence'; matched: number; added: SourceRef[]; omitted: number }
export interface KnowledgePacket<T extends KnowledgeRecord = KnowledgeRecord> {
  algorithm: 'lexical-v1' | 'pinned-v1' | 'disabled'; records: T[]; matched: number; omitted: number; brokerCoverage?: BrokerCoverage[];
}
export interface EvidenceRequest { skillId: string | null; need: string; reason: string; priority: 'required' | 'helpful'; source: 'principal' | 'workspace' }
export type KnowledgeLookup<T extends KnowledgeRecord> = (query: string, options: KnowledgeOptions) => KnowledgePacket<T>;
