(() => {
  const L = window.LockIn;
  if (!L) return;

  const SKIN_SWATCHES = ['#f5d5be', '#e5b899', '#d29e76', '#c68b59', '#a66d43', '#84502e', '#5e361e'];
  const HAIR_SWATCHES = ['#111114', '#1b1411', '#312118', '#543521', '#784e2c', '#9c7244'];

  let subTab = 'face';
  let threeCtx = null;

  function ensureStyles() {
    if (document.getElementById('unit2b-styles')) return;
    const style = document.createElement('style');
    style.id = 'unit2b-styles';
    style.textContent = `
      .locker-grid { display: grid; grid-template-columns: 380px minmax(0, 1fr); gap: 14px; align-items: start; }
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
        height: 430px;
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
        background: rgba(5, 9, 20, 0.75);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 3px 10px;
        font-size: 10.5px;
        font-weight: 700;
        color: var(--muted);
        pointer-events: none;
        white-space: nowrap;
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

  function capsuleLimb(radiusTop, radiusBottom, length, mat, segments = 16) {
    const g = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, length, segments), mat);
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(radiusTop, segments, 12), mat);
    capTop.position.y = length * 0.5;
    const capBot = new THREE.Mesh(new THREE.SphereGeometry(radiusBottom, segments, 12), mat);
    capBot.position.y = -length * 0.5;
    g.add(cyl, capTop, capBot);
    return g;
  }

  function makeBadgeTex(jerseyColor, trimColor, num) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = trimColor && trimColor !== jerseyColor ? trimColor : '#ffffff';
    g.font = '900 156px system-ui, -apple-system, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(num || '27').slice(0, 3), 128, 134);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function buildPlayerMesh(av, player, eq) {
    const root = new THREE.Group();
    const jItem = L.getItem ? L.getItem(eq.jersey) : { color: '#6d4734', trim: '#e7d5c9' };
    const sItem = L.getItem ? L.getItem(eq.shorts) : { color: '#0f172a', trim: '#334155' };
    const hbItem = L.getItem ? L.getItem(eq.headband) : { color: 'none' };

    const hN = (L.clamp(Number(av.heightIn) || 73, 62, 84) - 62) / 22;
    const wN = (L.clamp(Number(av.weightLbs) || 175, 120, 260) - 120) / 140;
    const bN = (L.clamp(Number(av.bodyFat) || 13, 6, 30) - 6) / 24;

    const skinM = new THREE.MeshStandardMaterial({ color: av.skinTone || '#c68b59', roughness: 0.48, metalness: 0.04 });
    const hairM = new THREE.MeshStandardMaterial({ color: av.hairColor || '#1b1411', roughness: 0.84, metalness: 0.02 });
    const jerM = new THREE.MeshStandardMaterial({ color: jItem.color || '#6d4734', roughness: 0.6, metalness: 0.05 });
    const trimM = new THREE.MeshStandardMaterial({ color: jItem.trim || '#e7d5c9', roughness: 0.45 });
    const shoM = new THREE.MeshStandardMaterial({ color: sItem.color || '#0f172a', roughness: 0.7 });
    const snkM = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.36 });
    const solM = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });

    const tX = 0.92 + wN * 0.22 + (1 - bN) * 0.06;
    const wX = 0.78 + wN * 0.2 + bN * 0.16;
    const lR = 0.12 + wN * 0.036 + bN * 0.015;

    // Legs & sneakers
    [-0.21, 0.21].forEach((x) => {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.42), snkM);
      shoe.position.set(x, 0.09, 0.08);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.045, 0.44), solM);
      sole.position.set(x, 0.022, 0.08);
      const calf = capsuleLimb(lR * 0.92, lR * 0.68, 0.86, skinM);
      calf.position.set(x, 0.76, 0);
      const thigh = capsuleLimb(lR * 1.15, lR * 0.94, 0.76, shoM);
      thigh.position.set(x, 1.54, 0);
      root.add(shoe, sole, calf, thigh);
    });

    // Shorts
    const shorts = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.46 * wX, 0),
        new THREE.Vector2(0.43 * wX, 0.34),
        new THREE.Vector2(0.39 * wX, 0.56),
        new THREE.Vector2(0.01, 0.56)
      ], 28),
      shoM
    );
    shorts.scale.set(1.06, 1, 0.72);
    shorts.position.set(0, 1.78, 0);
    root.add(shorts);

    // Tapered jersey torso
    const torso = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.39 * wX, 0),
        new THREE.Vector2(0.42 * wX, 0.35),
        new THREE.Vector2(0.51 * tX, 0.82),
        new THREE.Vector2(0.54 * tX, 1.1),
        new THREE.Vector2(0.34 * tX, 1.24),
        new THREE.Vector2(0.01, 1.24)
      ], 32),
      jerM
    );
    torso.scale.set(1.05, 1, 0.68);
    torso.position.set(0, 2.3, 0);
    root.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 10, 28), trimM);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 3.53, 0.01);
    root.add(collar);

    const badgeTex = makeBadgeTex(jItem.color, jItem.trim, player.jersey);
    const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex, transparent: true });
    const frontNum = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), badgeMat);
    frontNum.position.set(0, 2.94, 0.365 * tX * 0.96);
    const backNum = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), badgeMat);
    backNum.position.set(0, 2.94, -0.365 * tX * 0.96);
    backNum.rotation.y = Math.PI;
    root.add(frontNum, backNum);

    // Arms
    [-1, 1].forEach((side) => {
      const sx = side * (0.54 * tX + 0.04);
      const upper = capsuleLimb(lR * 1.12, lR * 0.86, 0.68, skinM);
      upper.position.set(sx + side * 0.09, 2.98, 0);
      upper.rotation.z = side * 0.14;
      const fore = capsuleLimb(lR * 0.84, lR * 0.62, 0.64, skinM);
      fore.position.set(sx + side * 0.16, 2.3, 0.04);
      fore.rotation.z = side * 0.04;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(lR * 0.68, 14, 12), skinM);
      hand.position.set(sx + side * 0.18, 1.93, 0.06);
      root.add(upper, fore, hand);
    });

    const neck = capsuleLimb(0.14, 0.17, 0.32, skinM);
    neck.position.set(0, 3.6, 0);
    root.add(neck);

    // Head + 2K sculpt sliders
    const head = new THREE.Group();
    head.position.set(0, 4.02, 0.02);
    const jSc = 0.9 + (av.jawWidth / 100) * 0.16 + bN * 0.04;
    const cSc = 0.94 + (av.chinHeight / 100) * 0.12;

    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.355, 32, 24), skinM);
    cranium.scale.set(0.95, 1.08, 0.96);
    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.255, 24, 18), skinM);
    jaw.position.set(0, -0.17, 0.055);
    jaw.scale.set(jSc, 0.86 * cSc, 0.88);
    head.add(cranium, jaw);

    [-0.33, 0.33].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), skinM);
      ear.scale.set(0.45, 1.05, 0.65);
      ear.position.set(ex, 0, -0.01);
      head.add(ear);
    });

    const eyeSp = 0.11 + (av.eyeSpacing / 100) * 0.032;
    const eyeSz = 0.028 + (av.eyeSize / 100) * 0.01;
    const eyeTilt = ((av.eyeTilt - 50) / 50) * 0.14;
    const browT = 0.012 + (av.browThick / 100) * 0.012;
    const scleraMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
    const irisMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.15 });

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(eyeSz, 14, 12), scleraMat);
      eye.position.set(side * eyeSp, 0.055, 0.305);
      eye.scale.set(1.25, 0.72, 0.5);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(eyeSz * 0.55, 12, 10), irisMat);
      iris.position.set(side * eyeSp, 0.055, 0.324);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.105, browT, 0.026), hairM);
      brow.position.set(side * eyeSp, 0.125, 0.312);
      brow.rotation.z = side * -eyeTilt;
      head.add(eye, iris, brow);
    });

    const nW = 0.034 + (av.noseWidth / 100) * 0.018;
    const nL = 0.12 + (av.noseLength / 100) * 0.05;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(nW * 0.85, nL, 0.07), skinM);
    bridge.position.set(0, -0.015, 0.328);
    bridge.rotation.x = 0.18;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(nW * 0.7, 14, 12), skinM);
    tip.position.set(0, -0.075, 0.352);
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.095 + (av.mouthWidth / 100) * 0.035, 0.012 + (av.lipFull / 100) * 0.012, 0.03),
      new THREE.MeshStandardMaterial({ color: '#7c3f3f', roughness: 0.55 })
    );
    mouth.position.set(0, -0.18, 0.318);
    head.add(bridge, tip, mouth);

    if (av.facialHair && av.facialHair !== 'none') {
      const fhMat = new THREE.MeshStandardMaterial({
        color: av.hairColor,
        roughness: 0.9,
        transparent: av.facialHair === 'stubble',
        opacity: av.facialHair === 'stubble' ? 0.35 : 0.9
      });
      const fh =
        av.facialHair === 'goatee'
          ? new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), fhMat)
          : new THREE.Mesh(new THREE.SphereGeometry(0.262, 20, 16), fhMat);
      if (av.facialHair === 'goatee') {
        fh.position.set(0, -0.25, 0.275);
        fh.scale.set(1.05, 0.82, 0.45);
      } else {
        fh.position.set(0, -0.205, 0.068);
        fh.scale.set(jSc * 1.01, 0.68, 0.86);
      }
      head.add(fh);
    }

    if (hbItem && hbItem.color !== 'none') {
      const hb = new THREE.Mesh(
        new THREE.TorusGeometry(0.352, 0.034, 12, 36),
        new THREE.MeshStandardMaterial({ color: hbItem.color, roughness: 0.72 })
      );
      hb.rotation.x = Math.PI * 0.5;
      hb.position.set(0, 0.165, 0.01);
      head.add(hb);
    }

    const vol = 0.85 + ((av.hairVolume ?? 68) / 100) * 0.42;
    const sweep = (((av.hairSweep ?? 65) - 50) / 50) * 0.09;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.368, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.54), hairM);
    cap.position.set(0, 0.05, -0.015);
    head.add(cap);

    if (av.hairStyle !== 'short-athletic') {
      const waves = av.hairStyle === 'classic-taper' ? 4 : av.hairStyle === 'swept-flow-2b' ? 7 : 5;
      for (let i = 0; i < waves; i++) {
        const t = i / Math.max(1, waves - 1) - 0.5;
        const clump = new THREE.Mesh(new THREE.SphereGeometry(0.105 * vol, 14, 12), hairM);
        clump.position.set(t * 0.36 + sweep, 0.33 + 0.03 * vol - Math.abs(t) * 0.06, 0.06 + (1 - Math.abs(t)) * 0.1);
        clump.scale.set(1.15, 0.58 * vol, 1.2);
        clump.rotation.z = -t * 0.4 + sweep;
        head.add(clump);
      }
    }

    root.add(head);
    root.scale.set(1, 0.9 + hN * 0.2, 1);
    return root;
  }

  L.dispose3D = () => {
    if (threeCtx) {
      threeCtx.dispose();
      threeCtx = null;
    }
  };

  function init3D(container) {
    if (!window.THREE) {
      container.innerHTML = `<div class="muted" style="padding:20px;text-align:center;">Three.js failed to load. Check the &lt;script&gt; tag in &lt;head&gt;.</div>`;
      return;
    }
    L.dispose3D();

    const w = container.clientWidth || 340;
    const h = container.clientHeight || 430;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 100);
    cam.position.set(0, 2.7, 8.2);
    cam.lookAt(0, 2.25, 0);

    const ren = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    ren.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(ren.domElement);

    const hint = document.createElement('div');
    hint.className = 'three-hint';
    hint.textContent = 'Drag to rotate 360° · Double-click to reset';
    container.appendChild(hint);

    scene.add(new THREE.AmbientLight('#c7dcff', 0.72));
    const key = new THREE.DirectionalLight('#ffffff', 1.35);
    key.position.set(4, 7, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#38bdf8', 0.95);
    rim.position.set(-5, 5, -4);
    scene.add(rim);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 48),
      new THREE.MeshStandardMaterial({ color: '#0c1b3a', roughness: 0.45, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI * 0.5;
    scene.add(floor);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.66, 1.75, 48),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.005;
    scene.add(ring);

    let grp = buildPlayerMesh(L.state.avatar, L.state.player, L.state.equipped);
    scene.add(grp);

    let rotY = 0.25, drag = false, lastX = 0, id = 0;
    const dn = (e) => { drag = true; lastX = e.clientX || e.touches?.[0]?.clientX || 0; };
    const mv = (e) => {
      if (!drag) return;
      const x = e.clientX || e.touches?.[0]?.clientX || 0;
      rotY += (x - lastX) * 0.012;
      lastX = x;
    };
    const up = () => { drag = false; };
    const db = () => { rotY = 0.25; };

    container.addEventListener('pointerdown', dn);
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    container.addEventListener('dblclick', db);

    const loop = () => {
      id = requestAnimationFrame(loop);
      grp.rotation.y = rotY;
      ren.render(scene, cam);
    };
    loop();

    threeCtx = {
      rebuild() {
        scene.remove(grp);
        grp = buildPlayerMesh(L.state.avatar, L.state.player, L.state.equipped);
        scene.add(grp);
      },
      dispose() {
        cancelAnimationFrame(id);
        container.removeEventListener('pointerdown', dn);
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        container.removeEventListener('dblclick', db);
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
          <div style="width:100%;display:flex;justify-content:space-between;align-items:center;">
            <span class="muted" style="font-weight:800;">UNIT 2B · ROTATABLE 3D STUDIO</span>
            <span class="vc-tag mono">${L.esc(vit.frame)}</span>
          </div>
          <div class="three-viewport" id="threeViewport"></div>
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
    init3D(document.getElementById('threeViewport'));
  };

  if (L.state && L.state.activeTab === 'Locker Room') {
    L.render();
  }
})();
