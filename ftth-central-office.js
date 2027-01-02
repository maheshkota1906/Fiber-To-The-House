/* FTTH Central Office — 3D drag-and-drop port connection lab. */
(() => {
  'use strict';
  const GROUPS = [
    { key:'ODF', title:'ODF Cabinet', prefix:'ODF_PortLocater_' },
    { key:'OLT', title:'Huawei MA5800 X17 OLT', prefix:'OLT_PortLocater_' },
    { key:'DCN', title:'DCN Switch', prefix:'DCN_SwitchPort_' }
  ];
  const exercises = [
    ...[1,2,3,4].map(n=>({from:'ODF_PortLocater_0'+n,to:'OLT_PortLocater_0'+n,label:'ODF → OLT · Port 0'+n})),
    ...[1,2,3,4].map(n=>({from:'DCN_SwitchPort_0'+n,to:'OLT_PortLocater_0'+n,label:'DCN Switch → OLT · Port 0'+n}))
  ];
  const style=document.createElement('style');
  style.textContent=`
    #ftth-central-port-lab{position:fixed;z-index:130;right:18px;top:50%;transform:translateY(-50%);width:min(370px,calc(100vw - 24px));max-height:82vh;overflow:auto;padding:17px;border:1px solid #43c9ef88;border-radius:15px;background:rgba(3,19,32,.97);color:#eafaff;font:13px/1.45 Inter,Arial,sans-serif;box-shadow:0 18px 60px #0009}
    #ftth-central-port-lab[hidden]{display:none!important}#ftth-central-port-lab h2{font-size:18px;font-weight:800;margin:0 0 5px}
    #ftth-central-port-lab p{color:#a9c8d8;margin:7px 0 12px}#ftth-central-port-lab button,#ftth-central-port-lab select{font:700 11px Inter,Arial,sans-serif;border-radius:8px;padding:9px;border:1px solid #39718a;background:#0c344c;color:#eafaff;cursor:pointer}
    #ftth-central-port-lab button.primary{background:#1bc4e8;color:#062333}#ftth-central-port-lab .lab-row{display:flex;gap:7px;justify-content:space-between;margin:8px 0}
    #ftth-central-port-lab .lab-status{padding:10px;border-radius:8px;background:#071a29;color:#bdeeff;min-height:42px}
    #ftth-central-port-lab .lab-status.error{color:#ffb6b6}#ftth-central-port-lab .lab-status.success{color:#91f1c5}
    #ftth-central-port-lab .lab-muted{font-size:10px;color:#8caebe}#ftth-central-port-lab .lab-progress{height:5px;background:#153448;border-radius:5px;overflow:hidden;margin:8px 0}#ftth-central-port-lab .lab-progress span{display:block;height:100%;background:#20dfff;width:0}
    @media(max-width:620px){#ftth-central-port-lab{top:auto;bottom:10px;right:10px;transform:none;width:calc(100vw - 20px);max-height:58vh}}
  `;
  document.head.appendChild(style);
  let panel,status,progressText,progressBar,mode,currentApp,currentRoot,handles=[],handleGroup=null,cableGroup=null,preview=null,raycaster=null,ndc=null,dragSource=null,dragPointer=null,stepIndex=0,raf=0;
  const connected=new Set(),validated=new Set();
  function ensurePanel(){
    if(panel)return;
    panel=document.createElement('section');panel.id='ftth-central-port-lab';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','3D Central Office port connection lab');
    panel.innerHTML=`
      <div class="lab-row"><span class="lab-muted">CENTRAL OFFICE · INTERACTIVE PRACTICAL</span><button data-close>✕</button></div>
      <h2>3D PORT CONNECTION LAB</h2>
      <p>Drag from a glowing port on the 3D equipment and release over the destination port. The cable snaps into place.</p>
      <div class="lab-row"><strong data-step>GUIDED STEP 1 / 8</strong><select data-mode><option value="guided">Guided training</option><option value="free">Free practice</option></select></div>
      <div class="lab-progress"><span data-progress></span></div>
      <div class="lab-status" data-status>Preparing 3D port handles…</div>
      <div class="lab-row"><button data-prev>PREVIOUS</button><button data-next>NEXT</button><button class="primary" data-validate>VALIDATE</button></div>
      <div class="lab-row"><button data-clear>CLEAR CONNECTIONS</button><button data-close> CLOSE LAB </button></div>
      <p class="lab-muted">Guided port pairs are provisional matching-number exercises. Confirm the actual ODF/OLT/DCN wiring against your approved network diagram before using this as a production wiring reference.</p>`;
    document.body.appendChild(panel);status=panel.querySelector('[data-status]');progressText=panel.querySelector('[data-step]');progressBar=panel.querySelector('[data-progress]');mode=panel.querySelector('[data-mode]');
    panel.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',close));
    panel.querySelector('[data-prev]').addEventListener('click',()=>setStep(stepIndex-1));
    panel.querySelector('[data-next]').addEventListener('click',()=>setStep(stepIndex+1));
    panel.querySelector('[data-validate]').addEventListener('click',validate);
    panel.querySelector('[data-clear]').addEventListener('click',clearConnections);
    mode.addEventListener('change',()=>{if(mode.value==='guided')setStep(stepIndex);else setStatus('Free practice: drag any source port to any different destination port.','');});
  }
  function setStatus(t,k=''){status.textContent=t;status.className='lab-status'+(k?' '+k:'');}
  function scan(root){
    const found=[];root.updateMatrixWorld(true);
    root.traverse(o=>{const g=GROUPS.find(x=>o.name&&o.name.startsWith(x.prefix));if(!g||!/_0[1-4]$/.test(o.name))return;const w=new THREE.Vector3();o.getWorldPosition(w);found.push({name:o.name,title:g.title,group:g.key,local:root.worldToLocal(w.clone())});});
    return found.sort((a,b)=>GROUPS.findIndex(g=>g.key===a.group)-GROUPS.findIndex(g=>g.key===b.group)||a.name.localeCompare(b.name));
  }
  function makeHandle(p){
    const group=new THREE.Group();group.position.copy(p.local);group.name='FTTH_Drag_Port_'+p.name;
    const outer=new THREE.Mesh(new THREE.SphereGeometry(.085,16,12),new THREE.MeshBasicMaterial({color:p.group==='ODF'?0x25dfff:p.group==='OLT'?0x4dffb0:0xffc857,transparent:true,opacity:.24,depthTest:false}));
    const core=new THREE.Mesh(new THREE.SphereGeometry(.035,12,10),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false}));
    outer.renderOrder=1001;core.renderOrder=1002;group.add(outer,core);group.userData.portName=p.name;group.userData.portGroup=p.group;handleGroup.add(group);handles.push(group);
  }
  function addCable(from,to){
    if(!cableGroup){cableGroup=new THREE.Group();cableGroup.name='FTTH_DragDrop_Cables';currentRoot.add(cableGroup);}
    const a=from.position.clone(),b=to.position.clone(),mid1=a.clone().lerp(b,.28).add(new THREE.Vector3(0,.12,0)),mid2=a.clone().lerp(b,.72).add(new THREE.Vector3(0,.12,0));
    const curve=new THREE.CatmullRomCurve3([a,mid1,mid2,b]);
    const cable=new THREE.Mesh(new THREE.TubeGeometry(curve,40,.018,8,false),new THREE.MeshStandardMaterial({color:0x101820,roughness:.7,metalness:.08}));
    cableGroup.add(cable);
    const marker=new THREE.Mesh(new THREE.SphereGeometry(.026,10,8),new THREE.MeshBasicMaterial({color:0x20dfff}));
    marker.userData.curve=curve;marker.userData.phase=0;cableGroup.add(marker);
    connected.add(from.userData.portName+'>'+to.userData.portName);
    if(!raf)animate();
    return true;
  }
  function updatePreview(point){
    if(!preview||!dragSource)return;
    const a=dragSource.position.clone(),b=point.clone(),curve=new THREE.CatmullRomCurve3([a,a.clone().lerp(b,.35).add(new THREE.Vector3(0,.12,0)),a.clone().lerp(b,.7).add(new THREE.Vector3(0,.12,0)),b]);
    preview.geometry.dispose();preview.geometry=new THREE.TubeGeometry(curve,24,.014,6,false);
  }
  function pointerNdc(e){const r=currentApp.renderer.domElement.getBoundingClientRect();ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);}
  function hitHandle(e){pointerNdc(e);raycaster.setFromCamera(ndc,currentApp.camera);const hits=raycaster.intersectObjects(handles,true);for(const h of hits){let o=h.object;while(o&&o.parent!==handleGroup)o=o.parent;if(o&&o.userData.portName)return o;}return null;}
  function localPoint(e){pointerNdc(e);raycaster.setFromCamera(ndc,currentApp.camera);const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);const out=new THREE.Vector3();raycaster.ray.intersectPlane(plane,out);return out;}
  function onDown(e){
    if(panel.hidden||!currentApp||currentApp.currentLevel?.ftthRoomKey!=='central-office'||e.button!==0)return;
    const h=hitHandle(e);if(!h)return;
    e.preventDefault();e.stopImmediatePropagation();dragSource=h;dragPointer=e.pointerId;
    currentApp.isMouseDraggingLook=false;currentApp.isInspectDragging=false;
    const g=new THREE.Group();g.name='FTTH_Cable_Preview';currentRoot.add(g);
    const m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0x20dfff,transparent:true,opacity:.85}));g.add(m);preview=m;currentRoot.userData.ftthPreviewGroup=g;
    try{currentApp.renderer.domElement.setPointerCapture(e.pointerId);}catch(_){}
    setStatus('Dragging from '+h.userData.portName+' · release on a highlighted destination port.');
  }
  function onMove(e){
    if(!dragSource||e.pointerId!==dragPointer)return;
    e.preventDefault();e.stopImmediatePropagation();
    const target=hitHandle(e);const p=target?target.position:localPoint(e);if(p)updatePreview(p);
    handles.forEach(h=>{h.scale.setScalar(h===target?1.55:1);});
  }
  function onUp(e){
    if(!dragSource||e.pointerId!==dragPointer)return;
    e.preventDefault();e.stopImmediatePropagation();
    const target=hitHandle(e),from=dragSource;
    if(preview){const g=currentRoot.userData.ftthPreviewGroup;g?.parent?.remove(g);g?.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});preview=null;currentRoot.userData.ftthPreviewGroup=null;}
    handles.forEach(h=>h.scale.setScalar(1));dragSource=null;dragPointer=null;
    if(target&&target!==from){
      const pair=from.userData.portName+'>'+target.userData.portName;
      if(connected.has(pair)){setStatus('That cable is already connected.','error');return;}
      addCable(from,target);
      setStatus('CABLE SNAPPED · '+from.userData.portName+' → '+target.userData.portName,'success');
    }else setStatus('No destination port selected. Drag again and release on a glowing port.','error');
  }
  function installInput(){
    const canvas=currentApp.renderer.domElement;
    canvas.addEventListener('pointerdown',onDown,true);window.addEventListener('pointermove',onMove,true);window.addEventListener('pointerup',onUp,true);
  }
  function removeInput(){if(!currentApp)return;const c=currentApp.renderer.domElement;c.removeEventListener('pointerdown',onDown,true);window.removeEventListener('pointermove',onMove,true);window.removeEventListener('pointerup',onUp,true);}
  function setStep(n){
    stepIndex=Math.max(0,Math.min(exercises.length-1,n));const ex=exercises[stepIndex];
    if(mode.value==='guided'){const from=handles.find(h=>h.userData.portName===ex.from),to=handles.find(h=>h.userData.portName===ex.to);handles.forEach(h=>{const active=h===from||h===to;h.scale.setScalar(active?1.35:1);});setStatus('STEP '+(stepIndex+1)+' / 8 · Drag '+ex.from+' onto '+ex.to+'.');}
    progressText.textContent='GUIDED STEP '+(stepIndex+1)+' / 8';progressBar.style.width=(validated.size/8*100)+'%';
  }
  function validate(){
    if(mode.value==='free'){setStatus('Free practice has no guided score.','success');return;}
    const ex=exercises[stepIndex],pair=ex.from+'>'+ex.to;
    if(!connected.has(pair)){setStatus('NOT VALIDATED · Drag '+ex.from+' onto '+ex.to+' first.','error');return;}
    validated.add(stepIndex);progressBar.style.width=(validated.size/8*100)+'%';
    if(validated.size===8)setStatus('TRAINING COMPLETE · All eight guided connections validated.','success');
    else setStatus('VALIDATED · '+validated.size+' / 8 connections complete. Continue to the next step.','success');
  }
  function animate(){
    if(!cableGroup){raf=0;return;}
    cableGroup.children.forEach(o=>{if(o.userData.curve){o.userData.phase=(o.userData.phase+.006)%1;o.position.copy(o.userData.curve.getPointAt(o.userData.phase));}});
    raf=requestAnimationFrame(animate);
  }
  function clearConnections(){
    if(cableGroup){cableGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});cableGroup.parent?.remove(cableGroup);cableGroup=null;}
    connected.clear();validated.clear();progressBar.style.width='0%';if(raf){cancelAnimationFrame(raf);raf=0;}
    setStatus('All training cables cleared.');
  }
  function close(){if(panel)panel.hidden=true;handles.forEach(h=>h.scale.setScalar(1));}
  function open(app){
    ensurePanel();
    if(!app?.currentLevel||app.currentLevel.ftthRoomKey!=='central-office'){setStatus('Enter the Central Office first.','error');return;}
    if(currentApp)removeInput();
    currentApp=app;currentRoot=app.currentLevel.rootGroup;
    if(handleGroup){handleGroup.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});handleGroup.parent?.remove(handleGroup);}
    clearConnections();handles=[];handleGroup=new THREE.Group();handleGroup.name='FTTH_Port_Drag_Handles';currentRoot.add(handleGroup);
    const points=scan(currentRoot);points.forEach(makeHandle);
    raycaster=new THREE.Raycaster();ndc=new THREE.Vector2();panel.hidden=false;mode.value='guided';installInput();
    const counts=GROUPS.map(g=>g.key+' '+points.filter(p=>p.group===g.key).length+'/4').join(' · ');
    if(points.length!==12)setStatus('PORT SCAN: '+counts+'. Check the GLB locator names.','error');
    else{setStatus('12 3D port handles ready · '+counts,'success');setStep(0);}
  }
  window.FTTHCentralOfficeLab={open,close};
})();
