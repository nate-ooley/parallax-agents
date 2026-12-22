// Local-only City Studio pilot. Deliberately separate from Vercel and the live API.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_ROOT, PUBLIC_FILES, renderPilot } from '../scripts/build.mjs';
import { dispatch, readJSON, sampleData } from './operations.mjs';
import { openStore } from './store.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const local = join(PROJECT_ROOT, '.local-pilot');
const host = '127.0.0.1';
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const files = new Map(['index.html','portal.js','portal.css','map.js','map.css'].map(file=>['/'+file, join(here,file)]));
files.set('/',files.get('/index.html'));
for (const file of PUBLIC_FILES) {
  if (file.startsWith('city-demo/') && !/\/(index.html|styles.css|city.js)$/.test(file))
    files.set('/'+file.slice('city-demo/'.length),join(PROJECT_ROOT,file));
}
const headers = {
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
};
const problem=(status,message)=>{throw Object.assign(new Error(message),{status})};

function seed(directory) {
  const {users,customers}=sampleData(()=>({password:randomBytes(18).toString('base64url')}));
  const file=join(directory,'accounts.json');
  writeFileSync(file,JSON.stringify(users,null,2)+'\n',{mode:0o600,flag:'wx'});
  return {customers,users};
}
export function openPilot(directory=local) {
  mkdirSync(directory,{mode:0o700,recursive:true});
  const filename=join(directory,'neighborhoods.sqlite');
  return openStore(filename,existsSync(filename)?undefined:seed(directory));
}
export async function startPilot({port=4188,directory=local}={}) {
  const store=openPilot(directory);
  const attempts=[];
  const server=createServer(async(req,res)=>{
    const send=(body,status=200,extra={})=>{
      res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...extra});
      res.end(JSON.stringify(body));
    };
    try{
      const address=host+':'+server.address().port;
      if(req.headers.host!==address)problem(403,'Use the local pilot address.');
      const origin='http://'+address;
      const path=new URL(req.url,origin).pathname;
      const method=req.method;
      if(method!=='GET'&&req.headers.origin!==origin)problem(403,'Open City Studio and try again.');
      if(method==='GET'&&files.has(path)){
        let body=await readFile(files.get(path));
        if(files.get(path)===files.get('/')){
          // Reuse the original studio controls without the public page or outside assets.
          const source=await readFile(join(PROJECT_ROOT,'city-demo/index.html'),'utf8');
          body=renderPilot(body.toString(),source);
        }
        res.writeHead(200,{...headers,'Content-Type':mime[extname(files.get(path))]});
        return res.end(body);
      }
      if(!path.startsWith('/api/'))problem(404,'Not found.');
      const body=['PUT','POST'].includes(method)?await readJSON(req,path.startsWith('/api/folders/')?5*1024*1024:2048):null;
      const result=dispatch(store,{method,path,headers:req.headers,body},attempts);
      return send(result.body,result.status,result.headers);
    }catch(e){
      if(e.status>=400&&e.status<500)return send({error:e.message},e.status);
      send({error:'The local workspace is unavailable.'},500);
    }
  });
  server.once('close',()=>store.close());
  await new Promise((ok,fail)=>{
    server.once('error',fail);
    server.listen(port,host,()=>{server.off('error',fail);ok()});
  }).catch(e=>{store.close();throw e});
  return server;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.umask(0o077);
  if(process.argv[2]==='--init')openPilot().close();
  else {
    const server=await startPilot();
    const url='http://127.0.0.1:'+server.address().port+'/';
    console.log('Parallax local pilot · '+url);
    console.log('Keep this window open while using City Studio. Press Control+C to stop.');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
    if(process.argv[2]==='--open' && process.platform==='darwin'){
      const {execFile}=await import('node:child_process');
      execFile('/usr/bin/open',[url],error=>{if(error)console.log('Open '+url+' in your browser.')});
    }
  }
  console.log('Local test accounts · '+join(local,'accounts.json'));
}
