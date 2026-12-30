const http=require("http"),fs=require("fs"),path=require("path"),jwt=require("jsonwebtoken"),{Pool}=require("pg"),{SMTPServer}=require("smtp-server");
const pool=new Pool({host:"/tmp",port:5433,user:"postgres",database:"postgres"});
new SMTPServer({authOptional:true,disabledCommands:["STARTTLS","AUTH"],onData(s,sess,cb){let d="";s.on("data",c=>d+=c);s.on("end",()=>{fs.appendFileSync("mail.txt",d+"\n=====\n");cb();});}}).listen(2525);
const body=r=>new Promise(res=>{const a=[];r.on("data",c=>a.push(c));r.on("end",()=>res(Buffer.concat(a)));});
async function asUser(token,sql,args){const claims=jwt.verify(token,process.env.S);const c=await pool.connect();try{await c.query("begin");await c.query("select set_config('request.jwt.claims',$1,true), set_config('request.jwt.claim.sub',$2,true)",[JSON.stringify(claims),claims.sub||""]);await c.query(`set local role ${claims.role}`);const r=await c.query(sql,args);await c.query("commit");return r;}catch(e){await c.query("rollback");throw e;}finally{c.release();}}
function proxy(req,res,port,p){const up=http.request({host:"127.0.0.1",port,path:p,method:req.method,headers:req.headers},r=>{res.writeHead(r.statusCode,{...r.headers,"access-control-allow-origin":"*"});r.pipe(res);});up.on("error",e=>{res.writeHead(502);res.end(e.message)});req.pipe(up);}
http.createServer(async(req,res)=>{
 res.setHeader("access-control-allow-origin","*");res.setHeader("access-control-allow-headers","*");res.setHeader("access-control-allow-methods","*");
 if(req.method==="OPTIONS"){res.writeHead(204);return res.end();}
 const u=new URL(req.url,"http://x");const p=u.pathname;
 fs.appendFileSync("gw.log",`${req.method} ${req.url}\n`);
 if(p==="/tpl/invite.html")return res.end('<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite">aceitar</a>');
 if(p.startsWith("/rest/v1"))return proxy(req,res,3001,req.url.slice(8));
 if(p.startsWith("/auth/v1"))return proxy(req,res,9999,req.url.slice(8));
 if(p==="/verify")return proxy(req,res,9999,req.url); // link de recuperação de senha do Auth local sai sem /auth/v1
 const token=(req.headers.authorization||"").replace("Bearer ","");
 try{
  if(p.startsWith("/storage/v1/object/public/")){const f=path.join("files",decodeURIComponent(p.split("/public/")[1]));if(!fs.existsSync(f)){res.writeHead(404);return res.end();}res.writeHead(200,{"content-type":"image/webp"});return res.end(fs.readFileSync(f));}
  if(p.startsWith("/storage/v1/object/")&&req.method==="POST"){const rest=decodeURIComponent(p.slice("/storage/v1/object/".length));const [bucket,...n]=rest.split("/");let data=await body(req);const m=/boundary=(.+)$/.exec(req.headers['content-type']||'');if(m){const sep=Buffer.from('--'+m[1]);const i=data.indexOf('filename=');const ini=data.indexOf('\r\n\r\n',i)+4;data=data.subarray(ini,data.indexOf(sep,ini)-2);}await asUser(token,"insert into storage.objects(bucket_id,name) values($1,$2)",[bucket,n.join("/")]);const f=path.join("files",rest);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);res.writeHead(200,{"content-type":"application/json"});return res.end(JSON.stringify({Key:rest,Id:"1"}));}
  if(p.startsWith("/storage/v1/object/")&&req.method==="DELETE"){const bucket=p.split("/")[4];const {prefixes}=JSON.parse(await body(req));await asUser(token,"delete from storage.objects where bucket_id=$1 and name=any($2)",[bucket,prefixes]);res.writeHead(200,{"content-type":"application/json"});return res.end("[]");}
  res.writeHead(404);res.end();
 }catch(e){fs.appendFileSync("gw.log",`STORAGE ERRO ${e.message}\n`);res.writeHead(403,{"content-type":"application/json"});res.end(JSON.stringify({message:e.message,error:"Unauthorized",statusCode:"403"}));}
}).listen(54321);
