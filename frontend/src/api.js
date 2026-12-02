const API = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000' : '');
export function getToken(){ return localStorage.getItem('token'); }
export function setSession(token,user){ localStorage.setItem('token',token); localStorage.setItem('user',JSON.stringify(user)); }
export function clearSession(){ localStorage.removeItem('token'); localStorage.removeItem('user'); }
export function getUser(){ try{ return JSON.parse(localStorage.getItem('user')); }catch{ return null; } }
export async function api(path, opts={}){
  const res = await fetch(API+path,{...opts, headers:{'Content-Type':'application/json', ...(getToken()?{Authorization:'Bearer '+getToken()}:{}) , ...(opts.headers||{})}});
  const data = await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||('Request failed: '+res.status));
  return data;
}
export async function downloadXml(id, kind){
  const res = await fetch(`${API}/api/submissions/${id}/xml/${kind}`, {headers:{Authorization:'Bearer '+getToken()}});
  if(!res.ok){ const d=await res.json().catch(()=>({})); throw new Error(d.error||'Download failed'); }
  const blob = await res.blob(); const url = URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=`${kind}-${id}.xml`; a.click(); URL.revokeObjectURL(url);
}
export { API };
