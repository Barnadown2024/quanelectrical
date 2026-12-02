import {authorizeOwner} from '../../../src/lib/server/owner-auth.js';
import {validateProject} from '../../../src/lib/owner/projects.js';
const headers={'Content-Type':'application/json;charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(data,status=200)=>Response.json(data,{status,headers});
async function allowed(request,env){const error=await authorizeOwner(request);if(error)return json({error:error.error},error.status);if(!env.DB)return json({error:'Private draft storage is not configured.'},503);return null}
function cleanProject(p){
  const project={id:p.id,title:p.title,location:p.location||'',category:p.category||'Other',description:p.description||'',date:p.date||'',status:'draft',featured:!!p.featured,tags:Array.isArray(p.tags)?p.tags:[],photos:(p.photos||[]).map(photo=>({src:photo.src,caption:photo.caption||'',alt:photo.alt||photo.caption||''})),...(p.sourcePath?{sourcePath:p.sourcePath}:{}),...(p.sourceSha?{sourceSha:p.sourceSha}:{}),metadata:p.metadata||{},thumbnail:typeof p.thumbnail==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.thumbnail)&&p.thumbnail.length<60000?p.thumbnail:''};
  validateProject(project);
  for(const photo of project.photos)if(photo.src.length>1800000)throw new Error('A photo is too large for draft storage. Choose a smaller image.');
  if(JSON.stringify({...project,photos:[]}).length>100000)throw new Error('Project metadata is too large.');
  return project;
}
export async function onRequestGet({request,env}) {
  const denied=await allowed(request,env);if(denied)return denied;
  try {
    const id=new URL(request.url).searchParams.get('id');
    const result=id?await env.DB.prepare('SELECT id, revision, data FROM owner_drafts WHERE id = ?').bind(id).all():await env.DB.prepare('SELECT id, revision, data FROM owner_drafts ORDER BY updated_at DESC').all();
    const projects=await Promise.all(result.results.map(async row=>{
      const p=JSON.parse(row.data);if(!id)return {...p,draftRevision:row.revision};const photos=await env.DB.prepare('SELECT position, data FROM owner_draft_photos WHERE draft_id = ? AND revision = ?').bind(row.id,row.revision).all();
      for(const photo of photos.results)if(p.photos[photo.position])p.photos[photo.position].src=photo.data;
      return {...p,draftRevision:row.revision};
    }));
    return id?(projects[0]?json({project:projects[0]}):json({error:'This draft no longer exists.'},404)):json({projects});
  }catch{return json({error:'Drafts could not be loaded. Please try again.'},503)}
}
export async function onRequestPost({request,env}) {
  const denied=await allowed(request,env);if(denied)return denied;
  let input,project;
  try {const raw=await request.text();if(raw.length>22000000)return json({error:'This upload is too large.'},413);input=JSON.parse(raw);project=cleanProject(input.project)}catch(error){return json({error:error.message||'The draft is invalid.'},400)}
  const expected=input.expectedRevision||null;
  if(expected&&(typeof expected!=='string'||expected.length>100))return json({error:'Invalid draft revision.'},400);
  const revision=crypto.randomUUID(),now=new Date().toISOString();
  const metadata={...project,photos:project.photos.map(p=>({...p,src:p.src.startsWith('data:')?'':p.src}))};
  const statements=project.photos.flatMap((photo,position)=>photo.src.startsWith('data:')?[env.DB.prepare('INSERT INTO owner_draft_photos (draft_id, revision, position, data, created_at) VALUES (?, ?, ?, ?, ?)').bind(project.id,revision,position,photo.src,now)]:[]);
  statements.push(expected?
    env.DB.prepare('UPDATE owner_drafts SET revision = ?, data = ?, updated_at = ? WHERE id = ? AND revision = ?').bind(revision,JSON.stringify(metadata),now,project.id,expected):
    env.DB.prepare('INSERT INTO owner_drafts (id, revision, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING').bind(project.id,revision,JSON.stringify(metadata),now));
  try {
    const results=await env.DB.batch(statements);
    if(!results.at(-1).meta.changes){await env.DB.prepare('DELETE FROM owner_draft_photos WHERE draft_id = ? AND revision = ?').bind(project.id,revision).run();return json({error:'This draft has changed in another session. Reload projects before saving.'},409)}
    // Remove only old unreferenced snapshots; never race a current save or publish.
    const cutoff=new Date(Date.now()-7*86400000).toISOString();
    await env.DB.prepare('DELETE FROM owner_draft_photos WHERE created_at < ? AND NOT EXISTS (SELECT 1 FROM owner_drafts WHERE owner_drafts.id = owner_draft_photos.draft_id AND owner_drafts.revision = owner_draft_photos.revision)').bind(cutoff).run();
    return json({project:{...project,draftRevision:revision}});
  }catch{return json({error:'The draft could not be saved. Your open editor has not been cleared.'},503)}
}
export async function onRequestDelete({request,env}) {
  const denied=await allowed(request,env);if(denied)return denied;
  const id=new URL(request.url).searchParams.get('id');const revision=request.headers.get('X-Draft-Revision');
  if(!id||!revision)return json({error:'The draft identifier and revision are required.'},400);
  try {
    const removed=await env.DB.prepare('DELETE FROM owner_drafts WHERE id = ? AND revision = ?').bind(id,revision).run();
    if(!removed.meta.changes)return json({error:'A newer draft exists and has been preserved.'},409);
    await env.DB.prepare('DELETE FROM owner_draft_photos WHERE draft_id = ? AND revision = ?').bind(id,revision).run();
    return json({deleted:true});
  }catch{return json({error:'The draft could not be removed.'},503)}
}
