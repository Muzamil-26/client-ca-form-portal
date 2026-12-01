const {test,before,after}=require('node:test'); const assert=require('node:assert/strict');
const {Store}=require('../src/store'); const {seed}=require('../src/seed'); const {createApp}=require('../src/app');
let server, base;
before(async()=>{ const store=new Store(':memory:'); seed(store); const app=createApp(store); await new Promise(r=>{ server=app.listen(0,r); }); base=`http://127.0.0.1:${server.address().port}`; });
after(()=>server.close());
async function call(method,path,{token,body}={}){ const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined}); const text=await res.text(); let json; try{json=JSON.parse(text);}catch{json=text;} return {status:res.status,body:json,text,headers:res.headers}; }
async function login(email,password){ const r=await call('POST','/api/auth/login',{body:{email,password}}); assert.equal(r.status,200,JSON.stringify(r.body)); return r.body.token; }
test('health endpoint',async()=>{ const r=await call('GET','/api/health'); assert.equal(r.status,200); assert.equal(r.body.ok,true); });
test('full flow: create -> fill -> approve -> XML A+B -> both uploaded -> Fully Complete, plus isolation and illegal transitions',async()=>{
  const clientA=await login('india@example.com','Client@123'); const clientB=await login('germany@example.com','Client@123'); const ca=await login('ca@firm.example','CaFirm@123');
  // create
  const created=await call('POST','/api/submissions',{token:clientA,body:{clientName:'India Client',email:'india@example.com',assessmentYear:'2026-27',financialYear:'2025-26',country:'India',currency:'INR',timezone:'Asia/Kolkata'}});
  assert.equal(created.status,201); assert.equal(created.body.status,'Submitted'); const id=created.body.id;
  // isolation: client B cannot read client A
  const iso=await call('GET',`/api/submissions/${id}`,{token:clientB}); assert.ok([403,404].includes(iso.status),'isolation status '+iso.status);
  const listB=await call('GET','/api/submissions',{token:clientB}); assert.ok(listB.body.every(s=>s.id!==id));
  // illegal: approve before sent
  assert.equal((await call('POST',`/api/submissions/${id}/approve`,{token:clientA})).status,400);
  // illegal: XML before approval
  assert.equal((await call('GET',`/api/submissions/${id}/xml/form-a`,{token:clientA})).status,400);
  // illegal: mark-uploaded before approval
  assert.equal((await call('POST',`/api/submissions/${id}/mark-uploaded`,{token:clientA,body:{form:'A'}})).status,400);
  // client cannot fill
  assert.equal((await call('PUT',`/api/submissions/${id}/fill`,{token:clientA,body:{incomeSalary:1}})).status,403);
  // CA fills -> Sent to Client
  const filled=await call('PUT',`/api/submissions/${id}/fill`,{token:ca,body:{incomeSalary:100000,incomeBusiness:0,incomeOther:5000,deductions:10000,tdsPaid:9000,taxPayable:4000,notes:'Done'}});
  assert.equal(filled.status,200); assert.equal(filled.body.status,'Sent to Client'); assert.ok(filled.body.history.length>=3);
  // approve
  const approved=await call('POST',`/api/submissions/${id}/approve`,{token:clientA}); assert.equal(approved.status,200); assert.equal(approved.body.status,'Approved');
  // illegal: fill after approval (locked)
  assert.equal((await call('PUT',`/api/submissions/${id}/fill`,{token:ca,body:{incomeSalary:1}})).status,400);
  // XML downloads
  for(const kind of ['form-a','form-b']){ const r=await call('GET',`/api/submissions/${id}/xml/${kind}`,{token:clientA}); assert.equal(r.status,200); assert.match(r.headers.get('content-type'),/xml/); assert.match(r.text,/IncomeSalary>100000</); }
  // mark uploaded both sides
  const m1=await call('POST',`/api/submissions/${id}/mark-uploaded`,{token:clientA,body:{form:'A'}}); assert.equal(m1.body.status,'Uploaded');
  const m2=await call('POST',`/api/submissions/${id}/mark-uploaded`,{token:ca,body:{form:'B'}}); assert.equal(m2.status,200); assert.equal(m2.body.status,'Fully Complete');
  const detail=await call('GET',`/api/submissions/${id}`,{token:ca}); assert.ok(detail.body.history.some(h=>h.action==='Approved')); assert.ok(detail.body.history.every(h=>h.timestamp&&h.action));
});
test('return-for-correction path: Sent -> Returned with reason -> CA can refill',async()=>{
  const client=await login('india@example.com','Client@123'); const ca=await login('ca@firm.example','CaFirm@123');
  const created=await call('POST','/api/submissions',{token:client,body:{clientName:'India Client',email:'india@example.com',assessmentYear:'2026-27',financialYear:'2025-26'}}); const id=created.body.id;
  await call('PUT',`/api/submissions/${id}/fill`,{token:ca,body:{incomeSalary:1}});
  const ret=await call('POST',`/api/submissions/${id}/return`,{token:client,body:{reason:'Salary figure is wrong'}});
  assert.equal(ret.status,200); assert.equal(ret.body.status,'Returned'); assert.equal(ret.body.returnReason,'Salary figure is wrong');
  const refill=await call('PUT',`/api/submissions/${id}/fill`,{token:ca,body:{incomeSalary:2}}); assert.equal(refill.status,200); assert.equal(refill.body.status,'Sent to Client');
});
test('bad login rejected and unauthenticated access rejected',async()=>{
  assert.equal((await call('POST','/api/auth/login',{body:{email:'india@example.com',password:'wrong'}})).status,401);
  assert.equal((await call('GET','/api/submissions')).status,401);
});
