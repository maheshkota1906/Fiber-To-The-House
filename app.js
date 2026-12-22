(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const ASSETS = [
    { id: "environment", label: "Environment", file: "Assets/Environment.glb" },
    { id: "central-office", label: "Central Office", file: "Assets/CentralOffice.glb" },
    { id: "house", label: "House", file: "Assets/House.glb" }
  ];

  let scene, camera, renderer, clock, raycaster, mouse;
  let loaded = new Map(), selected = null, highlightedMaterials = [];
  let yaw = 0, pitch = 0, dragging = false, pointerDown = null;
  let lastPointer = {x:0,y:0}, pointerActive = false;
  const keys = Object.create(null);
  const state = { speed: 4.2, eyeHeight: 1.7, spawn: new THREE.Vector3(0,1.7,5), entered:false };

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x102334);
    scene.fog = new THREE.Fog(0x102334, 35, 180);
    camera = new THREE.PerspectiveCamera(70, innerWidth/innerHeight, .05, 2500);
    camera.position.copy(state.spawn);
    renderer = new THREE.WebGLRenderer({antialias:true, alpha:false});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));
    renderer.setSize(innerWidth,innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    $("canvas-container").appendChild(renderer.domElement);
    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    scene.add(new THREE.HemisphereLight(0xd8f3ff,0x294052,1.35));
    const sun = new THREE.DirectionalLight(0xffffff,1.7);
    sun.position.set(-25,45,20); sun.castShadow = true; scene.add(sun);
    const fill = new THREE.DirectionalLight(0x63c9f0,.45);
    fill.position.set(20,12,-20); scene.add(fill);

    bindUI(); bindMovement(); animate(); updateAssetCount();
    // Auto-load the configured assets when the user has uploaded them to GitHub.
    loadConfiguredAssets();
  }

  function bindUI() {
    $("enter-button").onclick = () => {
      state.entered = true;
      $("welcome").classList.add("hidden");
      toast("FTTH walkthrough ready. Load your GLB files to begin.");
      $("reticle").style.display = "block";
    };
    $("brand-home").onclick = () => {
      $("welcome").classList.remove("hidden");
      $("reticle").style.display = "none";
      document.exitPointerLock?.();
    };
    $("load-assets").onclick = () => $("asset-input").click();
    $("asset-input").addEventListener("change", e => {
      const files = [...e.target.files];
      files.forEach(file => {
        const key = classifyFile(file.name);
        loadGLB(file, key, file.name);
      });
      e.target.value = "";
    });
    $("reset-view").onclick = resetView;
    $("help-button").onclick = toggleHelp;
    $("close-help").onclick = () => $("help-panel").classList.add("hidden");
    $("close-panel").onclick = clearSelection;
    $("clear-button").onclick = clearSelection;
    $("focus-button").onclick = focusSelected;
    $("canvas-container").addEventListener("click", onCanvasClick);
    $("canvas-container").addEventListener("pointerdown", e => {
      pointerDown = {x:e.clientX,y:e.clientY};
    });
    window.addEventListener("keydown", e => {
      if (e.code === "KeyU" && !isTyping(e.target)) toggleHelp();
      if (e.code === "Escape") document.exitPointerLock?.();
      keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);
    window.addEventListener("blur", () => Object.keys(keys).forEach(k => keys[k]=false));
    window.addEventListener("resize", onResize);
  }

  function bindMovement() {
    const canvas = renderer.domElement;
    canvas.addEventListener("click", () => {
      if (state.entered && !$("asset-panel").classList.contains("open") &&
          $("help-panel").classList.contains("hidden")) canvas.requestPointerLock?.();
    });
    document.addEventListener("pointerlockchange", () => {
      pointerActive = document.pointerLockElement === canvas;
    });
    document.addEventListener("mousemove", e => {
      if (!pointerActive) return;
      yaw -= e.movementX * .0022;
      pitch -= e.movementY * .0022;
      pitch = Math.max(-1.25,Math.min(1.25,pitch));
    });
  }

  function isTyping(el) { return el && /INPUT|TEXTAREA|SELECT/.test(el.tagName); }
  function toggleHelp() {
    const panel = $("help-panel");
    panel.classList.toggle("hidden");
    if (!panel.classList.contains("hidden")) document.exitPointerLock?.();
  }

  function classifyFile(name) {
    const n = name.toLowerCase().replace(/[\s_-]/g,"");
    if (n.includes("central") || n.includes("office") || n.includes("olt")) return "central-office";
    if (n.includes("house") || n.includes("home") || n.includes("residential")) return "house";
    return "environment";
  }

  function loadConfiguredAssets() {
    ASSETS.forEach(asset => loadGLB(asset.file,asset.id,asset.label,true));
  }

  function loadGLB(source,key,label,quiet=false) {
    if (!source) return;
    const isFile = source instanceof File;
    const url = isFile ? URL.createObjectURL(source) : source;
    const loader = new THREE.GLTFLoader();
    const draco = new THREE.DRACOLoader();
    draco.setDecoderPath("https://www.gstatic.com/draco/v1/decoders/");
    loader.setDRACOLoader(draco);
    if (!quiet) showLoading(label);
    loader.load(url, gltf => {
      const root = gltf.scene;
      root.name = label || key;
      root.userData.ftthAssetId = key;
      root.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          o.userData.originalMaterial = o.material;
        }
      });
      if (loaded.has(key)) scene.remove(loaded.get(key));
      loaded.set(key,root); scene.add(root);
      if (loaded.size === 1) frameAll();
      updateAssetCount();
      hideLoading();
      toast(`${label || key} loaded successfully.`);
      if (isFile) URL.revokeObjectURL(url);
    }, xhr => {
      if (xhr.total) setProgress(xhr.loaded/xhr.total*100);
    }, err => {
      hideLoading();
      if (!quiet) toast(`Unable to load ${label}. Check the file and try again.`);
      console.warn("FTTH GLB load error:",url,err);
      if (isFile) URL.revokeObjectURL(url);
    });
  }

  function onCanvasClick(e) {
    if (!state.entered || (pointerDown && Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>5)) return;
    if (pointerActive) return;
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX-rect.left)/rect.width)*2-1;
    mouse.y = -((e.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(mouse,camera);
    const roots = [...loaded.values()];
    const hits = raycaster.intersectObjects(roots,true);
    if (!hits.length) { clearSelection(); return; }
    let obj = hits[0].object;
    while (obj.parent && !obj.userData.originalMaterial && obj.parent !== scene) obj = obj.parent;
    selectObject(obj,hits[0]);
  }

  function selectObject(obj,hit) {
    clearHighlight();
    selected = obj;
    const original = obj.userData.originalMaterial || obj.material;
    const apply = material => {
      const m = material.clone();
      if (m.emissive) { m.emissive = new THREE.Color(0x00b8ed); m.emissiveIntensity = .65; }
      else m.color?.set(0x72dfff);
      highlightedMaterials.push({obj,original:material,highlight:m});
      return m;
    };
    obj.material = Array.isArray(original) ? original.map(apply) : apply(original);
    const root = findAssetRoot(obj);
    const title = obj.name || root?.name || "FTTH Component";
    $("asset-name").textContent = title;
    const meshCount = countMeshes(obj);
    const position = hit?.point ? ` · Position ${hit.point.x.toFixed(1)}, ${hit.point.y.toFixed(1)}, ${hit.point.z.toFixed(1)}` : "";
    $("asset-meta").textContent = `${meshCount} mesh${meshCount===1?"":"es"} selected${position}. Add component descriptions in the asset information configuration as your model hierarchy becomes available.`;
    $("asset-panel").classList.add("open");
    document.exitPointerLock?.();
  }

  function findAssetRoot(obj) {
    let p=obj;
    while (p.parent && p.parent!==scene) p=p.parent;
    return p;
  }
  function countMeshes(o) { let n=0; o.traverse?.(x=>{if(x.isMesh)n++;}); return n || (o.isMesh?1:0); }

  function clearHighlight() {
    highlightedMaterials.forEach(({obj,original,highlight}) => {
      if (obj.material === highlight) obj.material = original;
      else if (Array.isArray(obj.material)) obj.material = obj.material.map(m=>m===highlight?original:m);
      highlight.dispose?.();
    });
    highlightedMaterials=[];
    selected=null;
  }
  function clearSelection() { clearHighlight(); $("asset-panel").classList.remove("open"); }

  function focusSelected() {
    if (!selected) return;
    const box = new THREE.Box3().setFromObject(selected);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const distance = Math.max(size.x,size.y,size.z)*2.3+1.5;
    camera.position.copy(center).add(new THREE.Vector3(0,Math.max(size.y*.35,.5),distance));
    yaw = Math.atan2(center.x-camera.position.x,center.z-camera.position.z);
    pitch = 0;
  }

  function frameAll() {
    const box = new THREE.Box3();
    loaded.forEach(root=>box.expandByObject(root));
    if (box.isEmpty()) return;
    const center=box.getCenter(new THREE.Vector3()), size=box.getSize(new THREE.Vector3());
    const max=Math.max(size.x,size.y,size.z)||10;
    state.spawn.set(center.x,box.min.y+state.eyeHeight,center.z+Math.max(max*1.15,6));
    camera.position.copy(state.spawn); yaw=Math.PI; pitch=0;
  }
  function resetView() { if(loaded.size) frameAll(); else {camera.position.copy(state.spawn);yaw=0;pitch=0;} }

  function update(dt) {
    if (!state.entered || !loaded.size || pointerActive===false) return;
    const forward=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0);
    const strafe=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
    if (!forward && !strafe) return;
    const f=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
    const r=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));
    camera.position.addScaledVector(f,forward*state.speed*dt);
    camera.position.addScaledVector(r,strafe*state.speed*dt);
    camera.rotation.order="YXZ"; camera.rotation.y=yaw; camera.rotation.x=pitch;
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt=Math.min(clock.getDelta(),.05);
    update(dt);
    renderer.render(scene,camera);
  }
  function onResize() {
    camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  }
  function showLoading(label) {
    $("loading-title").textContent=`Loading ${label}`;
    $("loading").classList.remove("hidden"); setProgress(0);
  }
  function hideLoading() { $("loading").classList.add("hidden"); }
  function setProgress(v) { $("progress-bar").style.width=`${Math.max(0,Math.min(100,v))}%`; $("loading-detail").textContent=`${Math.round(v)}%`; }
  let toastTimer;
  function toast(message) {
    const el=$("toast"); el.textContent=message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),3000);
  }
  function updateAssetCount() {
    $("asset-count").textContent=`${loaded.size} / 3 GLB ASSETS LOADED`;
    $("scene-status").innerHTML=`<span class="status-dot"></span> ${loaded.size?"SCENE LOADED":"SCENE READY"}`;
  }

  init();
})();