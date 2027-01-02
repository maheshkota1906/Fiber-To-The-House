/* FTTH Central Office port training — loaded only with the main walkthrough. */
(() => {
  'use strict';
  const GROUPS = [
    { key: 'ODF', title: 'ODF Cabinet', prefix: 'ODF_PortLocater_' },
    { key: 'OLT', title: 'Huawei MA5800 X17 OLT', prefix: 'OLT_PortLocater_' },
    { key: 'DCN', title: 'DCN Switch', prefix: 'DCN_SwitchPort_' }
  ];
  const css = `
    #ftth-central-port-lab{position:fixed;z-index:130;right:18px;top:50%;transform:translateY(-50%);width:min(390px,calc(100vw - 24px));max-height:84vh;overflow:auto;padding:18px;border:1px solid rgba(80,210,255,.55);border-radius:16px;background:rgba(4,20,34,.97);color:#eafaff;font:13px/1.5 Inter,Arial,sans-serif;box-shadow:0 18px 60px #0009,0 0 30px #00bfff20}
    #ftth-central-port-lab[hidden]{display:none!important}
    #ftth-central-port-lab h2{margin:0 0 6px;font:800 18px/1.2 Inter,Arial,sans-serif;letter-spacing:.04em}
    #ftth-central-port-lab p{color:#a9c8d8;margin:0 0 14px}
    #ftth-central-port-lab .ftth-lab-step{padding:12px;margin:10px 0;border:1px solid #24516a;border-radius:10px;background:#0a2a40}
    #ftth-central-port-lab .ftth-lab-row{display:flex;justify-content:space-between;gap:8px;align-items:center;margin:8px 0}
    #ftth-central-port-lab select,#ftth-central-port-lab button{font:700 11px Inter,Arial,sans-serif;border-radius:8px;padding:10px;border:1px solid #39718a;background:#0c344c;color:#eafaff}
    #ftth-central-port-lab select{width:100%;margin-top:5px}
    #ftth-central-port-lab button{cursor:pointer}
    #ftth-central-port-lab button.primary{background:#1bc4e8;color:#062333;border-color:#6beaff}
    #ftth-central-port-lab button:disabled{opacity:.45;cursor:not-allowed}
    #ftth-central-port-lab .ftth-lab-status{min-height:42px;padding:10px;border-radius:8px;background:#071a29;color:#bdeeff}
    #ftth-central-port-lab .ftth-lab-status.error{color:#ffb6b6}
    #ftth-central-port-lab .ftth-lab-status.success{color:#91f1c5}
    #ftth-central-port-lab .ftth-lab-muted{font-size:10px;color:#8caebe}
    @media(max-width:620px){#ftth-central-port-lab{top:auto;bottom:12px;right:12px;transform:none;width:calc(100vw - 24px);max-height:66vh}}
  `;
  let panel, status, source, destination, mode, currentApp = null, currentRoot = null, cableGroup = null, points = [], raf = 0, stepIndex = 0;
  const connectedPairs = new Set();
  const validatedSteps = new Set();
  const exercises = [
    ...[1,2,3,4].map(n=>({from:'ODF_PortLocater_0'+n,to:'OLT_PortLocater_0'+n,label:'ODF → OLT · Port 0'+n})),
    ...[1,2,3,4].map(n=>({from:'DCN_SwitchPort_0'+n,to:'OLT_PortLocater_0'+n,label:'DCN Switch → OLT · Port 0'+n}))
  ];
  const cssNode=document.createElement('style'); cssNode.textContent=css; document.head.appendChild(cssNode);
  function ensurePanel(){
    if(panel) return;
    panel=document.createElement('section'); panel.id='ftth-central-port-lab'; panel.hidden=true; panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Central Office port connection training');
    panel.innerHTML=`
      <div class="ftth-lab-row"><span class="ftth-lab-muted">CENTRAL OFFICE · TASK 02</span><button type="button" data-close>✕</button></div>
      <h2>PORT CONNECTION LAB</h2>
      <p>Connect the labelled port locators. Select a source and destination, then attach the fibre lead.</p>
      <div class="ftth-lab-step"><strong>STEP 01 · SELECT SOURCE</strong><select data-source></select></div>
      <div class="ftth-lab-step"><strong>STEP 02 · SELECT DESTINATION</strong><select data-destination></select></div>
      <div class="ftth-lab-step"><strong>TRAINING MODE</strong><select data-mode><option value="guided">Guided training · sequential port labels</option><option value="free">Free practice</option></select></div>
      <div class="ftth-lab-row"><button type="button" data-previous>PREVIOUS STEP</button><button type="button" data-next>NEXT STEP</button></div>
      <div class="ftth-lab-row"><button type="button" class="primary" data-connect>CONNECT PORTS</button><button type="button" data-validate>VALIDATE STEP</button></div>
      <div class="ftth-lab-row"><button type="button" data-clear>CLEAR CABLES</button></div>
      <div class="ftth-lab-status" data-status>Scanning Central Office locators…</div>
      <p class="ftth-lab-muted">Guided sequence pairs matching port numbers (01→01, etc.) for practice only. Confirm these pairs against the approved network wiring diagram before using them as the final technical topology. Free practice does not score a connection.</p>`;
    document.body.appendChild(panel);
    source=panel.querySelector('[data-source]'); destination=panel.querySelector('[data-destination]'); status=panel.querySelector('[data-status]'); mode=panel.querySelector('[data-mode]');
    panel.querySelector('[data-close]').addEventListener('click',()=>{panel.hidden=true;});
    panel.querySelector('[data-connect]').addEventListener('click',connect);
    panel.querySelector('[data-validate]').addEventListener('click',validate);
    panel.querySelector('[data-clear]').addEventListener('click',clearCables);
    panel.querySelector('[data-previous]').addEventListener('click',()=>setStep(stepIndex-1));
    panel.querySelector('[data-next]').addEventListener('click',()=>setStep(stepIndex+1));
    mode.addEventListener('change',()=>{if(mode.value==='guided')setStep(stepIndex);else{source.disabled=false;destination.disabled=false;setStatus('Free practice enabled. Connect any two detected locators; no topology score is applied.');}});
  }
  function scan(root){
    const found=[];
    root.updateMatrixWorld(true);
    root.traverse(o=>{
      if(!o.name) return;
      const group=GROUPS.find(g=>o.name.startsWith(g.prefix));
      if(!group || !/_0[1-4]$/.test(o.name)) return;
      const world=new THREE.Vector3(); o.getWorldPosition(world);
      found.push({name:o.name,title:group.title,group:group.key,node:o,world});
    });
    return found.sort((a,b)=>GROUPS.findIndex(g=>g.key===a.group)-GROUPS.findIndex(g=>g.key===b.group)||a.name.localeCompare(b.name));
  }
  function setStatus(text,kind=''){
    status.textContent=text; status.className='ftth-lab-status'+(kind?' '+kind:'');
  }
  function fillOptions(items){
    for(const select of [source,destination]){
      select.innerHTML='';
      items.forEach(item=>{const option=document.createElement('option');option.value=item.name;option.textContent=item.title+' · '+item.name.split('_').pop();select.appendChild(option);});
    }
    if(items.length>1) destination.selectedIndex=1;
  }
  function open(app){
    ensurePanel();
    if(!app || !app.currentLevel || app.currentLevel.ftthRoomKey!=='central-office') return;
    currentApp=app; currentRoot=app.currentLevel.rootGroup;
    clearCables();
    points=scan(currentRoot);
    fillOptions(points);
    panel.hidden=false;
    mode.value='guided';
    const counts=GROUPS.map(g=>g.key+': '+points.filter(p=>p.group===g.key).length+'/4').join(' · ');
    if(points.length!==12) setStatus('Locator scan: '+counts+'. Some expected locator objects were not found; check the model hierarchy and exact names.','error');
    else { setStatus('All 12 named locator objects detected. Guided training is ready.'); setStep(0); }
  }
  function pointFor(name){return points.find(p=>p.name===name);}
  function connect(){
    if(!currentApp || currentApp.currentLevel?.ftthRoomKey!=='central-office'){setStatus('Enter the Central Office before connecting ports.','error');return;}
    const a=pointFor(source.value), b=pointFor(destination.value);
    if(!a||!b){setStatus('Selected locator is missing from the loaded model.','error');return;}
    if(a===b){setStatus('Choose two different ports.','error');return;}
    if(!cableGroup){cableGroup=new THREE.Group();cableGroup.name='FTTH_Port_Training_Cables';currentRoot.add(cableGroup);}
    const curve=new THREE.CatmullRomCurve3([a.world.clone(),a.world.clone().lerp(b.world,.25).add(new THREE.Vector3(0,.08,0)),b.world.clone().lerp(a.world,.25).add(new THREE.Vector3(0,.08,0)),b.world.clone()]);
    const cable=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.012,6,false),new THREE.MeshStandardMaterial({color:0x101820,roughness:.72,metalness:.12}));
    cable.userData.ftthCurve=curve; cableGroup.add(cable);
    connectedPairs.add(a.name+'>'+b.name);
    const marker=new THREE.Mesh(new THREE.SphereGeometry(.025,8,8),new THREE.MeshBasicMaterial({color:0x20dfff}));
    marker.userData.ftthCurve=curve; marker.userData.ftthPhase=0; cableGroup.add(marker);
    const label=document.createElement('div'); label.textContent='Connected: '+a.name+' → '+b.name;
    const pair=document.createElement('div');pair.className='ftth-lab-muted';pair.textContent=label.textContent;panel.insertBefore(pair,panel.querySelector('.ftth-lab-status'));
    setStatus('Cable added between the selected model locators. '+(mode.value==='guided'?'Press VALIDATE STEP to check the exercise.':'Free-practice connection created.'),'success');
    if(!raf) animateMarkers();
  }
  function setStep(next){
    stepIndex=Math.max(0,Math.min(exercises.length-1,next));
    const ex=exercises[stepIndex];
    if(!ex || !mode || mode.value!=='guided')return;
    source.value=ex.from; destination.value=ex.to;
    source.disabled=true; destination.disabled=true;
    setStatus('GUIDED STEP '+(stepIndex+1)+' / '+exercises.length+' · '+ex.label+'. Connect the two selected locators, then validate.');
  }
  function validate(){
    if(!mode || mode.value==='free'){setStatus('Free practice does not apply topology scoring.','success');return;}
    const ex=exercises[stepIndex];
    if(!ex){setStatus('No guided exercise is selected.','error');return;}
    const pair=ex.from+'>'+ex.to;
    if(!connectedPairs.has(pair)){
      setStatus('NOT VALIDATED · First press CONNECT PORTS to create '+ex.from+' → '+ex.to+'.','error');
      return;
    }
    validatedSteps.add(stepIndex);
    setStatus('STEP VALIDATED · '+ex.label+' · '+validatedSteps.size+' / '+exercises.length+' exercises completed. Use NEXT STEP to continue.','success');
  }
  function animateMarkers(){
    if(!cableGroup){raf=0;return;}
    cableGroup.children.forEach(o=>{if(o.userData.ftthCurve && o.geometry?.type==='SphereGeometry'){o.userData.ftthPhase=(o.userData.ftthPhase+.008)%1;o.position.copy(o.userData.ftthCurve.getPointAt(o.userData.ftthPhase));}});
    raf=requestAnimationFrame(animateMarkers);
  }
  function clearCables(){
    if(cableGroup){cableGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){[].concat(o.material).forEach(m=>m.dispose());}});currentRoot?.remove(cableGroup);cableGroup=null;}
    if(raf){cancelAnimationFrame(raf);raf=0;}
    connectedPairs.clear();
    validatedSteps.clear();
    panel?.querySelectorAll('.ftth-lab-muted').forEach((el,i)=>{if(i>0)el.remove();});
    if(status) setStatus('Cable workspace cleared. No connections are currently drawn.');
  }
  window.FTTHCentralOfficeLab={open};
})();
