const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{spawn}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const server=http.createServer((request,response)=>{
  const name=decodeURIComponent(new URL(request.url,'http://localhost').pathname.slice(1))||'index.html';
  const target=path.resolve(root,name);
  if(!target.startsWith(root+path.sep)){response.writeHead(403);return response.end();}
  try{
    response.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream');
    response.end(fs.readFileSync(target));
  }catch{response.writeHead(404);response.end();}
});
(async()=>{
  await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));
  const selected=process.argv.slice(2);
  const files=(selected.length?selected:fs.readdirSync(path.join(root,'tests')).filter(name=>name.endsWith('.test.cjs'))).sort();
  const results=[];
  for(const name of files){
    const result=await new Promise(resolve=>{
      const start=Date.now();let output='';
      const child=spawn(process.execPath,[path.join(root,'tests',name)],{cwd:root,env:process.env,windowsHide:true,stdio:['ignore','pipe','pipe']});
      child.stdout.on('data',data=>{output+=data;});child.stderr.on('data',data=>{output+=data;});
      const timer=setTimeout(()=>child.kill(),120000);
      child.on('error',error=>{output+=error.message;});
      child.on('close',code=>{clearTimeout(timer);resolve({name,code,ms:Date.now()-start,output});});
    });
    results.push(result);
    console.log((result.code===0?'PASS ':'FAIL ')+name+' ('+result.ms+'ms)');
    if(result.code!==0)console.log(result.output.slice(-5500));
  }
  fs.mkdirSync(path.join(root,'artifacts'),{recursive:true});
  fs.writeFileSync(path.join(root,'artifacts','regression-results.json'),JSON.stringify(results,null,2));
  const passed=results.filter(result=>result.code===0).length;
  console.log('Regression: '+passed+'/'+results.length+' files passed; no production database used.');
  if(passed!==results.length)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>server.close());
