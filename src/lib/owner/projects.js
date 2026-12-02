import { load, dump } from 'js-yaml';

export const REPOSITORY = 'Barnadown2024/quanelectrical';
export const BRANCH = 'main';
const ROOT = 'src/content/projects/';
const text = (value) => typeof value === 'string' ? value : '';

export function parseProject(filename, sha, raw) {
  const match = raw.match(/^---\s*\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/);
  if (!match) throw new Error(`The project ${filename} has invalid metadata.`);
  const data = load(match[1]) || {};
  const photos = Array.isArray(data.gallery) ? data.gallery.map(p => ({ src:text(p.src), caption:text(p.caption), alt:text(p.alt)||text(p.caption) })) : [];
  if (!Array.isArray(data.gallery)) {
    if (data.afterImage) photos.push({src:data.afterImage,caption:'After',alt:`${data.title} — after`});
    if (data.beforeImage) photos.push({src:data.beforeImage,caption:'Before',alt:`${data.title} — before`});
  }
  return {
    id:filename.replace(/\.md$/, ''), title:text(data.title), location:text(data.location),
    description:match[2].trim() || text(data.solution), category:text(data.category)||'Other',
    date: data.date instanceof Date ? data.date.toISOString().slice(0,10) : text(data.date),
    status:data.status==='draft'?'draft':'published', featured:data.featured===true,
    photos, tags:Array.isArray(data.tags)?data.tags:[], sourcePath:ROOT+filename, sourceSha:sha,
    metadata:data, updatedAt:text(data.updatedAt),
  };
}

export function validateProject(project) {
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(project.id)) throw new Error('Invalid project identifier.');
  if (!text(project.title).trim() || project.title.length > 100) throw new Error('Add a project title of up to 100 characters.');
  if (!['draft','published'].includes(project.status)) throw new Error('Invalid project status.');
  if (text(project.description).length > 10000 || text(project.location).length > 150) throw new Error('The project text is too long.');
  if (!Array.isArray(project.photos) || project.photos.length > 12) throw new Error('Choose up to 12 project photos.');
  if (project.status==='published' && (!text(project.description).trim() || !project.photos.length)) throw new Error('Add a description and at least one photo before publishing.');
  for (const photo of project.photos) {
    const src=text(photo.src);
    let remote=false,local=false;
    try{const parsed=new URL(src);remote=parsed.protocol==='https:'&&!parsed.username&&!parsed.password&&!/[<>\"'`\s]/.test(src)}catch{}
    try{const decoded=decodeURIComponent(src);local=/^\/uploads\/[a-zA-Z0-9_./%-]+$/.test(src)&&!decoded.includes('..')&&!decoded.includes('\\')}catch{}
    const allowed=local||remote||/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(src);
    if (!allowed || src.length>3000000) throw new Error('A project photo is invalid or too large.');
    if (photo.privatePath) throw new Error('Load draft photos from private server storage before publishing.');
    if (text(photo.caption).length>300 || text(photo.alt).length>300) throw new Error('Keep photo captions below 300 characters.');
  }
}

export function serializeProject(project) {
  validateProject(project);
  const metadata={...project.metadata,title:project.title.trim(),location:project.location||'',category:project.category||'Other',status:project.status,descriptionFormat:'plain',featured:!!project.featured,tags:project.tags||[],...(project.updatedAt?{updatedAt:project.updatedAt}:{}),gallery:project.photos.map(p=>({src:p.src,caption:p.caption||'',alt:p.alt||p.caption||project.title}))};
  if (project.date) metadata.date=project.date; else delete metadata.date;
  delete metadata.solution;
  const body=text(project.description).trim();
  return `---\n${dump(metadata,{lineWidth:100,noRefs:true,quotingType:'"'})}---\n\n${body}\n`;
}

export function githubClient(token, { repository=REPOSITORY, fetcher=fetch }={}) {
  return async (path,options={})=>{
    const response=await fetcher(`https://api.github.com/repos/${repository}${path}`,{
      method:options.method||'GET',
      headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28',...(options.body?{'Content-Type':'application/json'}:{})},
      ...(options.body?{body:JSON.stringify(options.body)}:{}),
      cache:'no-store',signal:AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const error=new Error(response.status===401?'Your sign-in expired. Sign in again.':response.status===403?'This GitHub account cannot update the website.':response.status===409||response.status===422?'The website changed while saving. Reload projects and try again.':`GitHub could not complete this request (${response.status}). Please try again.`);
      error.status=response.status;throw error;
    }
    return response.json();
  };
}

export function decodeContent(encoded) {
  const bytes=Uint8Array.from(atob(encoded.replace(/\s/g,'')), c=>c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export async function listProjects(api) {
  const files=await api(`/contents/${ROOT.slice(0,-1)}?ref=${BRANCH}`);
  if (!Array.isArray(files)) throw new Error('The projects folder could not be loaded.');
  return Promise.all(files.filter(f=>f.type==='file'&&f.name.endsWith('.md')).map(async file=>{
    const data=await api(`/contents/${ROOT}${encodeURIComponent(file.name)}?ref=${BRANCH}`);
    return parseProject(file.name,data.sha,decodeContent(data.content));
  }));
}

export async function saveProject(api, project, { randomId=()=>crypto.randomUUID() }={}) {
  validateProject(project);
  if(project.status!=='published')throw new Error('Unpublished drafts must be saved in private server storage.');
  const path=ROOT+project.id+'.md';
  if (project.sourcePath && project.sourcePath!==path) throw new Error('The original project path must be preserved.');
  const head=await api(`/git/ref/heads/${BRANCH}`);
  let current;
  try {current=await api(`/contents/${path}?ref=${head.object.sha}`)} catch(error) {if(error.status!==404)throw error}
  if (current?.sha !== project.sourceSha) throw new Error('This project has changed since you opened it. Reload projects before saving.');
  const commit=await api(`/git/commits/${head.object.sha}`);
  const photos=[];const tree=[];
  for (const photo of project.photos) {
    const data=photo.src.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
    if (!data) {photos.push({...photo});continue}
    const ext=data[1]==='jpeg'?'jpg':data[1];
    const name=randomId()+'.'+ext;
    const imagePath=`public/uploads/projects/${project.id}/${name}`;
    const blob=await api('/git/blobs',{method:'POST',body:{content:data[2],encoding:'base64'}});
    tree.push({path:imagePath,mode:'100644',type:'blob',sha:blob.sha});
    photos.push({...photo,src:`/uploads/projects/${project.id}/${name}`});
  }
  const saved={...project,photos,updatedAt:new Date().toISOString()};
  const content=serializeProject(saved);
  const bytes=new TextEncoder().encode(content);
  const header=new TextEncoder().encode(`blob ${bytes.length}\0`);
  const input=new Uint8Array(header.length+bytes.length);input.set(header);input.set(bytes,header.length);
  const sourceSha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1',input)),value=>value.toString(16).padStart(2,'0')).join('');
  tree.push({path,mode:'100644',type:'blob',content});
  const newTree=await api('/git/trees',{method:'POST',body:{base_tree:commit.tree.sha,tree}});
  const newCommit=await api('/git/commits',{method:'POST',body:{message:`${project.status==='draft'?'Save draft':'Publish project'}: ${project.title}`,tree:newTree.sha,parents:[head.object.sha]}});
  await api(`/git/refs/heads/${BRANCH}`,{method:'PATCH',body:{sha:newCommit.sha,force:false}});
  return {project:{...saved,sourcePath:path,sourceSha},commit:newCommit.sha};
}
