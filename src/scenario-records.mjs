import {createHash} from 'node:crypto';
import {simulateCashflow} from './scenario-cashflow.mjs';

// Separate hypothetical records; no artifact, meeting or knowledge write path.
export const SCENARIO_SCHEMA_V7 = `
CREATE TABLE hypothetical_scenarios(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,start_month TEXT NOT NULL,context_revision INTEGER NOT NULL CHECK(context_revision>=1),payload TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
CREATE TABLE scenario_retrospectives(org_id TEXT NOT NULL,scenario_id TEXT NOT NULL,month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 60),revision INTEGER NOT NULL CHECK(revision BETWEEN 1 AND 100),context_revision INTEGER NOT NULL CHECK(context_revision>=1),actual_closing_cash INTEGER NOT NULL,source_id TEXT NOT NULL,source_revision INTEGER NOT NULL CHECK(source_revision>=1),source_digest TEXT NOT NULL,note TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(org_id,scenario_id,month,revision),FOREIGN KEY(org_id,scenario_id) REFERENCES hypothetical_scenarios(org_id,id),FOREIGN KEY(org_id,source_id) REFERENCES knowledge_documents(org_id,id)) STRICT;
PRAGMA user_version=7;`;
const MAX_SCENARIOS=200, MAX_RETROSPECTIVES=1000, MAX_ACTUAL=200_000_000_000_000;
const runId=/^hyp-run-[a-f0-9]{64}$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const exact=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const text=(v,max)=>typeof v==='string'&&!!v.trim()&&v.length<=max&&!v.includes('\0');
const monthParts=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v)&&integer(Number(v.slice(0,4)),1900,9994)?[Number(v.slice(0,4)),Number(v.slice(5,7))]:null;
const forecastId=(startMonth,result)=>'hyp-run-'+hash(['hypothetical-cashflow-calendar-v1',startMonth,result.scenarioId]);
const sourceDigest=r=>hash([r.id,r.revision,r.title,r.body]);
function bounds(startMonth,month){const [year,m]=monthParts(startMonth);return {period:new Date(Date.UTC(year,m-2+month,1)).toISOString().slice(0,7),end:Date.UTC(year,m-1+month,1)}}

