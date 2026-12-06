import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {validateArtifacts} from './artifacts.mjs';
export class StoreError extends Error{constructor(message,status=400){super(message);this.status=status}}
const bad=(message,status)=>{throw new StoreError(message,status)};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function id(v){if(typeof v!=='string'||!uuid.test(v))bad('Invalid record identifier');return v}
function rev(v){if(!Number.isSafeInteger(v)||v<1)bad('Invalid revision');return v}
function str(v,max,empty=false){if(typeof v!=='string'||v.length>max||(!empty&&!v.trim())||v.includes('\0'))bad('Invalid workspace text');return v.trim()}
function keys(v,expected){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==expected.length||expected.some(k=>!Object.hasOwn(v,k)))bad('Invalid workspace command')}
export class WorkspaceStore{
 constructor(path){
  this.db=new DatabaseSync(path);
  try{
   this.db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
   const version=this.db.prepare('PRAGMA user_version').get().user_version;
   if(version===0)this.tx(()=>this.db.exec(`
    CREATE TABLE organizations(id TEXT PRIMARY KEY,name TEXT NOT NULL,context TEXT NOT NULL,revision INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL) STRICT;
    CREATE TABLE artifacts(org_id TEXT NOT NULL REFERENCES organizations(id),id TEXT NOT NULL,officer_id TEXT NOT NULL,kind TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,status TEXT NOT NULL CHECK(status IN ('draft','principal-approved','rejected')),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,PRIMARY KEY(org_id,id)) STRICT;
    CREATE TABLE decision_events(org_id TEXT NOT NULL,artifact_id TEXT NOT NULL,revision INTEGER NOT NULL,action TEXT NOT NULL CHECK(action IN ('principal-approved','rejected')),at TEXT NOT NULL,PRIMARY KEY(org_id,artifact_id,revision),FOREIGN KEY(org_id,artifact_id) REFERENCES artifacts(org_id,id)) STRICT;
    PRAGMA user_version=1;`));
   else if(version!==1)bad('Unsupported workspace schema',500);
  }catch(e){this.db.close();throw e}
 }
 tx(fn){this.db.exec('BEGIN IMMEDIATE');try{const v=fn();this.db.exec('COMMIT');return v}catch(e){this.db.exec('ROLLBACK');throw e}}
 close(){this.db.close()}
 org(orgId){const row=this.db.prepare('SELECT id,name,context,revision FROM organizations WHERE id=?').get(id(orgId));if(!row)bad('Workspace not found',404);return {...row}}
 assertRevision(orgId,revision){const o=this.org(orgId);if(o.revision!==rev(revision))bad('Workspace changed; reopen before continuing',409);return o}
 list(){return this.db.prepare('SELECT id,name,revision FROM organizations ORDER BY name,id').all().map(x=>({...x}))}
 open(orgId){
  const organization=this.org(orgId);
  const artifacts=this.db.prepare('SELECT * FROM artifacts WHERE org_id=? ORDER BY created_at,id').all(organization.id).map(row=>({...JSON.parse(row.payload),organizationId:row.org_id,artifactId:row.id,officerId:row.officer_id,revision:row.revision,status:row.status,createdAt:row.created_at,updatedAt:row.updated_at}));
  const decisions=this.db.prepare('SELECT artifact_id AS artifactId,revision,action,at FROM decision_events WHERE org_id=? ORDER BY at,artifact_id,revision').all(organization.id).map(x=>({...x}));
  return {organization,artifacts,decisions};
 }
 create(name,context){name=str(name,100);context=str(context,12000,true);const orgId=randomUUID(),now=new Date().toISOString();this.db.prepare('INSERT INTO organizations VALUES(?,?,?,1,?,?)').run(orgId,name,context,now,now);return this.open(orgId)}
 update(orgId,revision,name,context){name=str(name,100);context=str(context,12000,true);return this.tx(()=>{const o=this.assertRevision(orgId,revision);this.db.prepare('UPDATE organizations SET name=?,context=?,revision=revision+1,updated_at=? WHERE id=?').run(name,context,new Date().toISOString(),o.id);return this.open(o.id)})}
 save(orgId,revision,items,officers){
  if(!Array.isArray(items)||items.length>15)bad('Invalid artifact batch');
  const prepared=items.map(item=>{
   const {artifactId,officerId,revision:ar,status,...proposal}=item;
   if(!officers.has(officerId)||ar!==1||status!=='draft')bad('Invalid draft attribution');
   return {artifactId:id(artifactId),officerId,proposal:validateArtifacts([proposal])[0]};
  });
  return this.tx(()=>{const o=this.assertRevision(orgId,revision),now=new Date().toISOString(),insert=this.db.prepare('INSERT INTO artifacts VALUES(?,?,?,?,?,1,\'draft\',?,?)');
   for(const a of prepared)insert.run(o.id,a.artifactId,a.officerId,a.proposal.type,JSON.stringify(a.proposal),now,now);
   return prepared.map(a=>({...a.proposal,organizationId:o.id,artifactId:a.artifactId,officerId:a.officerId,revision:1,status:'draft',createdAt:now,updatedAt:now}));
  })
 }
 decide(orgId,artifactId,revision,action){
  id(artifactId);rev(revision);if(!['principal-approved','rejected'].includes(action))bad('Invalid decision action');
  return this.tx(()=>{const o=this.org(orgId),row=this.db.prepare('SELECT kind,status,revision FROM artifacts WHERE org_id=? AND id=?').get(o.id,artifactId);
   if(!row)bad('Decision not found',404);
   if(row.kind!=='decision'||row.status!=='draft'||row.revision!==revision)bad('Decision no longer eligible; reopen workspace',409);
   const now=new Date().toISOString();
   this.db.prepare('UPDATE artifacts SET status=?,revision=revision+1,updated_at=? WHERE org_id=? AND id=?').run(action,now,o.id,artifactId);
   this.db.prepare('INSERT INTO decision_events VALUES(?,?,?,?,?)').run(o.id,artifactId,revision+1,action,now);return this.open(o.id);
  })
 }
 command(input){
  switch(input?.action){
   case 'list':keys(input,['action']);return {organizations:this.list()};
   case 'open':keys(input,['action','organizationId']);return this.open(input.organizationId);
   case 'create':keys(input,['action','name','context']);return this.create(input.name,input.context);
   case 'update':keys(input,['action','organizationId','revision','name','context']);return this.update(input.organizationId,input.revision,input.name,input.context);
   case 'decide':keys(input,['action','organizationId','artifactId','revision','decision']);return this.decide(input.organizationId,input.artifactId,input.revision,input.decision);
   default:bad('Unknown workspace command');
  }
 }
}
