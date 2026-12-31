import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

(() => {
  const L = window.LockIn;
  if (!L) return;

  const MODEL_URL = 'assets/harry.glb';
  const SKIN_SWATCHES = ['#f5d5be', '#e5b899', '#d29e76', '#c68b59', '#a66d43', '#84502e', '#5e361e'];
  const HAIR_SWATCHES = ['#111114', '#1b1411', '#312118', '#543521', '#784e2c', '#9c7244'];

  let subTab = 'face';
  let threeCtx = null;
  let customModelUrl = null;
  let statusMsg = `Looking for ${MODEL_URL}`;

  function ensureStyles() {
    if (document.getElementById('unit2b-styles')) return;
    const style = document.createElement('style');
    style.id = 'unit2b-styles';
    style.textContent = `
      .locker-grid { display: grid; grid-template-columns: 390px minmax(0, 1fr); gap: 14px; align-items: start; }
      .studio-stage {
        background:
          radial-gradient(ellipse 80% 45% at 50% 10%, rgba(56, 189, 248, 0.22), transparent 70%),
          radial-gradient(ellipse 75% 20% at 50% 94%, rgba(75, 156, 211, 0.26), transparent 75%),
          linear-gradient(180deg, #0b1630 0%, #060d1f 68%, #030712 100%);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .three-viewport {
        width: 100%;
        height: 440px;
        border-radius: 11px;
        overflow: hidden;
        position: relative;
        cursor: grab;
        touch-action: none;
      }
      .three-viewport:active { cursor: grabbing; }
      .three-hint {
        position: absolute;
        bottom: 8px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(5, 9, 20, 0.78);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 3px 10px;
        font-size: 10.5px;
        font-weight: 700;
        color: var(--muted);
        pointer-events: none;
        white-space: nowrap;
      }
      .studio-bar {
        width: 100%;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .subtabs { display: flex; gap: 6px; flex-wrap: wrap; }
      .subtab {
        background: var(--bg-elev);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 11.5px;
        font-weight: 800;
        color: var(--muted);
        cursor: pointer;
      }
      .subtab.active { background: rgba(56, 189, 248, 0.2); border-color: var(--accent-2); color: #fff; }
      .vitals-strip { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .vital-box { background: rgba(5, 9, 20, 0.78); border: 1px solid var(--border); border-radius: 9px; padding: 8px; text-align: center; }
      @media (max-width: 1080px) { .locker-grid { grid-template-columns: 1fr; } }
    `;
    document.head.appendChild(style);
  }

  function applyCustomization(model, av, eq, ring, rim, cam) {
    const jItem = L.getItem ? L.getItem(eq.jersey) : { color: '#6d4734', trim: '#e7d5c9' };
    const hbItem = L.getItem ? L.getItem(eq.headband) : { color: 'none' };

    const skinCol = new THREE.Color(av.skinTone || '#c68b59');
    const hairCol = new THREE.Color(av.hairColor || '#1b1411');
    const jerseyCol = new THREE.Color(jItem.color || '#6d4734');

    const hN = (L.clamp(Number(av.heightIn) || 73, 62, 84) - 62) / 22;
    const wN = (L.clamp(Number(av.weightLbs) || 175, 120, 260) - 120) / 140;

    let matchedParts = 0;

    model.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      obj.frustumCulled = false;
      const key = `${obj.name || ''} ${obj.material.name || ''}`.toLowerCase();
      const mat = obj.material.clone();

      if (key.includes('skin') || key.includes('face') || key.includes('head')) {
        if (mat.color) mat.color.copy(skinCol);
        obj.material = mat;
        matchedParts++;
      } else if (key.includes('hair')) {
        if (mat.color) mat.color.copy(hairCol);
        obj.material = mat;
        matchedParts++;
      } else if (key.includes('jersey') || key.includes('shirt') || key.includes('top') || key.includes('outfit')) {
        if (mat.color) mat.color.copy(jerseyCol);
        obj.material = mat;
        matchedParts++;
      }
    });

    model.position.set(0, 0, 0);
    model.scale.set(1, 1, 1);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);

    const targetHeight = 3.2 + hN * 0.35;
    const maxDim = Math.max(size.y, 0.001);
    const baseScale = targetHeight / maxDim;

    model.scale.set(
      baseScale * (0.95 + wN * 0.14),
      baseScale,
      baseScale * (0.95 + wN * 0.14)
    );
    model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const scaledCenter = new THREE.Vector3();
    const scaledSize = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    scaledBox.getSize(scaledSize);

    model.position.x -= scaledCenter.x;
    model.position.z -= scaledCenter.z;
    model.position.y -= scaledBox.min.y;

   if (cam) {
      const fovRad = THREE.MathUtils.degToRad(cam.fov || 34);
      const dist = (scaledSize.y * 0.62) / Math.tan(fovRad * 0.5);
      cam.position.set(0, scaledSize.y * 0.52, Math.max(2.4, dist));
      cam.lookAt(0, scaledSize.y * 0.48, 0);
      cam.updateProjectionMatrix();
    }

    if (ring && ring.material && ring.material.color) {
      ring.material.color.set(
        hbItem && hbItem.color && hbItem.color !== 'none'
          ? hbItem.color
          : (jItem.color || '#38bdf8')
      );
    }
    if (rim && rim.color) {
      rim.color.set(matchedParts === 0 ? (jItem.trim || '#38bdf8') : '#38bdf8');
    }
  }

  L.dispose3D = () => {
    if (threeCtx) {
      threeCtx.dispose();
      threeCtx = null;
    }
  };

  function init3D(container, statusEl) {
    L.dispose3D();

    const w = container.clientWidth || 350;
    const h = container.clientHeight || 440;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    cam.position.set(0, 2.05, 6.2);
    cam.lookAt(0, 1.85, 0);

    const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    ren.setSize(w, h);
    ren.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(ren.domElement);

    const hint = document.createElement('div');
    hint.className = 'three-hint';
    hint.textContent = 'Drag to rotate 360° · Double-click to reset';
    container.appendChild(hint);

    scene.add(new THREE.AmbientLight('#dbeafe', 0.85));
    const key = new THREE.DirectionalLight('#ffffff', 1.6);
    key.position.set(3.5, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#38bdf8', 1.1);
    rim.position.set(-4, 4, -3.5);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.35, 48),
      new THREE.MeshStandardMaterial({ color: '#0c1b3a', roughness: 0.45, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI * 0.5;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.14, 48),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.01;
    scene.add(ring);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const loader = new GLTFLoader();
    const sourceUrl = customModelUrl || MODEL_URL;
    let activeModel = null;
    let loadedTemplate = null;

    const setStatus = (msg) => {
      statusMsg = msg;
      if (statusEl) statusEl.textContent = msg;
    };

    const mountModel = (template) => {
      if (activeModel) pivot.remove(activeModel);
      activeModel = template.clone(true);
      applyCustomization(activeModel, L.state.avatar, L.state.equipped, ring, rim, cam);
      pivot.add(activeModel);
    };

    setStatus(`Loading ${customModelUrl ? 'local .glb' : MODEL_URL}...`);
    loader.load(
      sourceUrl,
      (gltf) => {
        loadedTemplate = gltf.scene || gltf.scenes?.[0];
        if (!loadedTemplate) {
          setStatus('GLB loaded with no scene root');
          return;
        }
        mountModel(loadedTemplate);
        setStatus(customModelUrl ? 'Custom .glb active' : `${MODEL_URL} active`);
      },
      undefined,
      () => {
        setStatus(`Missing ${MODEL_URL} — drop a .glb to preview`);
      }
    );

    let rotY = 0.25, drag = false, lastX = 0, rafId = 0;
    const onDown = (e) => { drag = true; lastX = e.clientX ?? e.touches?.[0]?.clientX ?? 0; };
    const onMove = (e) => {
      if (!drag) return;
      const x = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
      rotY += (x - lastX) * 0.012;
      lastX = x;
    };
    const onUp = () => { drag = false; };
    const onDbl = () => { rotY = 0.25; };

    container.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    container.addEventListener('dblclick', onDbl);

    const loop = () => {
      rafId = requestAnimationFrame(loop);
      pivot.rotation.y = rotY;
      ren.render(scene, cam);
    };
    loop();

    threeCtx = {
      rebuild() {
        if (loadedTemplate) mountModel(loadedTemplate);
      },
      dispose() {
        cancelAnimationFrame(rafId);
        container.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        container.removeEventListener('dblclick', onDbl);
        ren.dispose();
      }
    };
  }

  L.renderLocker = (container) => {
    ensureStyles();
    const s = L.state;
    const av = s.avatar;
    const vit = L.computeVitals ? L.computeVitals() : { frame: 'Balanced Two-Way', strength: 60, speed: 60, vertical: 60 };
    const hasStore = typeof L.renderStoreHTML === 'function';

    container.innerHTML = `
      <div class="locker-grid">
        <div class="studio-stage">
          <div class="studio-bar">
            <span class="muted" style="font-weight:800;">UNIT 2B · GLB STUDIO</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="btn" id="loadGlbBtn" style="padding:3px 8px;font-size:11px;">Load .GLB</button>
              <span class="vc-tag mono">${L.esc(vit.frame)}</span>
            </div>
          </div>
          <input type="file" id="glbInput" accept=".glb,.gltf,model/gltf-binary,model/gltf+json" hidden />
          <div class="three-viewport" id="threeViewport"></div>
          <div class="muted mono" id="glbStatus" style="width:100%;font-size:11px;text-align:left;">${L.esc(statusMsg)}</div>
          <div class="vitals-strip">
            <div class="vital-box"><div class="muted">STR</div><div class="mono" style="font-weight:900;font-size:16px;" id="vStr">${vit.strength}</div></div>
            <div class="vital-box"><div class="muted">SPD</div><div class="mono" style="font-weight:900;font-size:16px;" id="vSpd">${vit.speed}</div></div>
            <div class="vital-box"><div class="muted">VERT</div><div class="mono" style="font-weight:900;font-size:16px;color:var(--accent-2);" id="vVert">${vit.vertical}</div></div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="subtabs">
            <button type="button" class="subtab ${subTab === 'vitals' ? 'active' : ''}" data-lt="vitals">2A · Vitals</button>
            <button type="button" class="subtab ${subTab === 'face' ? 'active' : ''}" data-lt="face">2B · Face Sculpt</button>
            <button type="button" class="subtab ${subTab === 'hair' ? 'active' : ''}" data-lt="hair">2B · Hair & Skin</button>
            ${hasStore ? `<button type="button" class="subtab ${subTab === 'store' ? 'active' : ''}" data-lt="store">2C · VC Store (${s.vc.toLocaleString()} VC)</button>` : ''}
          </div>
          <div id="lockerSubBody"></div>
        </div>
      </div>
    `;

    const glbInput = document.getElementById('glbInput');
    document.getElementById('loadGlbBtn').onclick = () => glbInput.click();
    glbInput.onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (customModelUrl) URL.revokeObjectURL(customModelUrl);
      customModelUrl = URL.createObjectURL(file);
      init3D(document.getElementById('threeViewport'), document.getElementById('glbStatus'));
      glbInput.value = '';
    };

    const sync = () => {
      const v = L.computeVitals ? L.computeVitals() : vit;
      document.getElementById('vStr').textContent = v.strength;
      document.getElementById('vSpd').textContent = v.speed;
      document.getElementById('vVert').textContent = v.vertical;
      document.getElementById('vcDisplay').textContent = `${s.vc.toLocaleString()} VC`;
      if (L.renderHeadshot) document.getElementById('sidebarHeadshot').innerHTML = L.renderHeadshot();
      document.getElementById('archetypeDisplay').textContent = `${L.computeOVR()} OVR · ${v.frame}`;
      if (threeCtx) threeCtx.rebuild();
      L.save();
    };

    const drawSub = () => {
      container.querySelectorAll('[data-lt]').forEach((b) => b.classList.toggle('active', b.dataset.lt === subTab));
      const body = document.getElementById('lockerSubBody');
      if (subTab === 'vitals') {
        body.innerHTML = `
          <div class="grid-2" style="margin-bottom:10px;">
            <div class="field"><label>Player Name</label><input class="input" id="pName" value="${L.esc(s.player.name)}" /></div>
            <div class="field"><label>Jersey #</label><input class="input mono" id="pJersey" maxlength="3" value="${L.esc(s.player.jersey)}" /></div>
          </div>
          <div style="display:flex;flex-direction:column;gap:11px;">
            <div class="field"><label>Height <span class="mono" id="lHt">${L.fmtHeight(av.heightIn)}</span></label><input class="range" type="range" min="62" max="84" id="rHt" value="${av.heightIn}" /></div>
            <div class="field"><label>Weight <span class="mono" id="lWt">${av.weightLbs} lbs</span></label><input class="range" type="range" min="120" max="260" id="rWt" value="${av.weightLbs}" /></div>
            <div class="field"><label>Body Fat <span class="mono" id="lBf">${av.bodyFat}%</span></label><input class="range" type="range" min="6" max="30" id="rBf" value="${av.bodyFat}" /></div>
          </div>
        `;
        document.getElementById('pName').oninput = (e) => { s.player.name = e.target.value || 'MYPLAYER'; L.save(); };
        document.getElementById('pJersey').oninput = (e) => { s.player.jersey = e.target.value.slice(0, 3); sync(); };
        document.getElementById('rHt').oninput = (e) => { av.heightIn = Number(e.target.value); document.getElementById('lHt').textContent = L.fmtHeight(av.heightIn); sync(); };
        document.getElementById('rWt').oninput = (e) => { av.weightLbs = Number(e.target.value); document.getElementById('lWt').textContent = `${av.weightLbs} lbs`; sync(); };
        document.getElementById('rBf').oninput = (e) => { av.bodyFat = Number(e.target.value); document.getElementById('lBf').textContent = `${av.bodyFat}%`; sync(); };
      } else if (subTab === 'face') {
        const list = [
          ['jawWidth', 'Jaw Width'], ['chinHeight', 'Chin Height'], ['eyeSize', 'Eye Size'], ['eyeSpacing', 'Eye Spacing'],
          ['eyeTilt', 'Eye Tilt'], ['browThick', 'Brow Thickness'], ['noseWidth', 'Nose Width'], ['noseLength', 'Nose Length'],
          ['mouthWidth', 'Mouth Width'], ['lipFull', 'Lip Fullness']
        ];
        body.innerHTML = `<div class="grid-2">${list.map(([k, lbl]) => `
          <div class="field"><label>${lbl} <span class="mono" id="fl_${k}">${av[k]}</span></label><input class="range" type="range" min="0" max="100" data-face="${k}" value="${av[k]}" /></div>`).join('')}</div>`;
        body.querySelectorAll('[data-face]').forEach((el) => {
          el.oninput = () => {
            av[el.dataset.face] = Number(el.value);
            document.getElementById(`fl_${el.dataset.face}`).textContent = av[el.dataset.face];
            sync();
          };
        });
      } else if (subTab === 'hair') {
        body.innerHTML = `
          <div class="grid-2" style="margin-bottom:10px;">
            <div class="field"><label>Hair Style</label><select class="select" id="aHairStyle">
              <option value="messy-wavy-2ab" ${av.hairStyle === 'messy-wavy-2ab' ? 'selected' : ''}>Messy Wavy (2A/2B)</option>
              <option value="swept-flow-2b" ${av.hairStyle === 'swept-flow-2b' ? 'selected' : ''}>Swept Flow (2B)</option>
              <option value="textured-curtain-2a" ${av.hairStyle === 'textured-curtain-2a' ? 'selected' : ''}>Textured Curtain (2A)</option>
              <option value="classic-taper" ${av.hairStyle === 'classic-taper' ? 'selected' : ''}>Classic Taper</option>
              <option value="short-athletic" ${av.hairStyle === 'short-athletic' ? 'selected' : ''}>Short Athletic</option>
            </select></div>
            <div class="field"><label>Facial Hair</label><select class="select" id="aFacial">
              <option value="none" ${av.facialHair === 'none' ? 'selected' : ''}>Clean</option>
              <option value="stubble" ${av.facialHair === 'stubble' ? 'selected' : ''}>Stubble</option>
              <option value="short-beard" ${av.facialHair === 'short-beard' ? 'selected' : ''}>Short Beard</option>
              <option value="goatee" ${av.facialHair === 'goatee' ? 'selected' : ''}>Goatee</option>
            </select></div>
          </div>
          <div class="grid-2" style="margin-bottom:10px;">
            <div class="field"><label>Hair Volume <span class="mono" id="lVol">${av.hairVolume}%</span></label><input class="range" type="range" min="0" max="100" id="rVol" value="${av.hairVolume}" /></div>
            <div class="field"><label>Wave Sweep <span class="mono" id="lSwp">${av.hairSweep}%</span></label><input class="range" type="range" min="0" max="100" id="rSwp" value="${av.hairSweep}" /></div>
          </div>
          <div class="grid-2">
            <div class="field"><label>Skin Tone</label><div class="swatches">${SKIN_SWATCHES.map((c) => `<button type="button" class="swatch ${av.skinTone === c ? 'active' : ''}" data-skin="${c}" style="background:${c};"></button>`).join('')}</div></div>
            <div class="field"><label>Hair Color</label><div class="swatches">${HAIR_SWATCHES.map((c) => `<button type="button" class="swatch ${av.hairColor === c ? 'active' : ''}" data-hair="${c}" style="background:${c};"></button>`).join('')}</div></div>
          </div>
        `;
        document.getElementById('aHairStyle').onchange = (e) => { av.hairStyle = e.target.value; sync(); };
        document.getElementById('aFacial').onchange = (e) => { av.facialHair = e.target.value; sync(); };
        document.getElementById('rVol').oninput = (e) => { av.hairVolume = Number(e.target.value); document.getElementById('lVol').textContent = `${av.hairVolume}%`; sync(); };
        document.getElementById('rSwp').oninput = (e) => { av.hairSweep = Number(e.target.value); document.getElementById('lSwp').textContent = `${av.hairSweep}%`; sync(); };
        body.querySelectorAll('[data-skin]').forEach((b) => b.onclick = () => { av.skinTone = b.dataset.skin; drawSub(); sync(); });
        body.querySelectorAll('[data-hair]').forEach((b) => b.onclick = () => { av.hairColor = b.dataset.hair; drawSub(); sync(); });
      } else if (hasStore) {
        body.innerHTML = L.renderStoreHTML();
        L.bindStoreButtons(body, () => { drawSub(); sync(); });
      }
    };

    container.querySelectorAll('[data-lt]').forEach((b) => b.onclick = () => { subTab = b.dataset.lt; drawSub(); });
    drawSub();
    init3D(document.getElementById('threeViewport'), document.getElementById('glbStatus'));
  };

  if (L.state && L.state.activeTab === 'Locker Room') {
    L.render();
  }
})();
