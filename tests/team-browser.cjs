/* Role Credits v0.2.6.2 Team sheet and catalogue parity regression.
 * Exercises the real standalone app on Windows-size, Android-size and tablet-size viewports.
 * Runs wholly offline, with rulebook and custom catalogue entries in the same UI.
 */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const html=path.resolve(process.env.RC_HTML||'Role_Credits_Studio_Standalone.html');
const input=fs.readFileSync(html,'utf8');
assert.ok(input.includes('RC_TEAM_0262_FUNCTIONS'),'Team Play patch must be part of canonical standalone HTML');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.RC_BROWSER?{executablePath:process.env.RC_BROWSER}:{})});
 try{
  for(const profile of [
   {name:'Windows',viewport:{width:1440,height:900}},
   {name:'Android',viewport:{width:393,height:851},isMobile:true,hasTouch:true},
   {name:'Tablet',viewport:{width:800,height:1024},isMobile:true,hasTouch:true}
  ]){
   const context=await browser.newContext({...profile,offline:true}),page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   page.on('dialog',async dialog=>dialog.accept());
   await page.goto(pathToFileURL(html).href);
   await page.waitForFunction(()=>typeof renderTeam==='function'&&typeof teamBuilderAddCatalog==='function');
   const setup=await page.evaluate(()=>{
    state.library.assets=[{
      id:'saved-asset-rc',name:'Custom Relay',rating:2,classification:'Facility',subcategory:'Haven',tags:['Network','Secure'],
      functionText:'Protect team correspondence',use:'Send secret messages',vulnerability:'Physical line can be cut',notes:''
    }];
    state.library.equipment=[{
      id:'saved-equipment-rc',name:'Custom Scanner',rank:1,category:'Tool',availability:'Common',tags:['Portable'],effect:'Find radio signals'
    }];
    state.team.name='The Test Crew';state.team.concept='Tabletop campaign';state.team.hq='Downtown Base';
    state.team.package='The Fixers';state.team.packagePower='Once per Mission establish an ally.';state.team.trouble='A rival crew.';
    state.team.tokens=40;state.team.heat=0;state.team.respect=1;
    state.team.assets=[{...structuredClone(state.library.assets[0]),_instanceId:'asset-1',state:'Fine'}];
    state.team.reserve=[{...structuredClone(state.library.equipment[0]),_instanceId:'equipment-1',uses:3,usesRemaining:2}];
    studioNewCharacter();const d=newCharacterDraft();state.creation.character=d;
    d.name='Team Test Player';d.concept='An agent';d.tags=['Bold','Quick','Prepared'];
    for(const [ability,dots] of Object.entries({Athletics:2,Melee:1,Firearms:1,Piloting:1,Investigation:1,Medicine:1,Leadership:1,Presence:1}))d.dots[ability]=dots;
    for(const [ability,parent] of Object.entries({Leadership:'Investigation',Performance:'Presence',Crafting:'Technology',Streetwise:'Security',Influence:'Empathy',Nature:'Survival'})){d.hybridParent[ability]=parent;d.hybridBucket[ability]=parentCoreStat(parent);}
    const errors=characterDraftErrors();
    if(!errors.length)finalizeCharacterDraft(false);
    const opened=studioOpenMode('play','team');
    renderTeam();
    return {errors,opened,book:assetCatalog().filter(x=>x.source==='Rulebook').length};
   });
   assert.deepEqual(setup.errors,[],'Precondition: valid Hybrid character for Play mode');
   assert.equal(setup.opened,true,'Play Team sheet must open');
   assert.ok(setup.book>0,'Rulebook Team assets available');
   const asset=page.locator('#teamAssetCatalogue'),equipment=page.locator('#teamEquipmentCatalogue');
   assert.equal(await asset.isVisible(),true,'Team asset dropdown visible');
   assert.equal(await equipment.isVisible(),true,'Team equipment dropdown visible');
   for(const select of [asset,equipment]){
    const sources=await select.locator('optgroup').evaluateAll(nodes=>nodes.map(x=>x.getAttribute('label')));
    assert.ok(sources.some(x=>x.includes('Rulebook')),'Printed catalogue must remain available');
    assert.ok(sources.some(x=>x.includes('Custom')),'Custom catalogue must remain available');
    assert.ok(await select.locator('option[value="__custom__"]').count(),'Custom builder must be accessible');
   }
   const original=await page.evaluate(()=>({heat:state.team.heat,respect:state.team.respect,power:state.team.packagePowerUsed,tokens:state.team.tokens}));
   await page.getByRole('button',{name:'Increase Heat'}).click();
   assert.equal(await page.evaluate(()=>state.team.heat),original.heat+1);
   await page.getByRole('button',{name:'Power Ready · Mark Used'}).click();
   assert.equal(await page.evaluate(()=>state.team.packagePowerUsed),true);
   await page.getByRole('button',{name:'Use 1'}).first().click();
   assert.equal(await page.evaluate(()=>state.team.reserve[0].usesRemaining),1);
   await page.locator('#teamAssetCatalogue').selectOption('library-asset:saved-asset-rc');
   assert.equal(await asset.inputValue(),'library-asset:saved-asset-rc');
   assert.match(await page.locator('#assets .rc-team-preview').innerText(),/Custom Relay/);
   const before=await page.evaluate(()=>state.team.tokens);
   await page.locator('#assets').getByRole('button',{name:/Acquire · /}).click();
   assert.equal(await page.evaluate(()=>state.team.assets.length),2,'Purchased asset added to team');
   assert.ok(await page.evaluate(()=>state.team.tokens)<before,'Acquisition spends TT');
   await page.locator('#teamEquipmentCatalogue').selectOption('library-equip:saved-equipment-rc');
   assert.equal(await equipment.inputValue(),'library-equip:saved-equipment-rc');
   await page.locator('#teamReserve').getByRole('button',{name:/Acquire · /}).click();
   assert.equal(await page.evaluate(()=>state.team.reserve.length),2);
   // Team builder must offer both printed and custom Assets without a separate Gear Builder round trip.
   await page.evaluate(()=>{
     state.creation.team={...newTeamDraft(),name:'Test Team',concept:'Investigation',hq:'Mobile Base',package:'The Fixers',packagePower:'Once per Mission ally.',trouble:'Rival cell.',problems:'Overdue favor.'};
     studioOpenMode('build','create');openSuite('teamBuilderPanel');renderTeamBuilder();
   });
   const starter=page.locator('#teamStartingAssetPicker');
   assert.equal(await starter.isVisible(),true,'Starting Team Asset dropdown visible');
   assert.ok(await starter.locator('optgroup[label*="Rulebook"]').count());
   assert.ok(await starter.locator('optgroup[label*="Custom"]').count());
   await starter.selectOption('library-asset:saved-asset-rc');
   assert.deepEqual(await page.evaluate(()=>state.creation.team.assetIds),['library-asset:saved-asset-rc']);
   await page.locator('#teamBuilder .rc-team-starting-line button').first().click();
   assert.deepEqual(await page.evaluate(()=>state.creation.team.assetIds),[]);
   const pack=await page.evaluate(()=>{
     // Construct a legal 12-point selection from the Rulebook without adding designs to the saved custom library.
     const rows=assetCatalog().filter(x=>x.source==='Rulebook'&&+x.item.rating<=3);
     function find(sum,picks,start){if(sum===12)return picks;if(sum>12)return null;for(let i=start;i<rows.length;i++){const got=find(sum+(+rows[i].item.rating||0),[...picks,rows[i].ref],i+1);if(got)return got;}return null;}
     const refs=find(0,[],0);if(!refs)return {error:'No 12-point legal Rulebook combination'};
     state.creation.team.assetIds=refs;renderTeamBuilder();
     return {refs,errors:teamDraftErrors()};
   });
   assert.ok(pack.refs?.length>0,pack.error||'Book combo');
   assert.deepEqual(pack.errors,[],'Printed Asset picks should validate at 12 points');
   await page.getByRole('button',{name:'FINALIZE TEAM TO SHEET'}).click();
   assert.equal(await page.evaluate(()=>state.team.assets.length),pack.refs.length);
   assert.ok(await page.evaluate(()=>state.team.assets.every(a=>a._instanceId&&a.state==='Fine')));
   await page.evaluate(()=>studioOpenMode('play','team'));
   assert.equal(await page.locator('#teamPlayOverview').isVisible(),true);
   assert.match(await page.locator('#teamPlayOverview').innerText(),/Team Strength Rating/);
   assert.ok(await page.locator('#team [data-bind="team.problems"]').count());
   const notes=page.locator('#team [data-bind="team.playNotes"]');
   await notes.fill('Meet the courier after dusk.');
   assert.equal(await page.evaluate(()=>state.team.playNotes),'Meet the courier after dusk.');
   await page.reload();
   assert.equal(await page.evaluate(()=>state.team.playNotes),'Meet the courier after dusk.');
   assert.equal(await page.evaluate(()=>state.team.packagePowerUsed),true,'Package power status survives reload');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'No horizontal overflow');
   assert.deepEqual(errors,[],'No browser runtime exceptions');
   console.log('Team Play '+profile.name+': PASS');
   await context.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
