const path=require('path'); const {Store}=require('./store'); const {seed}=require('./seed'); const {createApp}=require('./app');
const store=new Store(path.join(__dirname,'..','data','db.json')); seed(store);
const app=createApp(store,{staticDir:path.join(__dirname,'..','..','frontend','dist')}); const port=process.env.PORT||4000;
app.listen(port,()=>console.log(`Backend listening on http://localhost:${port}`));
