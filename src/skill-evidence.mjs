import {strictJson} from './strict-json.mjs';
export const INPUT_CARDS=[
  {
    "id": "decision-record-steward",
    "version": "1.1.0",
    "sourceTree": "9fd62e515fb11a9645f71a94f798586a0c669f52",
    "source": "skills/packages/decision-record-steward/1.1.0/SKILL.md",
    "inputs": [
      "Decision question and alternatives",
      "Decision owner and approval boundary",
      "Rationale, evidence, assumptions and review trigger"
    ]
  },
  {
    "id": "meddpicc-opportunity-assurance",
    "version": "0.2.0",
    "sourceTree": "65a809cb3ddb41de70672c7528be56c94d5a803f",
    "source": "skills/packages/meddpicc-opportunity-assurance/0.2.0/SKILL.md",
    "inputs": [
      "Requested commercial action and buyer-side decision dependencies",
      "Buyer-controlled versus seller-reported evidence",
      "Current metrics, buying process, competition, contradictions and unresolved gates"
    ]
  },
  {
    "id": "statement-variance-reviewer",
    "version": "1.1.0",
    "sourceTree": "ab9d51c34bef67904a8319fc691815ca5b0e3fec",
    "source": "skills/packages/statement-variance-reviewer/1.1.0/SKILL.md",
    "inputs": [
      "Comparable periods and source statements or aggregates",
      "Currency, signs, category definitions and transfer treatment",
      "Reconciliation exceptions, baseline and materiality"
    ]
  },
  {
    "id": "connector-capability-risk-review",
    "version": "1.2.0",
    "sourceTree": "28dfce26c49fb81cdae743f1abb6513ec419a6a1",
    "source": "skills/packages/connector-capability-risk-review/1.2.0/SKILL.md",
    "inputs": [
      "Exact integration revision, host, workflow and reviewed scope",
      "Observed capability/permission evidence and trust boundaries",
      "Review time, denial evidence and unresolved enforcement gaps"
    ]
  },
  {
    "id": "research-methods-appraiser",
    "version": "1.1.0",
    "sourceTree": "f03e113314fc80052ba992f4536578cf1c22216e",
    "source": "skills/packages/research-methods-appraiser/1.1.0/SKILL.md",
    "inputs": [
      "Exact publication/version, application and source permission",
      "Methods, sample, comparison, outcomes and limitations",
      "Full text or explicit abstract-only boundary; replication evidence if claimed"
    ]
  },
  {
    "id": "evidence-narrative-composer",
    "version": "1.2.0",
    "sourceTree": "ec3e07ed89988d8b81641cc0f74eb4a5dfe45476",
    "source": "skills/packages/evidence-narrative-composer/1.2.0/SKILL.md",
    "inputs": [
      "Audience, intended decision, mode and format",
      "Allowed project facts, timeframe and supporting evidence",
      "Confidentiality, publication scope and unsupported claims"
    ]
  },
  {
    "id": "decision-tradeoff-workbench",
    "version": "1.2.1",
    "sourceTree": "40ae4ae5cbf3ec9be4c77c2ad0169ec72b8c758a",
    "source": "skills/packages/decision-tradeoff-workbench/1.2.1/SKILL.md",
    "inputs": [
      "Decision owner, alternatives and constraints",
      "Criteria, assumptions, tradeoffs and uncertain inputs",
      "Sensitivity, disconfirming evidence and decision authority"
    ]
  },
  {
    "id": "gtm-positioning-advisor",
    "version": "0.1.0",
    "sourceTree": "56cfbace7152905d3adabcb4c0ed6ed20cf8133d",
    "source": "skills/packages/gtm-positioning-advisor/0.1.0/SKILL.md",
    "inputs": [
      "Buyer/user/payer, target segment, problem and current alternative",
      "Actual product and release evidence, switching friction and value proof",
      "Decision owner, intended positioning decision and confidentiality"
    ]
  },
  {
    "id": "sandler-conversation-strategist",
    "version": "0.2.0",
    "sourceTree": "0de2fdc88f7f703bd53c2687ea82d33e5892dd79",
    "source": "skills/packages/sandler-conversation-strategist/0.2.0/SKILL.md",
    "inputs": [
      "Requested coaching or commercial action and current conversation context",
      "Buyer versus seller provenance and observed pain, budget and decision evidence",
      "Consent, contradictions and next-step constraints"
    ]
  },
  {
    "id": "claim-evidence-adjudicator",
    "version": "1.2.2",
    "sourceTree": "ad2a2224df7f1a213a579a50b42b75250d9500f7",
    "source": "skills/packages/claim-evidence-adjudicator/1.2.2/SKILL.md",
    "inputs": [
      "Exact assertion, scope/population, date and stakes",
      "Authorized evidence with provenance and counterevidence",
      "What would change the verdict and unresolved uncertainty"
    ]
  },
  {
    "id": "first-run-experience-validator",
    "version": "1.0.0",
    "sourceTree": "b9f52dff3052d090367cc8773a4f4c262a73ffe2",
    "source": "skills/packages/first-run-experience-validator/1.0.0/SKILL.md",
    "inputs": [
      "Target persona, supported platform and first-value promise",
      "Exact documentation/artifact revision, prerequisites and expected output",
      "Fresh-host/novice evidence grade, observed oracle and unresolved axes"
    ]
  },
  {
    "id": "technical-competency-calibration",
    "version": "1.3.0",
    "sourceTree": "4ded519e8e50b051a0618b1f52381d5098942473",
    "source": "skills/packages/technical-competency-calibration/1.3.0/SKILL.md",
    "inputs": [
      "Participant consent, scope and target role or development goals",
      "Demonstrated work examples versus self-reported preferences",
      "Open questions and human-review boundaries"
    ]
  },
  {
    "id": "technology-change-intelligence",
    "version": "1.2.5",
    "sourceTree": "c8be22460b55e307c9d7bb0944b01adae1740018",
    "source": "skills/packages/technology-change-intelligence/1.2.5/SKILL.md",
    "inputs": [
      "Technology domain, providers, protocols or standards of interest",
      "Decision context, time horizon and supplied evidence",
      "Unverified claims or missing release/changelog sources"
    ]
  },
  {
    "id": "research-question-dossier",
    "version": "1.1.0",
    "sourceTree": "223aaf9e20571ed3d6ba890a9852541605172825",
    "source": "skills/packages/research-question-dossier/1.1.0/SKILL.md",
    "inputs": [
      "Bounded research question, decision stakes and stopping rule",
      "Independent evidence lines, rival explanations and source provenance",
      "Contradictions, coverage gaps and unresolved uncertainty"
    ]
  },
  {
    "id": "operational-resilience-and-recovery-feasibility",
    "version": "1.0.0",
    "sourceTree": "700ad72e9b2374304c565b4683cfd5def9bdeb2a",
    "source": "skills/packages/operational-resilience-and-recovery-feasibility/1.0.0/SKILL.md",
    "inputs": [
      "Critical business processes, recovery time/point objectives and dependencies",
      "Backup, restoration, capacity and failover test evidence",
      "Single points of failure and unverified continuity assumptions"
    ]
  },
  {
    "id": "third-party-cybersecurity-dependency-assurance",
    "version": "1.0.0",
    "sourceTree": "a221032613a231b4e3177f01f70d399f8e194e75",
    "source": "skills/packages/third-party-cybersecurity-dependency-assurance/1.0.0/SKILL.md",
    "inputs": [
      "Vendor/dependency scope, data sensitivity and contract boundaries",
      "Assurance artifacts, audit period coverage and control exceptions",
      "Unverified vendor claims and compensating control requirements"
    ]
  },
  {
    "id": "learning-evidence-progression",
    "version": "1.1.0",
    "sourceTree": "d9d9e22a4f363f833ef841d1789fb72871c347da",
    "source": "skills/packages/learning-evidence-progression/1.1.0/SKILL.md",
    "inputs": [
      "Target capability, intended use and independent performance criteria",
      "Self-described starting proficiency or consented diagnostic evidence and prerequisites",
      "Available time, equipment, requested accommodations and preferred assessment format"
    ]
  }
];
export function activeInputCards(skills){return skills.map(s=>INPUT_CARDS.find(c=>c.id===s.id&&c.version===s.version&&c.sourceTree===s.sourceTree)).filter(Boolean).map(({id,inputs})=>({skillId:id,inputs}))}
export const EVIDENCE_GUIDE='For active methods, identify task-relevant prerequisites, distinguish missing evidence from missing expertise. Intake cards are compact hints, not replacements for complete skill obligations. Ask only for specific missing inputs that affect the task. evidenceRequests is an array of at most six {skillId:null or loaded skill ID, need:string, reason:string, priority:"required"|"helpful", source:"principal"|"workspace"}; use required only for a material decision or conclusion blocked by missing evidence. Workspace means a suggestion to locate an authorized local source, not an executed lookup. Never request secrets, credentials, or unnecessary private data. Keep useful provisional analysis in answer; disclose limitations and do not claim a missing fact is verified. Empty requests is allowed.';
const fail=()=>{throw Error('Invalid evidence request')};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail();return v.trim()};
export function validateEvidenceRequests(items,skills){
 if(!Array.isArray(items)||items.length>6)fail();
 const allowed=new Set(skills.map(s=>s.id)),seen=new Set();
 return items.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item)||Object.keys(item).length!==5||!['skillId','need','reason','priority','source'].every(k=>Object.hasOwn(item,k))||(item.skillId!==null&&!allowed.has(item.skillId))||!['required','helpful'].includes(item.priority)||!['principal','workspace'].includes(item.source))fail();
  const v={skillId:item.skillId,need:text(item.need,400),reason:text(item.reason,500),priority:item.priority,source:item.source};
  const key=JSON.stringify([v.skillId,v.need.toLowerCase(),v.source]);if(seen.has(key))fail();seen.add(key);return v;
 });
}
export function splitEvidence(raw,skills){
 const p=strictJson(raw);if(!p||typeof p!=='object'||Array.isArray(p)||!Object.hasOwn(p,'evidenceRequests'))fail();
 const {evidenceRequests,...rest}=p;return {raw:JSON.stringify(rest),requests:validateEvidenceRequests(evidenceRequests,skills)};
}
export function mergeEvidence(first,second){
 const items=new Map();for(const x of [...first,...second]){const key=JSON.stringify([x.skillId,x.need.toLowerCase(),x.source]);const prior=items.get(key);if(!prior||x.priority==='required')items.set(key,x)}return [...items.values()];
}
export function evidenceSummary(answer,requests){
 if(!requests.length)return answer;
 return answer+'\n\nEvidence requests:\n'+requests.map(r=>'- ['+r.priority+'; '+r.source+(r.skillId?'; '+r.skillId:'')+'] '+r.need+' — '+r.reason).join('\n');
}
