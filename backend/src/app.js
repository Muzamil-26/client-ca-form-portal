const fs=require('fs'); const path=require('path');
const express=require('express'); const cors=require('cors'); const jwt=require('jsonwebtoken'); const bcrypt=require('bcryptjs');
const {generateFormAXml,generateFormBXml}=require('./xml');
const st=require('./status'); const v=require('./validation'); const {historyEntry}=require('./seed');
const SECRET=process.env.JWT_SECRET||'dev-secret-change-me';
function createApp(store,opts={}){
  const app=express(); app.use(cors()); app.use(express.json());
  app.get('/api/health',(req,res)=>res.json({ok:true,service:'client-ca-form-portal'}));
  function auth(req,res,next){
    const h=req.headers.authorization||''; const token=h.startsWith('Bearer ')?h.slice(7):null;
    if(!token) return res.status(401).json({error:'Authentication required'});
    try{ const p=jwt.verify(token,SECRET); const user=store.findUserById(p.sub); if(!user) return res.status(401).json({error:'Invalid token'}); req.user=user; next(); }
    catch{ return res.status(401).json({error:'Invalid or expired token'}); }
  }
  const pub=u=>({id:u.id,role:u.role,name:u.name,email:u.email,country:u.country,timezone:u.timezone,currency:u.currency});
  app.post('/api/auth/login',(req,res)=>{
    const {email,password}=req.body||{};
    if(!email||!password) return res.status(400).json({error:'Email and password are required'});
    const user=store.findUserByEmail(email);
    if(!user||!bcrypt.compareSync(password,user.passwordHash)) return res.status(401).json({error:'Invalid email or password'});
    const token=jwt.sign({sub:user.id,role:user.role},SECRET,{expiresIn:'8h'});
    res.json({token,user:pub(user)});
  });
  app.get('/api/auth/me',auth,(req,res)=>res.json({user:pub(req.user)}));
  function getAccessible(req,res){
    const sub=store.getSubmission(req.params.id);
    if(!sub) { res.status(404).json({error:'Submission not found'}); return null; }
    if(req.user.role==='client' && sub.clientId!==req.user.id){ res.status(404).json({error:'Submission not found'}); return null; }
    return sub;
  }
  function touch(sub,user,action,comment){ sub.history.push(historyEntry(user,action,comment)); sub.updatedAt=new Date().toISOString(); store.updateSubmission(sub); }
  app.post('/api/submissions',auth,(req,res)=>{
    if(req.user.role!=='client') return res.status(403).json({error:'Only clients can create submissions'});
    const b=req.body||{};
    const data={clientName:b.clientName||req.user.name,email:b.email||req.user.email,phone:b.phone||'',pan:b.pan||'',country:b.country||req.user.country,timezone:b.timezone||req.user.timezone,currency:b.currency||req.user.currency,assessmentYear:b.assessmentYear,financialYear:b.financialYear};
    const missing=v.requireFields(data,['clientName','email','assessmentYear','financialYear']);
    if(missing.length) return res.status(400).json({error:'Missing required fields: '+missing.join(', ')});
    if(!v.isValidEmail(data.email)) return res.status(400).json({error:'Invalid email'});
    if(!v.isValidPan(data.pan)) return res.status(400).json({error:'Invalid PAN format'});
    if(!v.isValidCurrency(data.currency)) return res.status(400).json({error:'Unsupported currency'});
    const sub={id:store.newId('sub'),clientId:req.user.id,...data,incomeSalary:'',incomeBusiness:'',incomeOther:'',deductions:'',tdsPaid:'',taxPayable:'',notes:'',status:'Submitted',uploadedFormA:false,uploadedFormB:false,returnReason:'',history:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    sub.history.push(historyEntry(req.user,'Submitted'));
    store.addSubmission(sub); res.status(201).json(sub);
  });
  app.get('/api/submissions',auth,(req,res)=>{
    let list=store.listSubmissions();
    if(req.user.role==='client') list=list.filter(s=>s.clientId===req.user.id);
    if(req.query.status) list=list.filter(s=>s.status===req.query.status);
    res.json(list);
  });
  app.get('/api/submissions/:id',auth,(req,res)=>{ const s=getAccessible(req,res); if(s) res.json(s); });
  app.put('/api/submissions/:id/fill',auth,(req,res)=>{
    if(req.user.role!=='ca') return res.status(403).json({error:'Only the CA firm can fill submissions'});
    const sub=getAccessible(req,res); if(!sub) return;
    if(!st.canFill(sub.status)) return res.status(400).json({error:`Cannot fill a submission in status ${sub.status}`});
    const fields=['incomeSalary','incomeBusiness','incomeOther','deductions','tdsPaid','taxPayable','notes'];
    for(const f of fields) if(req.body && req.body[f]!==undefined) sub[f]=req.body[f];
    sub.status='Sent to Client'; touch(sub,req.user,'Filled by CA'); sub.history.push(historyEntry(req.user,'Sent to Client')); store.updateSubmission(sub);
    res.json(sub);
  });
  app.post('/api/submissions/:id/approve',auth,(req,res)=>{
    if(req.user.role!=='client') return res.status(403).json({error:'Only the client can approve'});
    const sub=getAccessible(req,res); if(!sub) return;
    if(!st.canApprove(sub.status)) return res.status(400).json({error:`Cannot approve a submission in status ${sub.status}`});
    sub.status='Approved'; touch(sub,req.user,'Approved'); res.json(sub);
  });
  app.post('/api/submissions/:id/return',auth,(req,res)=>{
    if(req.user.role!=='client') return res.status(403).json({error:'Only the client can return a submission'});
    const sub=getAccessible(req,res); if(!sub) return;
    if(!st.canReturn(sub.status)) return res.status(400).json({error:`Cannot return a submission in status ${sub.status}`});
    const reason=(req.body&&(req.body.reason||req.body.comment))||'';
    if(!String(reason).trim()) return res.status(400).json({error:'A reason for return is required'});
    sub.status='Returned'; sub.returnReason=reason; touch(sub,req.user,'Returned for correction',reason); res.json(sub);
  });
  function xmlHandler(kind){ return (req,res)=>{
    const sub=getAccessible(req,res); if(!sub) return;
    if(!st.canDownloadXml(sub.status)) return res.status(400).json({error:'XML is available only after approval'});
    const xml=kind==='a'?generateFormAXml(sub):generateFormBXml(sub);
    res.set('Content-Type','application/xml'); res.set('Content-Disposition',`attachment; filename="form-${kind}-${sub.id}.xml"`); res.send(xml);
  };}
  app.get('/api/submissions/:id/xml/form-a',auth,xmlHandler('a'));
  app.get('/api/submissions/:id/xml/form-b',auth,xmlHandler('b'));
  app.post('/api/submissions/:id/mark-uploaded',auth,(req,res)=>{
    const sub=getAccessible(req,res); if(!sub) return;
    if(!st.canMarkUploaded(sub.status)) return res.status(400).json({error:'Mark Uploaded is available only after approval'});
    const form=(req.body&&req.body.form)||(req.user.role==='client'?'A':'B');
    if(req.user.role==='client'){ if(String(form).toUpperCase()!=='A') return res.status(403).json({error:'Clients mark Form A uploaded'}); sub.uploadedFormA=true; }
    else if(req.user.role==='ca'){ if(String(form).toUpperCase()!=='B') return res.status(403).json({error:'The CA firm marks Form B uploaded'}); sub.uploadedFormB=true; }
    sub.status=st.statusAfterUpload(sub); touch(sub,req.user, req.user.role==='client'?'Marked Form A Uploaded':'Marked Form B Uploaded'); res.json(sub);
  });
  if(opts.staticDir && fs.existsSync(path.join(opts.staticDir,'index.html'))){
    app.use(express.static(opts.staticDir));
    app.use((req,res,next)=>{ if(req.method==='GET' && !req.path.startsWith('/api')) return res.sendFile(path.join(opts.staticDir,'index.html')); next(); });
  }
  app.use((req,res)=>res.status(404).json({error:'Not found'}));
  return app;
}
module.exports={createApp};
