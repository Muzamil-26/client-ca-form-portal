const fs=require('fs'); const path=require('path'); const crypto=require('crypto');
class Store{
  constructor(filePath){
    this.filePath=filePath||null; // null or ':memory:' = in-memory only
    this.data={users:[],submissions:[]};
    if(this.filePath && this.filePath!==':memory:' && fs.existsSync(this.filePath)){
      try{ this.data=JSON.parse(fs.readFileSync(this.filePath,'utf8')); }catch{ this.data={users:[],submissions:[]}; }
    }
  }
  save(){
    if(!this.filePath||this.filePath===':memory:') return;
    fs.mkdirSync(path.dirname(this.filePath),{recursive:true});
    fs.writeFileSync(this.filePath, JSON.stringify(this.data,null,2));
  }
  newId(prefix){ return prefix+'_'+crypto.randomUUID(); }
  findUserByEmail(email){ return this.data.users.find(u=>u.email.toLowerCase()===String(email).toLowerCase()); }
  findUserById(id){ return this.data.users.find(u=>u.id===id); }
  addUser(u){ this.data.users.push(u); this.save(); return u; }
  addSubmission(s){ this.data.submissions.push(s); this.save(); return s; }
  getSubmission(id){ return this.data.submissions.find(s=>s.id===id); }
  listSubmissions(){ return [...this.data.submissions]; }
  updateSubmission(s){ this.save(); return s; }
}
module.exports={Store};
