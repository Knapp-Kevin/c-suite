import {createHash} from 'node:crypto';
// Fixed table order: children before parents. No caller-supplied SQL.
export const scopeTablesV4=[
 ['meeting_turns','meeting_id,ordinal'],['document_revisions','artifact_id,revision'],
 ['decision_supersessions','prior_id'],['decision_events','artifact_id,revision'],
 ['artifacts','id'],['meeting_sessions','id'],['knowledge_documents','id'],['organizations','id']
];
export const scopeTablesV5=[['evidence_dispositions','requirement_id,revision'],['evidence_requirements','id'],...scopeTablesV4];
export const scopeTablesV6=[['knowledge_revisions','source_id,revision'],...scopeTablesV5];
export const scopeTablesV7=[['scenario_retrospectives','scenario_id,month,revision'],['hypothetical_scenarios','id'],...scopeTablesV6];
export const scopeTables=[['decision_followups','artifact_id,revision'],...scopeTablesV7];
function scopedTables(db){return db.prepare('PRAGMA user_version').get().user_version===7?scopeTablesV7:scopeTables}
export function scopeSnapshot(db,orgId){
 const hash=createHash('sha256'),counts={};hash.update(JSON.stringify(['workspace-deletion-v1',orgId]));
 for(const [table,order] of scopedTables(db)){
  const key=table==='organizations'?'id':'org_id';let count=0;
  hash.update(JSON.stringify(table));
  for(const row of db.prepare('SELECT * FROM '+table+' WHERE '+key+'=? ORDER BY '+order).iterate(orgId)){
   hash.update(JSON.stringify(row)+'\n');count++;
  }
  counts[table]=count;
 }
 return {counts,digest:hash.digest('hex')};
}
export function removeScope(db,orgId){
 for(const [table] of scopedTables(db)){
  const key=table==='organizations'?'id':'org_id';
  db.prepare('DELETE FROM '+table+' WHERE '+key+'=?').run(orgId);
 }
}
