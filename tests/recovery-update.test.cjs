const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'..','reset.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
async function check(version, ok=true){
  let click, navigation, request;
  const button={disabled:false,addEventListener:(event,fn)=>click=fn},status={},link={hidden:true};
  const context={document:{getElementById:id=>({updateButton:button,status,continueLink:link}[id])},location:{href:'https://example.test/LiftCheck-CZ/reset.html?old=5.138',replace:url=>navigation=url},fetch:async(url,options)=>{request={url,options};return {ok,json:async()=>({version,url:'https://malicious.test/irrelevant'})}},AbortController,setTimeout,clearTimeout,URL,Date};
  vm.runInNewContext(script,context);await click();return {button,status,link,navigation,request};
}
(async()=>{
  const result=await check('5.400');
  const target=new URL(result.navigation);
  assert.equal(target.origin,'https://example.test');assert.equal(target.pathname,'/LiftCheck-CZ/index.html');
  assert.equal(target.searchParams.get('v'),'5.400');assert.ok(target.searchParams.has('update'));
  assert.equal(result.request.options.cache,'no-store');
  assert.equal((await check('bad')).navigation,undefined);
  assert.equal((await check('5.400',false)).navigation,undefined);
  assert.doesNotMatch(script,/localStorage\s*\.|indexedDB\s*\.|caches\s*\.|\.unregister\s*\(/);
  assert.match(html,/Nejprve ulož rozpracované zápisy/);
  console.log('recovery-update: server version, old 5.138 entry URL, same application path, network refresh, failure retry and no user-data writes passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
