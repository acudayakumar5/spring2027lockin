(() => {
  const L = window.LockIn;
  if (!L) return;

  const SKIN_SWATCHES = ['#f6d7c0', '#e7bc9c', '#d5a179', '#c58a59', '#a56c42', '#824f2d', '#5c351e'];
  const HAIR_SWATCHES = ['#0f0f12', '#1d1512', '#332218', '#573722', '#7d522f', '#a47746'];

  let subTab = 'face';
  let viewMode = 'full'; // 'full' | 'closeup'
  let pointer = { x: 0, y: 0, active: false };

  function ensureStyles() {
    if (document.getElementById('unit2b-styles')) return;
    const style = document.createElement('style');
    style.id = 'unit2b-styles';
    style.textContent = `
      .locker-grid { display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 14px; align-items: start; }
      .studio-stage {
        background:
          radial-gradient(ellipse 85% 45% at 50% 8%, rgba(56, 189, 248, 0.24), transparent 70%),
          radial-gradient(ellipse 75% 24% at 50% 96%, rgba(56, 189, 248, 0.28), transparent 75%),
          linear-gradient(180deg, #0b1733 0%, #060d1f 68%, #030712 100%);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .studio-2d-viewport {
        width: 100%;
        height: 455px;
        border-radius: 12px;
        overflow: hidden;
        position: relative;
        border: 1px solid rgba(56, 189, 248, 0.26);
        background: #040917;
        cursor: crosshair;
      }
      .studio-2d-viewport canvas.main-canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
      .corner-headshot-pip {
        position: absolute;
        top: 10px;
        right: 10px;
        width: 92px;
        height: 92px;
        border-radius: 12px;
        overflow: hidden;
        background: linear-gradient(180deg, rgba(15,23,42,0.95), rgba(2,6,23,0.98));
        border: 1.5px solid rgba(56, 189, 248, 0.75);
        box-shadow: 0 0 22px rgba(56, 189, 248, 0.28);
        pointer-events: none;
      }
      .corner-headshot-pip canvas {
        width: 100%;
        height: 100%;
        display: block;
      }
      .corner-pip-label {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        text-align: center;
        font-size: 8.5px;
        font-weight: 900;
        letter-spacing: 0.09em;
        color: #bae6fd;
        background: rgba(2, 6, 23, 0.82);
        padding: 2px 0;
      }
      .hud-top-left {
        position: absolute;
        top: 10px;
        left: 10px;
        display: flex;
        gap: 6px;
        align-items: center;
        z-index: 2;
      }
      .hud-chip {
        font-size: 10px;
        font-weight: 800;
        color: #bae6fd;
        background: rgba(2, 6, 23, 0.78);
        border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 7px;
        padding: 4px 8px;
      }
      .hud-toggle {
        cursor: pointer;
        transition: background 0.15s, border-color 0.15s;
      }
      .hud-toggle:hover {
        background: rgba(56, 189, 248, 0.24);
        border-color: #38bdf8;
        color: #fff;
      }
      .hud-bottom {
        position: absolute;
        bottom: 9px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(5, 9, 20, 0.84);
        border: 1px solid rgba(148, 163, 184, 0.28);
        border-radius: 999px;
        padding: 3px 11px;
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

  function hexRgb(hex, fallback = [198, 139, 89]) {
    const c = (hex || '').replace('#', '').trim();
    if (c.length === 3) {
      return [
        parseInt(c[0] + c[0], 16),
        parseInt(c[1] + c[1], 16),
        parseInt(c[2] + c[2], 16)
      ];
    }
    if (c.length === 6) {
      return [
        parseInt(c.slice(0, 2), 16),
        parseInt(c.slice(2, 4), 16),
        parseInt(c.slice(4, 6), 16)
      ];
    }
    return fallback;
  }

  function rgba(hex, a) {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  }

  function shiftHex(hex, delta) {
    const [r, g, b] = hexRgb(hex);
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v + delta)));
    return `rgb(${cl(r)},${cl(g)},${cl(b)})`;
  }

  function drawHeadAndFace(ctx, s, cx, cy, scale, lookX, lookY) {
    const av = s.avatar || {};
    const eq = s.equipped || {};
    const hbItem = L.getItem ? L.getItem(eq.headband) : { color: 'none' };

    const skin = av.skinTone || '#c58a59';
    const hair = av.hairColor || '#1d1512';

    const jaw = ((Number(av.jawWidth) || 50) - 50) / 50;          // -1..1
    const chin = ((Number(av.chinHeight) || 50) - 50) / 50;        // -1..1
    const eyeSize = 0.72 + ((Number(av.eyeSize) || 50) / 100) * 0.65;
    const eyeGap = (17 + ((Number(av.eyeSpacing) || 50) / 100) * 10) * scale;
    const eyeTilt = ((Number(av.eyeTilt) || 50) - 50) / 50;        // -1..1
    const browT = (2.4 + ((Number(av.browThick) || 50) / 100) * 4.2) * scale;
    const noseW = (6 + ((Number(av.noseWidth) || 50) / 100) * 7) * scale;
    const noseL = (14 + ((Number(av.noseLength) || 50) / 100) * 9) * scale;
    const mouthW = (16 + ((Number(av.mouthWidth) || 50) / 100) * 13) * scale;
    const lipF = (2.2 + ((Number(av.lipFull) || 50) / 100) * 3.8) * scale;

    const hairVol = ((Number(av.hairVolume) || 55) / 100) * scale;
    const hairSweep = (((Number(av.hairSweep) || 50) - 50) / 50) * 14 * scale;
    const style = av.hairStyle || 'messy-wavy-2ab';
    const facial = av.facialHair || 'none';

    const headW = (44 + jaw * 8.5) * scale;
    const headTop = cy - 58 * scale;
    const headBot = cy + (54 + chin * 10) * scale;
    const px = lookX * 4.5 * scale;
    const py = lookY * 2.5 * scale;

    // Ears
    for (const dir of [-1, 1]) {
      const ex = cx + dir * (headW - 1 * scale);
      const ey = cy + 4 * scale;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, 8.5 * scale, 15 * scale, dir * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = shiftHex(skin, -14);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(ex - dir * 1.2 * scale, ey, 4.2 * scale, 9 * scale, 0, 0, Math.PI * 2);
      ctx.fillStyle = shiftHex(skin, -28);
      ctx.fill();
      ctx.restore();
    }

    // Sculpted Head Silhouette (Bezier jaw & chin)
    ctx.save();
    const headGrad = ctx.createLinearGradient(cx - headW, headTop, cx + headW, headBot);
    headGrad.addColorStop(0, shiftHex(skin, 20));
    headGrad.addColorStop(0.55, skin);
    headGrad.addColorStop(1, shiftHex(skin, -24));

    ctx.beginPath();
    ctx.moveTo(cx, headTop);
    ctx.bezierCurveTo(cx + headW * 1.05, headTop, cx + headW * 1.08, cy + 8 * scale, cx + headW * (0.72 + jaw * 0.22), cy + 34 * scale);
    ctx.bezierCurveTo(cx + headW * (0.42 + jaw * 0.15), headBot - 2 * scale, cx + 10 * scale, headBot + 4 * scale, cx, headBot + 4 * scale);
    ctx.bezierCurveTo(cx - 10 * scale, headBot + 4 * scale, cx - headW * (0.42 + jaw * 0.15), headBot - 2 * scale, cx - headW * (0.72 + jaw * 0.22), cy + 34 * scale);
    ctx.bezierCurveTo(cx - headW * 1.08, cy + 8 * scale, cx - headW * 1.05, headTop, cx, headTop);
    ctx.closePath();
    ctx.fillStyle = headGrad;
    ctx.fill();

    // Subtle side rim light + cheek occlusion
    ctx.clip();
    const rimGrad = ctx.createRadialGradient(cx + headW * 0.78, cy - 8 * scale, 2, cx, cy, headW * 1.45);
    rimGrad.addColorStop(0, 'rgba(125, 211, 252, 0.22)');
    rimGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cx - headW * 1.5, headTop - 30 * scale, headW * 3, (headBot - headTop) + 60 * scale);

    // Cheekbone highlights
    ctx.fillStyle = rgba(shiftHex(skin, 28), 0.22);
    ctx.beginPath();
    ctx.ellipse(cx - headW * 0.45, cy + 8 * scale, 11 * scale, 6 * scale, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + headW * 0.45, cy + 8 * scale, 11 * scale, 6 * scale, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Facial Hair (inside head clip)
    if (facial !== 'none') {
      ctx.save();
      const beardGrad = ctx.createLinearGradient(cx, cy + 12 * scale, cx, headBot + 6 * scale);
      beardGrad.addColorStop(0, rgba(hair, 0.08));
      beardGrad.addColorStop(0.45, rgba(hair, facial === 'stubble' ? 0.34 : 0.88));
      beardGrad.addColorStop(1, rgba(hair, facial === 'stubble' ? 0.45 : 0.96));
      ctx.fillStyle = beardGrad;
      if (facial === 'goatee') {
        ctx.beginPath();
        ctx.ellipse(cx + px * 0.4, cy + 36 * scale + chin * 4 * scale, 13 * scale, 16 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - headW * 0.92, cy + 14 * scale);
        ctx.quadraticCurveTo(cx, headBot + 10 * scale, cx + headW * 0.92, cy + 14 * scale);
        ctx.lineTo(cx + headW * 0.72, cy + 44 * scale);
        ctx.quadraticCurveTo(cx, cy + 50 * scale, cx - headW * 0.72, cy + 44 * scale);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // Eyes (shifted subtly with lookX/lookY)
    const eyeY = cy - 4 * scale;
    for (const dir of [-1, 1]) {
      const ex = cx + dir * eyeGap + px * 0.55;
      const ey = eyeY + py * 0.45;
      const tiltAngle = -dir * eyeTilt * 0.22;

      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(tiltAngle);

      // Sclera
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5 * scale * eyeSize, 5.2 * scale * eyeSize, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();

      // Iris & Pupil
      ctx.beginPath();
      ctx.arc(px * 0.25, py * 0.2, 4.1 * scale * eyeSize, 0, Math.PI * 2);
      ctx.fillStyle = '#3b2416';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px * 0.25, py * 0.2, 1.9 * scale * eyeSize, 0, Math.PI * 2);
      ctx.fillStyle = '#050811';
      ctx.fill();

      // Catchlight
      ctx.beginPath();
      ctx.arc(px * 0.25 + 1.5 * scale, py * 0.2 - 1.6 * scale, 1.35 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Upper Eyelid
      ctx.beginPath();
      ctx.moveTo(-10.2 * scale * eyeSize, 0.5 * scale);
      ctx.quadraticCurveTo(0, -6.6 * scale * eyeSize, 10.2 * scale * eyeSize, 0.5 * scale);
      ctx.strokeStyle = '#0b1020';
      ctx.lineWidth = 2.4 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.restore();
    }

    // Sculpted Eyebrows
    for (const dir of [-1, 1]) {
      const bx = cx + dir * eyeGap + px * 0.4;
      const by = eyeY - 11.5 * scale + py * 0.35;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bx - dir * 11 * scale, by + eyeTilt * 3.5 * scale);
      ctx.quadraticCurveTo(bx, by - (4.5 + eyeTilt * 2) * scale, bx + dir * 11 * scale, by - eyeTilt * 2.5 * scale);
      ctx.strokeStyle = hair;
      ctx.lineWidth = browT;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Nose Bridge & Tip
    ctx.save();
    const nx = cx + px * 0.45;
    const ny = eyeY + 2 * scale;
    ctx.beginPath();
    ctx.moveTo(nx - 2.2 * scale, ny);
    ctx.lineTo(nx - noseW * 0.52, ny + noseL);
    ctx.quadraticCurveTo(nx, ny + noseL + 4.5 * scale, nx + noseW * 0.52, ny + noseL);
    ctx.strokeStyle = shiftHex(skin, -34);
    ctx.lineWidth = 2.1 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Nostrils
    ctx.fillStyle = shiftHex(skin, -48);
    ctx.beginPath();
    ctx.ellipse(nx - noseW * 0.34, ny + noseL + 1.2 * scale, 2.2 * scale, 1.3 * scale, -0.2, 0, Math.PI * 2);
    ctx.ellipse(nx + noseW * 0.34, ny + noseL + 1.2 * scale, 2.2 * scale, 1.3 * scale, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sculpted Lips
    const my = cy + 31 * scale + chin * 2.2 * scale;
    const mx = cx + px * 0.35;
    ctx.save();
    // Upper lip
    ctx.beginPath();
    ctx.moveTo(mx - mouthW * 0.5, my);
    ctx.quadraticCurveTo(mx - mouthW * 0.2, my - lipF * 1.15, mx, my - lipF * 0.55);
    ctx.quadraticCurveTo(mx + mouthW * 0.2, my - lipF * 1.15, mx + mouthW * 0.5, my);
    ctx.quadraticCurveTo(mx, my + lipF * 0.35, mx - mouthW * 0.5, my);
    ctx.fillStyle = shiftHex(skin, -36);
    ctx.fill();
    // Lower lip
    ctx.beginPath();
    ctx.moveTo(mx - mouthW * 0.44, my + 0.5 * scale);
    ctx.quadraticCurveTo(mx, my + lipF * 1.85, mx + mouthW * 0.44, my + 0.5 * scale);
    ctx.fillStyle = shiftHex(skin, -20);
    ctx.fill();
    ctx.restore();

    // Headband (if equipped)
    if (hbItem && hbItem.color && hbItem.color !== 'none') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx - headW * 0.98, headTop + 18 * scale, headW * 1.96, 11 * scale, 5 * scale);
      ctx.fillStyle = hbItem.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(2,6,23,0.6)';
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();
      ctx.restore();
    }

    // Layered Hair Styles
    ctx.save();
    const hairGrad = ctx.createLinearGradient(cx - headW, headTop - 36 * hairVol, cx + headW, cy);
    hairGrad.addColorStop(0, shiftHex(hair, 28));
    hairGrad.addColorStop(0.55, hair);
    hairGrad.addColorStop(1, shiftHex(hair, -18));
    ctx.fillStyle = hairGrad;

    ctx.beginPath();
    if (style === 'short-athletic') {
      ctx.moveTo(cx - headW * 0.98, cy - 8 * scale);
      ctx.quadraticCurveTo(cx + hairSweep * 0.3, headTop - 16 * hairVol, cx + headW * 0.98, cy - 8 * scale);
      ctx.quadraticCurveTo(cx, headTop + 12 * scale, cx - headW * 0.98, cy - 8 * scale);
    } else if (style === 'classic-taper') {
      ctx.moveTo(cx - headW * 1.04, cy + 4 * scale);
      ctx.bezierCurveTo(cx - headW * 1.12, headTop - 28 * hairVol, cx + headW * 1.12, headTop - 30 * hairVol, cx + headW * 1.04, cy + 4 * scale);
      ctx.quadraticCurveTo(cx + hairSweep * 0.5, headTop + 6 * scale, cx - headW * 1.04, cy + 4 * scale);
    } else if (style === 'textured-curtain-2a') {
      ctx.moveTo(cx - headW * 1.12, cy + 16 * scale);
      ctx.bezierCurveTo(cx - headW * 1.25, headTop - 36 * hairVol, cx + headW * 1.25, headTop - 36 * hairVol, cx + headW * 1.12, cy + 16 * scale);
      ctx.lineTo(cx + headW * 0.55, headTop + 14 * scale);
      ctx.lineTo(cx + hairSweep * 0.35, headTop + 26 * scale);
      ctx.lineTo(cx - headW * 0.55, headTop + 14 * scale);
      ctx.closePath();
    } else if (style === 'swept-flow-2b') {
      ctx.moveTo(cx - headW * 1.14, cy + 18 * scale);
      ctx.bezierCurveTo(cx - headW * 1.15 + hairSweep, headTop - 44 * hairVol, cx + headW * 1.25 + hairSweep, headTop - 40 * hairVol, cx + headW * 1.12, cy + 14 * scale);
      ctx.quadraticCurveTo(cx + hairSweep, headTop + 10 * scale, cx - headW * 1.14, cy + 18 * scale);
    } else {
      // messy-wavy-2ab
      ctx.moveTo(cx - headW * 1.15, cy + 14 * scale);
      ctx.bezierCurveTo(cx - headW * 1.25, headTop - 34 * hairVol, cx - 10 * scale + hairSweep, headTop - 52 * hairVol, cx + 14 * scale + hairSweep, headTop - 42 * hairVol);
      ctx.bezierCurveTo(cx + headW * 1.28, headTop - 32 * hairVol, cx + headW * 1.15, cy + 14 * scale, cx + headW * 0.92, cy + 6 * scale);
      ctx.quadraticCurveTo(cx + headW * 0.45 + hairSweep * 0.4, headTop + 4 * scale, cx + hairSweep * 0.2, headTop + 20 * scale);
      ctx.quadraticCurveTo(cx - headW * 0.45, headTop + 6 * scale, cx - headW * 1.15, cy + 14 * scale);
    }
    ctx.fill();

    // Strand highlights
    ctx.strokeStyle = rgba(shiftHex(hair, 42), 0.45);
    ctx.lineWidth = 2.2 * scale;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      const sx = cx + i * 11 * scale + hairSweep * 0.35;
      ctx.beginPath();
      ctx.moveTo(sx, headTop + 4 * scale);
      ctx.quadraticCurveTo(sx + hairSweep * 0.4, headTop - 16 * hairVol, sx + i * 3 * scale + hairSweep * 0.6, cy - 6 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderMainScene(canvas, s, lookX, lookY, closeup) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 376;
    const h = canvas.clientHeight || 455;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Studio backdrop & grid
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.22, 20, w * 0.5, h * 0.55, h * 0.72);
    bg.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
    bg.addColorStop(0.65, 'rgba(7, 15, 34, 0.92)');
    bg.addColorStop(1, 'rgba(2, 6, 17, 1)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.065)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 26) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 26) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const av = s.avatar || {};
    const eq = s.equipped || {};
    const jItem = L.getItem ? L.getItem(eq.jersey) : { color: '#13294b', trim: '#7bafd4' };
    const jersey = jItem.color || '#13294b';
    const trim = jItem.trim || '#7bafd4';
    const skin = av.skinTone || '#c58a59';
    const num = L.esc((s.player && s.player.jersey) || '27');

    const hN = (L.clamp(Number(av.heightIn) || 73, 62, 84) - 62) / 22;
    const wN = (L.clamp(Number(av.weightLbs) || 175, 120, 260) - 120) / 140;
    const bfN = (L.clamp(Number(av.bodyFat) || 12, 6, 30) - 6) / 24;

    if (closeup) {
      drawHeadAndFace(ctx, s, w * 0.5, h * 0.52, 2.35, lookX, lookY);
      ctx.restore();
      return;
    }

    const floorY = h - 42;
    // Glowing Pedestal
    const pedGrad = ctx.createRadialGradient(w * 0.5, floorY, 8, w * 0.5, floorY, 130);
    pedGrad.addColorStop(0, 'rgba(56, 189, 248, 0.52)');
    pedGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = pedGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY, 126, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY, 102, 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    const cx = w * 0.5 + lookX * 8;
    const scaleY = 0.93 + hN * 0.11;
    const shoulderW = 68 + wN * 20 + bfN * 9;
    const waistW = 42 + wN * 14 + bfN * 16;
    const hipW = 48 + wN * 14 + bfN * 14;
    const legW = 22 + wN * 7 + bfN * 4;

    const neckY = 122;
    const shoulderY = 148;
    const waistY = shoulderY + 114 * scaleY;
    const hipY = waistY + 46 * scaleY;
    const shoeY = floorY - 8;

    // Legs
    const legGrad = ctx.createLinearGradient(0, hipY, 0, shoeY);
    legGrad.addColorStop(0, skin);
    legGrad.addColorStop(1, shiftHex(skin, -26));
    for (const dir of [-1, 1]) {
      const lx = cx + dir * (hipW * 0.52);
      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.5, hipY - 10, legW, shoeY - hipY - 22, 10);
      ctx.fillStyle = legGrad;
      ctx.fill();

      // Socks
      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.52, shoeY - 34, legW * 1.04, 28, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      // Sneakers
      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.62 + dir * 4, shoeY - 12, legW * 1.32, 18, 7);
      ctx.fillStyle = jersey;
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Shorts
    ctx.beginPath();
    ctx.moveTo(cx - waistW, waistY - 8);
    ctx.lineTo(cx + waistW, waistY - 8);
    ctx.lineTo(cx + hipW + 10, hipY + 12);
    ctx.lineTo(cx + 6, hipY + 6);
    ctx.lineTo(cx, hipY + 22);
    ctx.lineTo(cx - 6, hipY + 6);
    ctx.lineTo(cx - hipW - 10, hipY + 12);
    ctx.closePath();
    ctx.fillStyle = shiftHex(jersey, -16);
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Arms
    const armThick = 17 + wN * 6 + bfN * 4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * (shoulderW - 8), shoulderY + 10);
      ctx.quadraticCurveTo(cx + dir * (shoulderW + 18), shoulderY + 86, cx + dir * (shoulderW + 6), waistY + 14);
      ctx.strokeStyle = skin;
      ctx.lineWidth = armThick;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Hand
      ctx.beginPath();
      ctx.ellipse(cx + dir * (shoulderW + 6), waistY + 24, armThick * 0.48, armThick * 0.65, dir * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = shiftHex(skin, -12);
      ctx.fill();
    }

    // Neck
    ctx.beginPath();
    ctx.roundRect(cx - 14, neckY - 8, 28, 34, 10);
    ctx.fillStyle = shiftHex(skin, -22);
    ctx.fill();

    // Jersey Torso
    const jGrad = ctx.createLinearGradient(cx - shoulderW, shoulderY, cx + shoulderW, waistY);
    jGrad.addColorStop(0, shiftHex(jersey, 24));
    jGrad.addColorStop(0.5, jersey);
    jGrad.addColorStop(1, shiftHex(jersey, -24));
    ctx.beginPath();
    ctx.moveTo(cx - shoulderW * 0.72, shoulderY);
    ctx.lineTo(cx + shoulderW * 0.72, shoulderY);
    ctx.lineTo(cx + waistW, waistY);
    ctx.lineTo(cx - waistW, waistY);
    ctx.closePath();
    ctx.fillStyle = jGrad;
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Jersey Number
    ctx.fillStyle = trim;
    ctx.font = '900 42px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(num, cx, shoulderY + (waistY - shoulderY) * 0.56);

    // Sculpted Head & Face
    drawHeadAndFace(ctx, s, cx, 86, 0.92, lookX, lookY);

    ctx.restore();
  }

  function renderPipHeadshot(canvas, s) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 92;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#040917';
    ctx.fillRect(0, 0, size, size);
    drawHeadAndFace(ctx, s, size * 0.5, size * 0.52, 0.78, pointer.x * 0.5, pointer.y * 0.5);
    ctx.restore();
  }

  L.dispose3D = () => {};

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
            <span class="muted" style="font-weight:800;">UNIT 2B · HD 2D STUDIO</span>
            <span class="vc-tag mono">${L.esc(vit.frame)}</span>
          </div>
          <div class="studio-2d-viewport" id="studio2dViewport">
            <div class="hud-top-left">
              <span class="hud-chip mono" id="hudMetrics">${L.esc(L.fmtHeight(av.heightIn))} · ${av.weightLbs} LB</span>
              <button type="button" class="hud-chip hud-toggle mono" id="toggleCamMode">${viewMode === 'full' ? 'FACE CAM' : 'FULL BODY'}</button>
            </div>
            <div class="corner-headshot-pip">
              <canvas id="pipCanvas"></canvas>
              <div class="corner-pip-label">LIVE CAM</div>
            </div>
            <canvas class="main-canvas" id="mainCanvas"></canvas>
            <div class="hud-bottom">Move cursor to track eyes · Toggle Face Cam for detail</div>
          </div>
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

    const vp = document.getElementById('studio2dViewport');
    const mainCanvas = document.getElementById('mainCanvas');
    const pipCanvas = document.getElementById('pipCanvas');

    const drawCanvases = () => {
      renderMainScene(mainCanvas, s, pointer.x, pointer.y, viewMode === 'closeup');
      renderPipHeadshot(pipCanvas, s);
    };

    vp.onmousemove = (e) => {
      const r = vp.getBoundingClientRect();
      pointer.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      pointer.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      drawCanvases();
    };
    vp.onmouseleave = () => {
      pointer.x = 0;
      pointer.y = 0;
      drawCanvases();
    };

    document.getElementById('toggleCamMode').onclick = () => {
      viewMode = viewMode === 'full' ? 'closeup' : 'full';
      document.getElementById('toggleCamMode').textContent = viewMode === 'full' ? 'FACE CAM' : 'FULL BODY';
      drawCanvases();
    };

    const sync = () => {
      const v = L.computeVitals ? L.computeVitals() : vit;
      document.getElementById('vStr').textContent = v.strength;
      document.getElementById('vSpd').textContent = v.speed;
      document.getElementById('vVert').textContent = v.vertical;
      document.getElementById('vcDisplay').textContent = `${s.vc.toLocaleString()} VC`;
      const metrics = document.getElementById('hudMetrics');
      if (metrics) metrics.textContent = `${L.fmtHeight(av.heightIn)} · ${av.weightLbs} LB`;
      if (L.renderHeadshot) document.getElementById('sidebarHeadshot').innerHTML = L.renderHeadshot();
      document.getElementById('archetypeDisplay').textContent = `${L.computeOVR()} OVR · ${v.frame}`;
      drawCanvases();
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
    drawCanvases();
  };

  if (L.state && L.state.activeTab === 'Locker Room') {
    L.render();
  }
})();
