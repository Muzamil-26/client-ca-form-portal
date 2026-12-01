import React, { useEffect, useState } from 'react';
import { api, downloadXml, getUser, setSession, clearSession } from './api.js';

const CURRENCIES=['INR','EUR','USD','AED','SGD','GBP','AUD','CAD','JPY','CHF'];
const STATUSES=['Submitted','Sent to Client','Approved','Uploaded','Fully Complete','Returned'];
const canXml = s => ['Approved','Uploaded','Fully Complete'].includes(s);

function Login({onLogin}){
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [err,setErr]=useState('');
  async function submit(e){ e.preventDefault(); setErr(''); try{ const r=await api('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})}); setSession(r.token,r.user); onLogin(r.user); }catch(x){ setErr(x.message); } }
  return (<div className="center"><form className="card login" onSubmit={submit}>
    <h1>Client-CA Form Portal</h1>
    <p className="muted">Send Form A, let your CA firm fill it, approve it, and download the XML for the Income Tax portal. This portal never logs in to the Income Tax portal — each side uploads its own XML file by hand.</p>
    {err && <div className="error">{err}</div>}
    <label>Email<input value={email} onChange={e=>setEmail(e.target.value)} required /></label>
    <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label>
    <button className="primary">Sign in</button>
    <div className="demo"><strong>Demo accounts</strong><br/>CA: ca@firm.example / CaFirm@123<br/>Clients: germany@, uae@, singapore@, india@example.com / Client@123</div>
  </form></div>);
}

function CreateForm({user,onCreated}){
  const [f,setF]=useState({clientName:user.name,email:user.email,phone:'',pan:'',country:user.country||'',timezone:user.timezone||'',currency:user.currency||'INR',assessmentYear:'2026-27',financialYear:'2025-26'});
  const [err,setErr]=useState('');
  const set=(k,v)=>setF({...f,[k]:v});
  async function submit(e){ e.preventDefault(); setErr(''); try{ await api('/api/submissions',{method:'POST',body:JSON.stringify(f)}); onCreated(); }catch(x){ setErr(x.message); } }
  return (<form className="card" onSubmit={submit}><h3>New Form A submission</h3>{err&&<div className="error">{err}</div>}
    <div className="grid">
      <label>Client name<input value={f.clientName} onChange={e=>set('clientName',e.target.value)} required/></label>
      <label>Email<input value={f.email} onChange={e=>set('email',e.target.value)} required/></label>
      <label>Phone<input value={f.phone} onChange={e=>set('phone',e.target.value)}/></label>
      <label>PAN (optional)<input value={f.pan} onChange={e=>set('pan',e.target.value)} placeholder="ABCDE1234F"/></label>
      <label>Country<input value={f.country} onChange={e=>set('country',e.target.value)}/></label>
      <label>Timezone<input value={f.timezone} onChange={e=>set('timezone',e.target.value)} placeholder="Europe/Berlin"/></label>
      <label>Currency<select value={f.currency} onChange={e=>set('currency',e.target.value)}>{CURRENCIES.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>Assessment year<input value={f.assessmentYear} onChange={e=>set('assessmentYear',e.target.value)} required/></label>
      <label>Financial year<input value={f.financialYear} onChange={e=>set('financialYear',e.target.value)} required/></label>
    </div><button className="primary">Submit Form A</button></form>);
}

function Detail({user,sub,reload}){
  const [fill,setFill]=useState({incomeSalary:sub.incomeSalary||'',incomeBusiness:sub.incomeBusiness||'',incomeOther:sub.incomeOther||'',deductions:sub.deductions||'',tdsPaid:sub.tdsPaid||'',taxPayable:sub.taxPayable||'',notes:sub.notes||''});
  const [reason,setReason]=useState(''); const [err,setErr]=useState(''); const [msg,setMsg]=useState('');
  const act=async(fn,ok)=>{ setErr(''); setMsg(''); try{ await fn(); setMsg(ok); reload(); }catch(x){ setErr(x.message); } };
  const set=(k,v)=>setFill({...fill,[k]:v});
  return (<div className="card"><h3>{sub.clientName} — {sub.assessmentYear}</h3>
    <span className="badge">{sub.status}</span>
    <p className="muted">{sub.country} · {sub.timezone} · {sub.currency} · {sub.email} {sub.pan?`· PAN ${sub.pan}`:''}</p>
    {sub.returnReason && <p className="error">Returned: {sub.returnReason}</p>}
    {err&&<div className="error">{err}</div>}{msg&&<div className="ok">{msg}</div>}
    <div className="grid">{['incomeSalary','incomeBusiness','incomeOther','deductions','tdsPaid','taxPayable'].map(k=>(
      user.role==='ca' && ['Submitted','Returned'].includes(sub.status)
        ? <label key={k}>{k}<input value={fill[k]} onChange={e=>set(k,e.target.value)}/></label>
        : <div key={k} className="field"><span>{k}</span><strong>{String(sub[k]??'')}</strong></div>))}
      {user.role==='ca' && ['Submitted','Returned'].includes(sub.status)
        ? <label>Notes<input value={fill.notes} onChange={e=>set('notes',e.target.value)}/></label>
        : <div className="field"><span>Notes</span><strong>{sub.notes||''}</strong></div>}
    </div>
    <div className="row">
      {user.role==='ca' && ['Submitted','Returned'].includes(sub.status) && <button className="primary" onClick={()=>act(()=>api(`/api/submissions/${sub.id}/fill`,{method:'PUT',body:JSON.stringify(fill)}),'Sent to client')}>Fill and send to client</button>}
      {user.role==='client' && sub.status==='Sent to Client' && <>
        <button className="primary" onClick={()=>act(()=>api(`/api/submissions/${sub.id}/approve`,{method:'POST',body:'{}'}),'Approved. Data is now locked.')}>Approve</button>
        <input placeholder="Reason for return" value={reason} onChange={e=>setReason(e.target.value)}/>
        <button onClick={()=>act(()=>api(`/api/submissions/${sub.id}/return`,{method:'POST',body:JSON.stringify({reason})} ),'Returned for correction')}>Return for correction</button></>}
      {canXml(sub.status) && user.role==='client' && <button onClick={()=>act(()=>downloadXml(sub.id,'form-a'),'Form A XML downloaded')}>Download Form A XML</button>}
      {canXml(sub.status) && user.role==='ca' && <button onClick={()=>act(()=>downloadXml(sub.id,'form-b'),'Form B XML downloaded')}>Download Form B XML</button>}
      {canXml(sub.status) && user.role==='client' && !sub.uploadedFormA && <button onClick={()=>act(()=>api(`/api/submissions/${sub.id}/mark-uploaded`,{method:'POST',body:JSON.stringify({form:'A'})}),'Form A marked uploaded')}>Mark Form A uploaded</button>}
      {canXml(sub.status) && user.role==='ca' && !sub.uploadedFormB && <button onClick={()=>act(()=>api(`/api/submissions/${sub.id}/mark-uploaded`,{method:'POST',body:JSON.stringify({form:'B'})}),'Form B marked uploaded')}>Mark Form B uploaded</button>}
    </div>
    <p className="muted">Form A uploaded: {sub.uploadedFormA?'Yes':'No'} · Form B uploaded: {sub.uploadedFormB?'Yes':'No'}</p>
    <h4>Status history</h4>
    <ul className="timeline">{(sub.history||[]).map((h,i)=><li key={i}><strong>{h.action}</strong> — {h.name} ({h.role}) · {new Date(h.timestamp).toLocaleString()} {h.comment?`· ${h.comment}`:''}</li>)}</ul>
  </div>);
}

function Dashboard({user,onLogout}){
  const [list,setList]=useState([]); const [selected,setSelected]=useState(null); const [filter,setFilter]=useState(''); const [err,setErr]=useState('');
  async function load(){ try{ const data=await api('/api/submissions'+(filter?`?status=${encodeURIComponent(filter)}`:'')); setList(data); if(selected){ const fresh=data.find(s=>s.id===selected.id); if(fresh) setSelected(fresh); } }catch(x){ setErr(x.message); } }
  useEffect(()=>{ load(); },[filter]);
  return (<div className="page"><header><div><h1>{user.role==='ca'?'CA Firm Dashboard':'Client Dashboard'}</h1><p className="muted">{user.name} · {user.email} · {user.country} · {user.timezone} · {user.currency}</p></div><button onClick={onLogout}>Sign out</button></header>
    <p className="muted">This portal never logs in to the Income Tax portal. After approval, download your XML and upload it yourself, then mark it as uploaded here.</p>
    {err&&<div className="error">{err}</div>}
    {user.role==='client' && <CreateForm user={user} onCreated={load}/>}
    <div className="card"><div className="row"><h3>{user.role==='ca'?'All submissions':'My submissions'}</h3>
      <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All statuses</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>
      <button onClick={load}>Refresh</button></div>
      {list.length===0 && <p className="muted">No submissions yet.</p>}
      {list.map(s=><div key={s.id} className="listrow" onClick={()=>setSelected(s)}><span>{s.clientName} — {s.assessmentYear} ({s.country}, {s.currency})</span><span className="badge">{s.status}</span></div>)}
    </div>
    {selected && <Detail user={user} sub={selected} reload={load}/>}
  </div>);
}

export default function App(){
  const [user,setUser]=useState(getUser());
  if(!user) return <Login onLogin={setUser}/>;
  return <Dashboard user={user} onLogout={()=>{ clearSession(); setUser(null); }}/>;
}