// Constructed only by the local single-principal WorkspaceStore. The supplied
// rejection and clock functions are internal seams, never command parameters.
export class ScenarioRecords {
 constructor(store,reject,clock=()=>new Date()){this.store=store;this.db=store.db;this.reject=reject;this.clock=clock}
 now(){const d=this.clock();if(!(d instanceof Date)||!Number.isFinite(d.getTime()))this.reject('Invalid scenario clock',500);return d}
 calculate(input){
  const fields=['openingCash','monthlyReceipts','monthlyPayments'];
  if(!exact(input,['kind','months','assumptions','receiptDeclineBps','paymentIncreaseBps'])||!exact(input.assumptions,fields)||fields.some(k=>!exact(input.assumptions[k],['value','unit','provenance'])))this.reject('Invalid hypothetical scenario input');
  try{return simulateCashflow(input)}catch{this.reject('Invalid hypothetical cash-flow assumptions')}
 }
 decode(row){
  try{
   const stored=JSON.parse(row.payload),result=simulateCashflow(stored);
   if(!monthParts(row.start_month)||forecastId(row.start_month,result)!==row.id||JSON.stringify(result)!==row.payload)throw Error('Scenario content mismatch');
   return result;
  }catch{this.reject('Saved scenario failed integrity validation',500)}
 }
 row(orgId,id){
  if(typeof id!=='string'||!runId.test(id))this.reject('Invalid hypothetical record identifier');
  const row=this.db.prepare('SELECT * FROM hypothetical_scenarios WHERE org_id=? AND id=?').get(orgId,id);
  if(!row)this.reject('Scenario not found',404);
  return row;
 }
 create(orgId,contextRevision,startMonth,input){
  if(!monthParts(startMonth))this.reject('Expected scenario start month (YYYY-MM)');
  const result=this.calculate(input),id=forecastId(startMonth,result);
  return this.store.tx(()=>{
   const o=this.store.assertRevision(orgId,contextRevision);
   if(this.db.prepare('SELECT 1 FROM hypothetical_scenarios WHERE org_id=? AND id=?').get(o.id,id))this.reject('Scenario already exists',409);
   if(this.db.prepare('SELECT count(*) AS n FROM hypothetical_scenarios WHERE org_id=?').get(o.id).n>=MAX_SCENARIOS)this.reject('Scenario inventory limit reached',409);
   this.db.prepare('INSERT INTO hypothetical_scenarios VALUES(?,?,?,?,?,?)').run(o.id,id,startMonth,o.revision,JSON.stringify(result),this.now().toISOString());
   return this.get(o.id,id);
  });
 }
 list(orgId){
  const o=this.store.org(orgId);
  return this.db.prepare('SELECT * FROM hypothetical_scenarios WHERE org_id=? ORDER BY created_at,id').all(o.id).map(row=>{
   const r=this.decode(row);return {scenarioId:row.id,startMonth:row.start_month,contextRevision:row.context_revision,contextCurrent:row.context_revision===o.revision,createdAt:row.created_at,hypothetical:true,unit:r.unit,months:r.months,closingCash:r.closingCash,firstNegativeMonth:r.firstNegativeMonth};
  });
 }
 get(orgId,id){
  const o=this.store.org(orgId),row=this.row(o.id,id),result=this.decode(row);
  const retrospectives=this.db.prepare('SELECT * FROM scenario_retrospectives WHERE org_id=? AND scenario_id=? ORDER BY month,revision').all(o.id,id).map(r=>{
   const source=this.db.prepare('SELECT id,title,body,revision,active FROM knowledge_documents WHERE org_id=? AND id=?').get(o.id,r.source_id);
   const forecast=result.timeline[r.month-1]?.closingCash;
   if(!Number.isSafeInteger(forecast)||!integer(r.actual_closing_cash,-MAX_ACTUAL,MAX_ACTUAL))this.reject('Saved retrospective failed integrity validation',500);
   return {month:r.month,period:bounds(row.start_month,r.month).period,revision:r.revision,contextRevision:r.context_revision,contextCurrent:r.context_revision===o.revision,forecastClosingCash:forecast,actualClosingCash:r.actual_closing_cash,variance:r.actual_closing_cash-forecast,unit:'USD-cent',sourceRef:{kind:'document',sourceId:r.source_id,revision:r.source_revision},sourceDigest:r.source_digest,sourceCurrent:!!source&&source.active===1&&source.revision===r.source_revision&&sourceDigest(source)===r.source_digest,note:r.note,createdAt:r.created_at,evidenceStatus:'principal-attested-unverified'};
  });
  return {scenarioId:id,organizationId:o.id,startMonth:row.start_month,contextRevision:row.context_revision,contextCurrent:row.context_revision===o.revision,createdAt:row.created_at,result,retrospectives};
 }
 retrospect(orgId,contextRevision,id,month,expectedRevision,actualClosingCash,unit,sourceRef,note,confirmation){
  if(confirmation!==id||unit!=='USD-cent'||!integer(month,1,60)||!integer(expectedRevision,0,99)||!integer(actualClosingCash,-MAX_ACTUAL,MAX_ACTUAL)||!text(note,1000)||!exact(sourceRef,['kind','sourceId','revision'])||sourceRef.kind!=='document'||typeof sourceRef.sourceId!=='string'||!uuid.test(sourceRef.sourceId)||!integer(sourceRef.revision,1,Number.MAX_SAFE_INTEGER))this.reject('Explicit scenario confirmation, actual amount, note and source revision required');
  return this.store.tx(()=>{
   const o=this.store.assertRevision(orgId,contextRevision),row=this.row(o.id,id),result=this.decode(row),now=this.now();
   if(month>result.months)this.reject('Month outside forecast horizon');
   const period=bounds(row.start_month,month),created=Date.parse(row.created_at);
   if(!Number.isFinite(created)||created>=period.end||now.getTime()<period.end)this.reject('Retrospective requires a forecast recorded before the completed period ended',409);
   const source=this.db.prepare('SELECT id,title,body,revision,active FROM knowledge_documents WHERE org_id=? AND id=? AND revision=? AND active=1').get(o.id,sourceRef.sourceId,sourceRef.revision);
   if(!source)this.reject('Actual evidence source missing, revoked or changed',409);
   const previous=this.db.prepare('SELECT max(revision) AS revision FROM scenario_retrospectives WHERE org_id=? AND scenario_id=? AND month=?').get(o.id,id,month).revision??0;
   if(previous!==expectedRevision)this.reject('Retrospective changed; reopen before appending',409);
   if(this.db.prepare('SELECT count(*) AS n FROM scenario_retrospectives WHERE org_id=?').get(o.id).n>=MAX_RETROSPECTIVES)this.reject('Retrospective inventory limit reached',409);
   this.db.prepare('INSERT INTO scenario_retrospectives VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(o.id,id,month,previous+1,o.revision,actualClosingCash,source.id,source.revision,sourceDigest(source),note.trim(),now.toISOString());
   return this.get(o.id,id);
  });
 }
}
