const bcrypt=require('bcryptjs');
const {statusAfterUpload}=require('./status');
function historyEntry(user,action,comment){
  return {userId:user.id,role:user.role,name:user.name,action,timestamp:new Date().toISOString(),...(comment?{comment}:{})};
}
function baseSubmission(store,client,overrides){
  const s={
    id:store.newId('sub'), clientId:client.id,
    clientName:client.name, email:client.email, phone:client.phone||'',
    pan:client.pan||'', country:client.country, timezone:client.timezone, currency:client.currency,
    assessmentYear:'2026-27', financialYear:'2025-26',
    incomeSalary:'',incomeBusiness:'',incomeOther:'',deductions:'',tdsPaid:'',taxPayable:'',notes:'',
    status:'Submitted', uploadedFormA:false, uploadedFormB:false, returnReason:'',
    history:[], createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(),
    ...overrides
  };
  s.history.push(historyEntry(client,'Submitted'));
  return s;
}
const FILLED={incomeSalary:120000,incomeBusiness:45000,incomeOther:8000,deductions:15000,tdsPaid:18000,taxPayable:9500,notes:'Filled by CA firm after review.'};
function seed(store){
  if(store.data.users.length) return store.data;
  const hash=p=>bcrypt.hashSync(p,10);
  const ca={id:store.newId('user'),role:'ca',name:'CA Firm',email:'ca@firm.example',passwordHash:hash('CaFirm@123'),country:'India',timezone:'Asia/Kolkata',currency:'INR',phone:''};
  store.addUser(ca);
  const defs=[
    {name:'Germany Client',email:'germany@example.com',country:'Germany',timezone:'Europe/Berlin',currency:'EUR'},
    {name:'UAE Client',email:'uae@example.com',country:'UAE',timezone:'Asia/Dubai',currency:'AED'},
    {name:'Singapore Client',email:'singapore@example.com',country:'Singapore',timezone:'Asia/Singapore',currency:'SGD'},
    {name:'India Client',email:'india@example.com',country:'India',timezone:'Asia/Kolkata',currency:'INR'},
  ];
  const clients=defs.map(d=>{ const u={id:store.newId('user'),role:'client',passwordHash:hash('Client@123'),phone:'',pan:'',...d}; store.addUser(u); return u; });
  const [de,ae,sg,inClient]=clients;
  // India: Submitted only
  store.addSubmission(baseSubmission(store,inClient,{}));
  // Germany: Sent to Client
  const g=baseSubmission(store,de,{...FILLED}); g.status='Sent to Client'; g.history.push(historyEntry(ca,'Filled by CA'),historyEntry(ca,'Sent to Client')); store.addSubmission(g);
  // Singapore: Approved
  const s=baseSubmission(store,sg,{...FILLED}); s.status='Approved'; s.history.push(historyEntry(ca,'Filled by CA'),historyEntry(ca,'Sent to Client'),historyEntry(sg,'Approved')); store.addSubmission(s);
  // UAE: Fully Complete
  const u=baseSubmission(store,ae,{...FILLED}); u.uploadedFormA=true; u.uploadedFormB=true; u.status=statusAfterUpload(u);
  u.history.push(historyEntry(ca,'Filled by CA'),historyEntry(ca,'Sent to Client'),historyEntry(ae,'Approved'),historyEntry(ae,'Marked Form A Uploaded'),historyEntry(ca,'Marked Form B Uploaded'));
  store.addSubmission(u);
  store.save();
  return store.data;
}
module.exports={seed,historyEntry,FILLED};
