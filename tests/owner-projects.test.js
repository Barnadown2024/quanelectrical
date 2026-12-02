import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProject, serializeProject, validateProject, saveProject } from '../src/lib/owner/projects.js';

test('existing multiline YAML and Markdown round trip without dropping the article body', () => {
  const project=parseProject('period-home.md','sha-before','---\ntitle: Period home\nlocation: Kilkenny\ntags: [rewire, domestic]\nafterImage: /uploads/period.jpg\n---\n\nFirst paragraph.\n\nSecond paragraph.');
  assert.equal(project.description,'First paragraph.\n\nSecond paragraph.');
  assert.equal(project.status,'published');
  project.description='Updated lighting and sockets.';
  const result=parseProject('period-home.md','sha-after',serializeProject(project));
  assert.equal(result.description,'Updated lighting and sockets.');
  assert.deepEqual(result.tags,['rewire','domestic']);
});

test('project validation rejects traversal, unsafe photo schemes and published projects without photos', () => {
  const good={id:'kitchen-lighting',title:'Kitchen',description:'New lights',status:'published',photos:[{src:'/uploads/kitchen.jpg',caption:'Finished lighting'}]};
  assert.doesNotThrow(()=>validateProject(good));
  assert.throws(()=>validateProject({...good,id:'../settings'}),/project/i);
  assert.throws(()=>validateProject({...good,photos:[{src:'javascript:alert(1)'}]}),/photo/i);
  assert.throws(()=>validateProject({...good,photos:[]}),/photo/i);
  assert.doesNotThrow(()=>validateProject({...good,status:'draft',photos:[]}));
});

test('photo URLs cannot break out of HTML or JSON-LD script attributes',()=>{
 const p={id:'url-check',title:'Photo',description:'Text',status:'published',photos:[{src:'https://example.com/</script><script>alert(1)</script>'}]};
 assert.throws(()=>validateProject(p),/photo/i);
});

test('a newer remote project is never overwritten by an older editor session', async () => {
  const project={id:'kitchen',title:'Kitchen',description:'New lights',status:'published',photos:[{src:'/uploads/kitchen.jpg'}],sourcePath:'src/content/projects/kitchen.md',sourceSha:'old-sha'};
  const requests=[];
  const api=async(path,options={})=>{requests.push([path,options.method||'GET']); if(path==='/git/ref/heads/main')return {object:{sha:'head-sha'}};if(path.startsWith('/contents/'))return {sha:'new-sha'};throw new Error('Unexpected request')};
  await assert.rejects(saveProject(api,project),/changed|reload/i);
  assert.deepEqual(requests,[['/git/ref/heads/main','GET'],['/contents/src/content/projects/kitchen.md?ref=head-sha','GET']]);
});

test('saving a project preserves the base tree and advances the branch without force', async () => {
  const project={id:'kitchen',title:'Kitchen',description:'New lights',status:'published',photos:[{src:'/uploads/kitchen.jpg',caption:'Finished'}],sourcePath:'src/content/projects/kitchen.md',sourceSha:'old-sha'};
  let treeBody,refBody;
  const api=async(path,options={})=>{
    if(path.startsWith('/contents/'))return {sha:'old-sha'};
    if(path==='/git/ref/heads/main')return {object:{sha:'head-sha'}};
    if(path==='/git/commits/head-sha')return {tree:{sha:'base-tree'}};
    if(path==='/git/trees'){treeBody=options.body;return {sha:'new-tree'}};
    if(path==='/git/commits')return {sha:'new-commit'};
    if(path==='/git/refs/heads/main'){refBody=options.body;return {object:{sha:'new-commit'}}};
    throw new Error('Unexpected request: '+path);
  };
  const saved=await saveProject(api,project);
  assert.equal(treeBody.base_tree,'base-tree');
  assert.equal(treeBody.tree[0].path,'src/content/projects/kitchen.md');
  assert.ok(treeBody.tree[0].content.includes('New lights'));
  assert.deepEqual(refBody,{sha:'new-commit',force:false});
  assert.equal(saved.commit,'new-commit');
});

test('GitHub persistence rejects unpublished drafts before making any request',async()=>{
 let calls=0;await assert.rejects(saveProject(async()=>{calls++},{id:'draft',title:'Private',description:'Private',status:'draft',photos:[]}),/private server storage/);assert.equal(calls,0);
});

test('removing all draft gallery photos does not resurrect legacy before and after images',()=>{
  const p=parseProject('empty-gallery.md','sha','---\ntitle: Empty draft\nstatus: draft\ngallery: []\nafterImage: /uploads/old.jpg\n---\n\nWork in progress.');
  assert.equal(p.photos.length,0);
});

test('publishing uploaded private-draft data creates a new public image only during publication',async()=>{
 const p={id:'private-draft',title:'Private draft',description:'Ready',status:'published',photos:[{src:'data:image/jpeg;base64,aGVsbG8='}]};let entries;
 const api=async(path,options={})=>{
  if(path==='/git/ref/heads/main')return {object:{sha:'head'}};
  if(path.startsWith('/contents/')){const error=new Error('not found');error.status=404;throw error}
  if(path==='/git/commits/head')return {tree:{sha:'base'}};
  if(path==='/git/blobs')return {sha:'image-blob'};
  if(path==='/git/trees'){entries=options.body.tree;return {sha:'tree'}};
  if(path==='/git/commits')return {sha:'commit'};
  if(path==='/git/refs/heads/main')return {};
  throw new Error(path);
 };
 const result=await saveProject(api,p,{randomId:()=> 'photo-id'});
 assert.ok(entries.some(e=>e.path==='public/uploads/projects/private-draft/photo-id.jpg'&&e.sha==='image-blob'));
 assert.equal(result.project.photos[0].src,'/uploads/projects/private-draft/photo-id.jpg');
 assert.match(result.project.sourceSha,/^[a-f0-9]{40}$/);
});
