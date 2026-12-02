/** Authorize private owner data using the existing website repository permissions. */
export async function authorizeOwner(request) {
  const origin=new URL(request.url).origin;
  if(request.method!=='GET'&&request.headers.get('Origin')!==origin)return {status:403,error:'The request origin could not be verified.'};
  const authorization=request.headers.get('Authorization')||'';
  if(!/^Bearer [A-Za-z0-9_]+$/.test(authorization))return {status:401,error:'Sign in to manage project drafts.'};
  try {
    const response=await fetch('https://api.github.com/repos/Barnadown2024/quanelectrical',{
      headers:{Accept:'application/vnd.github+json',Authorization:authorization,'User-Agent':'QuanElectrical-Owner','X-GitHub-Api-Version':'2022-11-28'},
      signal:AbortSignal.timeout(10000),cache:'no-store',
    });
    if(!response.ok)return {status:response.status===401?401:403,error:'This account cannot manage website drafts.'};
    const repo=await response.json();
    if(!repo.permissions?.push)return {status:403,error:'This account cannot manage website drafts.'};
    return null;
  }catch{return {status:503,error:'Sign-in could not be checked. Try again shortly.'}}
}
