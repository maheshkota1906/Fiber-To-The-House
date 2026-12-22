(() => {
  'use strict';

  const EMBED_URL = 'hcia-transmission-vr-lab.html?embed=1&app=components&rev=7';

  function boot() {
    let tries = 0;
    const waitForApp = () => {
      const app = window.app;
      if (!app || !app.camera || !app.renderer || !window.THREE) {
        if (++tries < 150) window.setTimeout(waitForApp, 100);
        else console.error('[HCIA UI] Walkthrough app was not ready; floating UI was not initialized.');
        return;
      }
      if (window.__hciaFloatingUI) return;

      // Use a native same-origin iframe panel. This keeps the client UI fully
      // interactive and avoids fragile canvas-texture/pointer-event forwarding.
      const panel = document.createElement('section');
      panel.id = 'hcia-floating-panel';
      panel.setAttribute('aria-label', 'Optical Transmission project controls');
      panel.style.cssText = [
        // Preserve the original full-size centred project workspace.
        'position:fixed', 'left:50%', 'top:50%',
        'transform:translate(-50%,-50%)', 'width:min(1100px,90vw)',
        'height:min(760px,86vh)', 'min-width:min(320px,92vw)',
        'min-height:min(320px,72vh)', 'display:none', 'flex-direction:column',
        'overflow:hidden', 'z-index:120', 'border:1px solid rgba(75,190,235,.82)',
        'border-radius:14px', 'background:#06183a',
        'box-shadow:0 18px 60px rgba(0,0,0,.58)'
      ].join(';');
      // Enforce the original centred, full-size modal even if host CSS contains
      // older docked-panel rules.
      [
        ['position','fixed'], ['left','50%'], ['right','auto'], ['top','50%'], ['bottom','auto'],
        ['transform','translate(-50%,-50%)'], ['width','min(1100px,90vw)'],
        ['height','min(760px,86vh)'], ['max-width','90vw'], ['max-height','86vh']
      ].forEach(([property,value]) => panel.style.setProperty(property,value,'important'));

      const bar = document.createElement('div');
      bar.style.cssText = 'height:42px;flex:0 0 42px;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 16px;background:linear-gradient(90deg,#082b4b,#0b4164);color:#eafaff;font:700 12px Inter,Arial,sans-serif;letter-spacing:.04em';
      const heading = document.createElement('span');
      heading.textContent = 'OPTICAL TRANSMISSION · PROJECT CONTROLS';
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = '✕  Close';
      close.setAttribute('aria-label', 'Close HCIA interface');
      close.style.cssText = 'border:1px solid rgba(190,230,255,.35);border-radius:7px;background:rgba(2,18,35,.72);color:#fff;padding:6px 10px;font:600 12px Inter,Arial,sans-serif;cursor:pointer';
      bar.append(heading, close);

      const iframe = document.createElement('iframe');
      iframe.title = 'Optical Transmission project interactive workspace';
      iframe.src = EMBED_URL;
      iframe.allow = 'clipboard-read; clipboard-write';
      iframe.style.cssText = 'display:block;flex:1 1 auto;width:100%;height:calc(100% - 42px);min-height:0;border:0;background:#06183a';
      panel.append(bar, iframe);
      document.body.appendChild(panel);

      // A small in-scene control gives learners a visible alternative to the U key.
      const openButton = document.createElement('button');
      openButton.type = 'button';
      openButton.textContent = '▦  OPEN PROJECT UI  ·  U';
      openButton.setAttribute('aria-label', 'Open Components and Procedures. Keyboard shortcut: U');
      openButton.title = 'Click to open Components and Procedures, or press U';
      openButton.style.cssText = 'position:fixed;right:22px;bottom:22px;z-index:110;border:2px solid rgba(125,220,255,.95);border-radius:11px;background:linear-gradient(135deg,#0b4164,#087eaf);color:#fff;padding:14px 20px;font:800 14px Inter,Arial,sans-serif;letter-spacing:.045em;box-shadow:0 6px 22px rgba(0,0,0,.48);cursor:pointer;display:none';
      document.body.appendChild(openButton);

      let isOpen = false;
      function setOpen(open) {
        isOpen = !!open;
        panel.style.display = isOpen ? 'flex' : 'none';
        panel.setAttribute('aria-hidden', String(!isOpen));
        openButton.style.display = isOpen ? 'none' : ((app.currentState === 'explore' || app.currentState === 'inspect') ? 'block' : 'none');

        // Cursor policy:
        // - UI open: release pointer lock so the user can click UI controls.
        // - UI closed while walking: restore pointer lock so the cursor is
        //   hidden and mouse movement controls the player's view.
        // - Component inspector: keep cursor available for the existing
        //   inspector controls, exactly as the original walkthrough behaves.
        if (app.pointerControls) {
          if (isOpen && app.pointerControls.isLocked) {
            app.pointerControls.unlock();
          } else if (!isOpen && app.currentState === 'explore' &&
                     !app.selectedProduct && !app.pointerControls.isLocked) {
            app.pointerControls.lock();
          }
        }
      }

      close.addEventListener('click', () => setOpen(false));
      openButton.addEventListener('click', () => setOpen(true));

      // Press U during the walkthrough to bring the project workspace directly
      // in front of the player's view. No corner "Show Project UI" button.
      const onProjectUiKey = (event) => {
        if (event.code !== 'KeyU' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
        const target = event.target;
        if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
        if (app.currentState !== 'explore' && app.currentState !== 'inspect') return;
        event.preventDefault();
        setOpen(!isOpen);
      };
      window.addEventListener('keydown', onProjectUiKey);

      const originalSetAppState = app.setAppState.bind(app);
      app.setAppState = function (nextState) {
        const result = originalSetAppState.apply(app, arguments);
        // Entering or leaving 3D inspection must not open the project UI.
        // Keep its current visibility; close only when returning to non-walkthrough screens.
        if (nextState !== 'explore' && nextState !== 'inspect') setOpen(false);
        else openButton.style.display = isOpen ? 'none' : 'block';
        return result;
      };

      // Do not let the walkthrough re-lock the mouse while the HCIA panel is open.
      openButton.style.display = (app.currentState === 'explore' || app.currentState === 'inspect') ? 'block' : 'none';

      if (app.pointerControls && typeof app.pointerControls.lock === 'function') {
        const originalLock = app.pointerControls.lock.bind(app.pointerControls);
        app.pointerControls.lock = function () {
          if (!isOpen) return originalLock();
        };
      }

      // Start with the 3D scene unobstructed. Learners open the panel with U or the scene button.

      window.__hciaFloatingUI = {
        get visible() { return isOpen; },
        get connected() { return iframe.contentDocument?.readyState === 'complete'; },
        show: () => setOpen(true),
        hide: () => setOpen(false),
        toggle: () => setOpen(!isOpen),
        openButton,
        iframe
      };

      const sendToLab = (type, payload = {}) => {
        if (iframe.contentWindow) iframe.contentWindow.postMessage({ source: 'optical-transmission-host', type, ...payload }, location.origin);
      };
      const serializeProduct = (p) => p ? ({
        id:p.id, name:p.name, nodeName:p.modelRoot && p.modelRoot.name || '',
        category:p.category, manufacturer:p.manufacturer || '',
        description:p.description || '',
        descriptionEnglish:p.descriptionEnglish || p.description || '',
        descriptionArabic:p.descriptionArabic || ''
      }) : null;
      const publishProducts = () => {
        const products=app.currentLevel && Array.isArray(app.currentLevel.products)?app.currentLevel.products.map(serializeProduct).filter(Boolean):[];
        sendToLab('products',{products});
        sendToLab('selection',{product:serializeProduct(app.selectedProduct)});
      };
      const onLabMessage=(event)=>{
        if(event.source!==iframe.contentWindow||event.origin!==location.origin)return;
        const msg=event.data||{};if(msg.source!=='optical-transmission-lab')return;
        if(msg.type==='ready'||msg.type==='request-products'){publishProducts();return;}
        if(msg.type==='select'){
          const products=app.currentLevel&&app.currentLevel.products||[];
          const product=products.find(p=>String(p.id)===String(msg.id));
          if(!product||!product.modelRoot)return;
          if(app.currentState==='welcome'&&typeof app.setAppState==='function')app.setAppState('explore');
          app.selectObject(product.modelRoot, { source: 'project-ui' });
          return;
        }
        if(msg.type==='focus'){
          if(app.selectedProduct&&typeof app.focusCameraOnProduct==='function') {
            app.focusCameraOnProduct();
          }
          return;
        }
        if(msg.type==='deselect'){if(app.selectedProduct&&typeof app.deselectProduct==='function')app.deselectProduct(true);return;}
      };
      window.addEventListener('message',onLabMessage);
      const originalSelectObject=app.selectObject.bind(app);
      app.selectObject=function(root){const result=originalSelectObject.apply(app,arguments);sendToLab('selection',{product:serializeProduct(app.selectedProduct)});return result;};
      const originalDeselectProduct=app.deselectProduct.bind(app);
      app.deselectProduct=function(){const result=originalDeselectProduct.apply(app,arguments);sendToLab('clear-selection');return result;};
      const originalLoadLevel=app.loadLevel.bind(app);
      app.loadLevel=function(level){const result=originalLoadLevel.apply(app,arguments);window.setTimeout(publishProducts,0);return result;};
      window.setTimeout(publishProducts,0);

      iframe.addEventListener('load', () => {
        try {
          const style = iframe.contentDocument.createElement('style');
          style.textContent = '#returnAcademy{display:none!important}';
          iframe.contentDocument.head.appendChild(style);
        } catch (error) {
          console.warn('[HCIA UI] Could not apply embedded-page cleanup:', error);
        }
      });
      console.info('[HCIA UI] Project panel starts hidden. Press U or click PROJECT UI to open it.');
    };

    waitForApp();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
