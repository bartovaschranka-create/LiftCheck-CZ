const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(path.join(process.env.CODEX_NODE_MODULES,'playwright'));
const root=path.resolve(__dirname,'..'),origin='https://liftcheck.test';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.LIFTCHECK_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
  try{
    for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
      const context=await browser.newContext({viewport,serviceWorkers:'block'});
      await context.route('**/*',route=>{
        const url=new URL(route.request().url()),file=path.resolve(root,'.'+url.pathname);
        return url.origin===origin&&file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
      });
      const page=await context.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
      await page.goto(origin+'/index.html');
      const markup=await page.evaluate(()=>{
        firebaseAvailable=false;schedulePendingSyncBatch=()=>{};
        const records=[['GS-5390','scissor'],['JLG 450 AJ','articulated'],['JLG 660 SJ','telescopic'],['Toucan 10E','mast'],['Niftylift 120T','trailer'],['Manitou MRT1840','scissor']];
        return records.map(([model,type],index)=>{
          const r={...revizeDefaultRecord(),id:'FINISHED-'+index,draft:false,protokol:'TEST/'+index,model,typ_zarizeni:type,vyrobni_cislo:'SERIAL-'+index,checks:{A_scissor:'NE',A_kloub:'NE',A_teleskop:'NE',A_sloup:'NE',B_spec:'NE'},notes:{A_scissor:'Původní závada'},limitVariantKind:'none'};
          const q={id:r.id,typ:model,vc:r.vyrobni_cislo,pohon:index===0?'Diesel':'',datum:'2026-12-15',D15:'ANO',C5:'NE',C5_p:'Původní závada'};
          const before=JSON.stringify([r,q]);
          const result={model,revision:revizePaperHtml(r),quarterly:renderPaper(q)};
          if(JSON.stringify([r,q])!==before)throw Error('Archived record was changed');
          return result;
        });
      });
      for(const row of markup){
        if(row.model==='GS-5390'){assert.ok(row.revision.includes('Kontrola nůžkového mechanismu'));assert.ok(row.quarterly.includes('Kontrola baterie'));}
        else assert.ok(!row.revision.includes('Nůžkový mechanismus'));
        if(row.model.includes('Toucan')){assert.ok(row.revision.includes('zdvihacích řetězů'));assert.ok(row.quarterly.includes('zdvihacích řetězů'));}
        assert.ok(row.revision.includes('Vytvořeno v aplikaci LiftCheck CZ'));
      }
      if(viewport.width===1440){
        const print=await context.newPage();
        for(const row of markup){
          for(const kind of ['revision','quarterly']){
            const style=await page.evaluate(kind=>kind==='revision'?getRevizePrintStyles():getPrintStyles(),kind);
            await print.setContent('<style>'+style+'</style>'+row[kind]);await print.emulateMedia({media:'print'});
            const pdf=await print.pdf({preferCSSPageSize:true,printBackground:false});
            const count=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
            assert.equal(count,2,row.model+' '+kind+' created an extra/blank page');
          }
        }
        await print.close();
      }
      const archive=await page.evaluate(()=>{
        localStorage.setItem('liftcheck_repairs_local',JSON.stringify([{id:'legacy',vc:'LEGACY-001'},{id:'empty'}]));
        renderRepairSavedList();return document.getElementById('repairSavedList').textContent;
      });
      assert.match(archive,/LEGACY-001/);assert.match(archive,/Zápis o opravě \/ pravidelném servisu/);assert.doesNotMatch(archive,/&aacute;/);
      await page.evaluate(()=>{
        const week=startOfWeek(new Date());currentWorkWeekStart=week;
        scheduleData=[{id:'tue',date:ymd(addDays(week,1)),technician:TECHNICI[0],place:'Tuesday test'},{id:'today',date:ymd(new Date()),technician:TECHNICI[0],place:'Today test'}];
        openWorkPlanModal();openWorkPlanForm(null,ymd(addDays(week,4)));
      });
      await page.locator('#workPlanTech').selectOption({index:1});await page.locator('#workPlanPlace').selectOption('__custom__');await page.locator('#workPlanCustomPlace').fill('Friday test');
      const weekText=await page.locator('#workPlanEditingWeek').textContent();assert.match(weekText,/Tuesday test/);assert.match(weekText,/Friday test/);
      const overflow=await page.locator('#workPlanEditingWeek').evaluate(el=>el.scrollWidth>el.clientWidth+1);assert.equal(overflow,false);
      await page.locator('#cancelWorkPlanBtn').click();await page.locator('#closeWorkPlanTopBtn').click();
      await page.waitForFunction(()=>document.getElementById('homeDayList').textContent.includes('Today test'));
      await page.goto(origin+'/reset.html?old=5.138');
      assert.equal(await page.locator('#updateButton').isEnabled(),true);
      await page.locator('#updateButton').click();
      await page.waitForURL(url=>url.searchParams.get("v")===require("../version.json").version&&url.searchParams.has("update"));
      assert.deepEqual(errors,[]);
      await context.close();
    }
    console.log('latest-release-browser: finished records, six construction variants, 24 actual PDF pages, desktop/mobile weekly editing, archive titles, home refresh and 5.138 recovery navigation passed');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
