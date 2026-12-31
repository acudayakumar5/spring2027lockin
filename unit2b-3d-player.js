(() => {
  const L = window.LockIn;
  if (!L) return;

  const SKIN_SWATCHES = ['#f6d7c0', '#e7bc9c', '#d5a179', '#c58a59', '#a56c42', '#824f2d', '#5c351e'];
  const HAIR_SWATCHES = ['#0f0f12', '#1d1512', '#332218', '#573722', '#7d522f', '#a47746'];

  let subTab = 'face';
  let viewMode = 'full';
  let pointer = { x: 0, y: 0 };

  function ensureStyles() {
    if (document.getElementById('unit2b-styles')) return;
    const style = document.createElement('style');
    style.id = 'unit2b-styles';
    style.textContent = `
      .locker-grid { display: grid; grid-template-columns: 405px minmax(0, 1fr); gap: 14px; align-items: start; }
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
        height: 465px;
        border-radius: 12px;
        overflow: hidden;
        position: relative;
        border: 1px solid rgba(56, 189, 248, 0.28);
        background: #040917;
        cursor: crosshair;
      }
      .studio-2d-viewport canvas.main-canvas { width: 100%; height: 100%; display: block; }
      .corner-headshot-pip {
        position: absolute;
        top: 10px;
        right: 10px;
        width: 96px;
        height: 96px;
        border-radius: 12px;
        overflow: hidden;
        background: linear-gradient(180deg, rgba(15,23,42,0.95), rgba(2,6,23,0.98));
        border: 1.5px solid rgba(56, 189, 248, 0.78);
        box-shadow: 0 0 24px rgba(56, 189, 248, 0.28);
        pointer-events: none;
      }
      .corner-headshot-pip canvas { width: 100%; height: 100%; display: block; }
      .corner-pip-label {
        position: absolute;
        bottom: 0; left: 0; right: 0;
        text-align: center;
        font-size: 8.5px; font-weight: 900; letter-spacing: 0.09em;
        color: #bae6fd; background: rgba(2, 6, 23, 0.85); padding: 2px 0;
      }
      .hud-top-left { position: absolute; top: 10px; left: 10px; display: flex; gap: 6px; z-index: 2; }
      .hud-chip {
        font-size: 10px; font-weight: 800; color: #bae6fd;
        background: rgba(2, 6, 23, 0.8); border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 7px; padding: 4px 8px;
      }
      .hud-toggle { cursor: pointer; }
      .hud-toggle:hover { background: rgba(56, 189, 248, 0.24); border-color: #38bdf8; color: #fff; }
      .hud-bottom {
        position: absolute; bottom: 9px; left: 50%; transform: translateX(-50%);
        background: rgba(5, 9, 20, 0.84); border: 1px solid rgba(148, 163, 184, 0.28);
        border-radius: 999px; padding: 3px 11px; font-size: 10.5px; font-weight: 700;
        color: var(--muted); pointer-events: none; white-space: nowrap;
      }
      .studio-bar { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
      .subtabs { display: flex; gap: 6px; flex-wrap: wrap; }
      .subtab {
        background: var(--bg-elev); border: 1px solid var(--border); border-radius: 8px;
        padding: 6px 11px; font-size: 11.5px; font-weight: 800; color: var(--muted); cursor: pointer;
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
    if (c.length === 3) return [parseInt(c[0] + c[0], 16), parseInt(c[1] + c[1], 16), parseInt(c[2] + c[2], 16)];
    if (c.length === 6) return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
    return fallback;
  }
  const rgba = (hex, a) => {
    const [r, g, b] = hexRgb(hex);
    return `rgba(${r},${g},${b},${a})`;
  };
  const shiftHex = (hex, d) => {
    const [r, g, b] = hexRgb(hex);
    const cl = (v) => Math.max(0, Math.min(255, Math.round(v + d)));
    return `rgb(${cl(r)},${cl(g)},${cl(b)})`;
  };

  function drawCurlCluster(ctx, x, y, rx, ry, rot, fill, stroke) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(1, rx * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWavyHair(ctx, av, cx, cy, headW, headTop, scale, isBackLayer) {
    const hair = av.hairColor || '#1d1512';
    const style = av.hairStyle || 'messy-wavy-2ab';
    const vol = 0.65 + ((Number(av.hairVolume) || 55) / 100) * 0.85;
    const sweep = (((Number(av.hairSweep) || 50) - 50) / 50) * 14 * scale;

    const dark = shiftHex(hair, -28);
    const mid = hair;
    const hi = shiftHex(hair, 34);

    if (isBackLayer) {
      // Back volume silhouette so curls feel 3D around the ears & crown
      ctx.save();
      const backCount = style === 'short-athletic' ? 7 : 13;
      for (let i = 0; i < backCount; i++) {
        const t = i / Math.max(1, backCount - 1);
        const ang = Math.PI * (0.92 + t * 1.16);
        const bx = cx + Math.cos(ang) * (headW * (1.06 + 0.18 * vol)) + sweep * 0.45;
        const by = cy - 6 * scale + Math.sin(ang) * (54 * scale * vol);
        drawCurlCluster(ctx, bx, by, (11 + (i % 3) * 3) * scale, (10 + ((i + 1) % 3) * 3.5) * scale, t * 1.4, dark, null);
      }
      ctx.restore();
      return;
    }

    // Front sculpted curls & wisps
    ctx.save();
    const curls = [
      [-0.95, -0.15, 11, 14, -0.35],
      [-0.78, -0.58, 13, 12, -0.5],
      [-0.45, -0.95, 15, 12, -0.25],
      [-0.08, -1.12, 16, 13, 0.1],
      [0.32, -1.04, 15, 12, 0.35],
      [0.68, -0.78, 13, 13, 0.45],
      [0.95, -0.35, 11, 14, 0.3],
      [-0.55, -0.62, 10, 9, -0.2],
      [0.05, -0.72, 11, 10, 0.2],
      [0.52, -0.56, 10, 9, 0.3]
    ];

    for (let i = 0; i < curls.length; i++) {
      const [ox, oy, r1, r2, rot] = curls[i];
      let x = cx + ox * headW * (0.95 + 0.14 * vol) + sweep * (0.45 + Math.max(0, -ox) * 0.3);
      let y = cy + oy * 48 * scale * (0.78 + 0.28 * vol);
      let rx = r1 * scale * (0.82 + 0.26 * vol);
      let ry = r2 * scale * (0.82 + 0.26 * vol);

      if (style === 'short-athletic') {
        y = cy + oy * 34 * scale;
        ry *= 0.65;
      } else if (style === 'classic-taper') {
        x = cx + ox * headW * 0.92 + sweep * 0.25;
        y = cy + oy * 40 * scale;
      } else if (style === 'textured-curtain-2a') {
        if (Math.abs(ox) < 0.22) y += 10 * scale;
      } else if (style === 'swept-flow-2b') {
        x += sweep * 0.85;
        rot += 0.35;
      } else if (style === 'chalamet-curls') {
        rx *= 1.18;
        ry *= 1.24;
        y -= 4 * scale;
      }

      drawCurlCluster(ctx, x, y, rx, ry, rot, mid, dark);
      drawCurlCluster(ctx, x - rx * 0.2, y - ry * 0.28, rx * 0.48, ry * 0.42, rot, rgba(hi, 0.34), null);
    }

    // Loose forehead wisp (signature curl)
    if (style !== 'short-athletic') {
      ctx.beginPath();
      ctx.moveTo(cx + 12 * scale + sweep * 0.4, headTop + 20 * scale);
      ctx.bezierCurveTo(cx + 24 * scale + sweep * 0.6, headTop + 34 * scale, cx + 12 * scale, headTop + 44 * scale, cx + 17 * scale, headTop + 53 * scale);
      ctx.strokeStyle = mid;
      ctx.lineWidth = 3.2 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeadAndFace(ctx, s, cx, cy, scale, lookX, lookY) {
    const av = s.avatar || {};
    const eq = s.equipped || {};
    const hbItem = L.getItem ? L.getItem(eq.headband) : { color: 'none' };

    const skin = av.skinTone || '#c58a59';
    const hair = av.hairColor || '#1d1512';

    const jaw = ((Number(av.jawWidth) || 50) - 50) / 50;
    const chin = ((Number(av.chinHeight) || 50) - 50) / 50;
    const eyeSize = 0.72 + ((Number(av.eyeSize) || 50) / 100) * 0.65;
    const eyeGap = (17 + ((Number(av.eyeSpacing) || 50) / 100) * 10) * scale;
    const eyeTilt = ((Number(av.eyeTilt) || 50) - 50) / 50;
    const browT = (2.4 + ((Number(av.browThick) || 50) / 100) * 4.2) * scale;
    const noseW = (6 + ((Number(av.noseWidth) || 50) / 100) * 7) * scale;
    const noseL = (14 + ((Number(av.noseLength) || 50) / 100) * 9) * scale;
    const mouthW = (16 + ((Number(av.mouthWidth) || 50) / 100) * 13) * scale;
    const lipF = (2.2 + ((Number(av.lipFull) || 50) / 100) * 3.8) * scale;
    const facial = av.facialHair || 'none';

    const headW = (44 + jaw * 8.5) * scale;
    const headTop = cy - 58 * scale;
    const headBot = cy + (54 + chin * 10) * scale;
    const px = lookX * 4.2 * scale;
    const py = lookY * 2.4 * scale;

    // Back hair layer
    drawWavyHair(ctx, av, cx, cy, headW, headTop, scale, true);

    // Ears
    for (const dir of [-1, 1]) {
      const ex = cx + dir * (headW - 1 * scale);
      const ey = cy + 4 * scale;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 8.2 * scale, 14.5 * scale, dir * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = shiftHex(skin, -16);
      ctx.fill();
    }

    // Sculpted Head
    ctx.save();
    const headGrad = ctx.createLinearGradient(cx - headW, headTop, cx + headW, headBot);
    headGrad.addColorStop(0, shiftHex(skin, 22));
    headGrad.addColorStop(0.55, skin);
    headGrad.addColorStop(1, shiftHex(skin, -26));

    ctx.beginPath();
    ctx.moveTo(cx, headTop);
    ctx.bezierCurveTo(cx + headW * 1.05, headTop, cx + headW * 1.08, cy + 8 * scale, cx + headW * (0.72 + jaw * 0.22), cy + 34 * scale);
    ctx.bezierCurveTo(cx + headW * (0.42 + jaw * 0.15), headBot - 2 * scale, cx + 10 * scale, headBot + 4 * scale, cx, headBot + 4 * scale);
    ctx.bezierCurveTo(cx - 10 * scale, headBot + 4 * scale, cx - headW * (0.42 + jaw * 0.15), headBot - 2 * scale, cx - headW * (0.72 + jaw * 0.22), cy + 34 * scale);
    ctx.bezierCurveTo(cx - headW * 1.08, cy + 8 * scale, cx - headW * 1.05, headTop, cx, headTop);
    ctx.closePath();
    ctx.fillStyle = headGrad;
    ctx.fill();

    ctx.clip();
    const rimGrad = ctx.createRadialGradient(cx + headW * 0.78, cy - 8 * scale, 2, cx, cy, headW * 1.45);
    rimGrad.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
    rimGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cx - headW * 1.5, headTop - 30 * scale, headW * 3, (headBot - headTop) + 60 * scale);

    // Cheekbone / jaw contour shadows
    ctx.fillStyle = rgba(shiftHex(skin, -34), 0.18);
    ctx.beginPath();
    ctx.ellipse(cx - headW * 0.62, cy + 20 * scale, 12 * scale, 18 * scale, -0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + headW * 0.62, cy + 20 * scale, 12 * scale, 18 * scale, 0.25, 0, Math.PI * 2);
    ctx.fill();

    if (facial !== 'none') {
      const beardGrad = ctx.createLinearGradient(cx, cy + 12 * scale, cx, headBot + 6 * scale);
      beardGrad.addColorStop(0, rgba(hair, 0.08));
      beardGrad.addColorStop(0.5, rgba(hair, facial === 'stubble' ? 0.35 : 0.88));
      beardGrad.addColorStop(1, rgba(hair, facial === 'stubble' ? 0.45 : 0.96));
      ctx.fillStyle = beardGrad;
      ctx.beginPath();
      if (facial === 'goatee') {
        ctx.ellipse(cx + px * 0.4, cy + 36 * scale + chin * 4 * scale, 13 * scale, 16 * scale, 0, 0, Math.PI * 2);
      } else {
        ctx.moveTo(cx - headW * 0.92, cy + 14 * scale);
        ctx.quadraticCurveTo(cx, headBot + 10 * scale, cx + headW * 0.92, cy + 14 * scale);
        ctx.lineTo(cx + headW * 0.72, cy + 44 * scale);
        ctx.quadraticCurveTo(cx, cy + 50 * scale, cx - headW * 0.72, cy + 44 * scale);
        ctx.closePath();
      }
      ctx.fill();
    }
    ctx.restore();

    // Eyes
    const eyeY = cy - 4 * scale;
    for (const dir of [-1, 1]) {
      const ex = cx + dir * eyeGap + px * 0.55;
      const ey = eyeY + py * 0.45;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(-dir * eyeTilt * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5 * scale * eyeSize, 5.1 * scale * eyeSize, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px * 0.25, py * 0.2, 4.1 * scale * eyeSize, 0, Math.PI * 2);
      ctx.fillStyle = '#3b2416';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px * 0.25, py * 0.2, 1.9 * scale * eyeSize, 0, Math.PI * 2);
      ctx.fillStyle = '#050811';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px * 0.25 + 1.5 * scale, py * 0.2 - 1.6 * scale, 1.35 * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-10.2 * scale * eyeSize, 0.5 * scale);
      ctx.quadraticCurveTo(0, -6.6 * scale * eyeSize, 10.2 * scale * eyeSize, 0.5 * scale);
      ctx.strokeStyle = '#0b1020';
      ctx.lineWidth = 2.3 * scale;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Brows
    for (const dir of [-1, 1]) {
      const bx = cx + dir * eyeGap + px * 0.4;
      const by = eyeY - 11.5 * scale + py * 0.35;
      ctx.beginPath();
      ctx.moveTo(bx - dir * 11 * scale, by + eyeTilt * 3.5 * scale);
      ctx.quadraticCurveTo(bx, by - (4.5 + eyeTilt * 2) * scale, bx + dir * 11 * scale, by - eyeTilt * 2.5 * scale);
      ctx.strokeStyle = hair;
      ctx.lineWidth = browT;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Nose
    const nx = cx + px * 0.45;
    const ny = eyeY + 2 * scale;
    ctx.beginPath();
    ctx.moveTo(nx - 2 * scale, ny);
    ctx.lineTo(nx - noseW * 0.5, ny + noseL);
    ctx.quadraticCurveTo(nx, ny + noseL + 4.5 * scale, nx + noseW * 0.5, ny + noseL);
    ctx.strokeStyle = shiftHex(skin, -34);
    ctx.lineWidth = 2 * scale;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Lips
    const my = cy + 31 * scale + chin * 2.2 * scale;
    const mx = cx + px * 0.35;
    ctx.beginPath();
    ctx.moveTo(mx - mouthW * 0.5, my);
    ctx.quadraticCurveTo(mx - mouthW * 0.2, my - lipF * 1.15, mx, my - lipF * 0.55);
    ctx.quadraticCurveTo(mx + mouthW * 0.2, my - lipF * 1.15, mx + mouthW * 0.5, my);
    ctx.quadraticCurveTo(mx, my + lipF * 0.35, mx - mouthW * 0.5, my);
    ctx.fillStyle = shiftHex(skin, -36);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(mx - mouthW * 0.44, my + 0.5 * scale);
    ctx.quadraticCurveTo(mx, my + lipF * 1.85, mx + mouthW * 0.44, my + 0.5 * scale);
    ctx.fillStyle = shiftHex(skin, -20);
    ctx.fill();

    // Headband + Front Hair Curls
    if (hbItem && hbItem.color && hbItem.color !== 'none') {
      ctx.beginPath();
      ctx.roundRect(cx - headW * 0.98, headTop + 18 * scale, headW * 1.96, 11 * scale, 5 * scale);
      ctx.fillStyle = hbItem.color;
      ctx.fill();
    }
    drawWavyHair(ctx, av, cx, cy, headW, headTop, scale, false);
  }

  function renderMainScene(canvas, s, lookX, lookY, closeup) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 381;
    const h = canvas.clientHeight || 465;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const bg = ctx.createRadialGradient(w * 0.5, h * 0.22, 20, w * 0.5, h * 0.55, h * 0.74);
    bg.addColorStop(0, 'rgba(56, 189, 248, 0.18)');
    bg.addColorStop(0.65, 'rgba(7, 15, 34, 0.94)');
    bg.addColorStop(1, 'rgba(2, 6, 17, 1)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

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
      drawHeadAndFace(ctx, s, w * 0.5, h * 0.53, 2.32, lookX, lookY);
      ctx.restore();
      return;
    }

    const floorY = h - 40;
    const pedGrad = ctx.createRadialGradient(w * 0.5, floorY, 8, w * 0.5, floorY, 136);
    pedGrad.addColorStop(0, 'rgba(56, 189, 248, 0.55)');
    pedGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = pedGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY, 132, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, floorY, 104, 17, 0, 0, Math.PI * 2);
    ctx.stroke();

    const cx = w * 0.5 + lookX * 9;
    const scaleY = 0.94 + hN * 0.1;
    const shoulderW = 70 + wN * 20 + bfN * 9;
    const waistW = 41 + wN * 13 + bfN * 15;
    const hipW = 47 + wN * 13 + bfN * 13;
    const legW = 23 + wN * 7 + bfN * 4;

    const neckY = 126;
    const shoulderY = 152;
    const waistY = shoulderY + 114 * scaleY;
    const hipY = waistY + 46 * scaleY;
    const shoeY = floorY - 8;

    // Contoured legs
    for (const dir of [-1, 1]) {
      const lx = cx + dir * (hipW * 0.53);
      const legGrad = ctx.createLinearGradient(lx - legW, hipY, lx + legW, shoeY);
      legGrad.addColorStop(0, shiftHex(skin, 8));
      legGrad.addColorStop(0.55, skin);
      legGrad.addColorStop(1, shiftHex(skin, -28));
      ctx.beginPath();
      ctx.moveTo(lx - legW * 0.56, hipY - 8);
      ctx.quadraticCurveTo(lx - legW * 0.62, (hipY + shoeY) * 0.5, lx - legW * 0.42, shoeY - 30);
      ctx.lineTo(lx + legW * 0.42, shoeY - 30);
      ctx.quadraticCurveTo(lx + legW * 0.62, (hipY + shoeY) * 0.5, lx + legW * 0.56, hipY - 8);
      ctx.closePath();
      ctx.fillStyle = legGrad;
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.48, shoeY - 34, legW * 0.96, 28, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(lx - legW * 0.58 + dir * 5, shoeY - 12, legW * 1.28, 18, 7);
      ctx.fillStyle = shiftHex(jersey, -12);
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Shorts with side panels
    ctx.beginPath();
    ctx.moveTo(cx - waistW, waistY - 6);
    ctx.lineTo(cx + waistW, waistY - 6);
    ctx.lineTo(cx + hipW + 12, hipY + 12);
    ctx.lineTo(cx + 5, hipY + 6);
    ctx.lineTo(cx, hipY + 22);
    ctx.lineTo(cx - 5, hipY + 6);
    ctx.lineTo(cx - hipW - 12, hipY + 12);
    ctx.closePath();
    ctx.fillStyle = shiftHex(jersey, -18);
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Arms with shoulder caps & tapered forearms
    const armThick = 18 + wN * 6 + bfN * 4;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * (shoulderW - 10), shoulderY + 12);
      ctx.bezierCurveTo(
        cx + dir * (shoulderW + 24), shoulderY + 56,
        cx + dir * (shoulderW + 22), waistY - 18,
        cx + dir * (shoulderW + 6), waistY + 18
      );
      ctx.strokeStyle = skin;
      ctx.lineWidth = armThick;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx + dir * (shoulderW + 6), waistY + 28, armThick * 0.45, armThick * 0.62, dir * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = shiftHex(skin, -14);
      ctx.fill();
    }

    // Neck + chin shadow
    ctx.beginPath();
    ctx.roundRect(cx - 15, neckY - 8, 30, 38, 11);
    ctx.fillStyle = shiftHex(skin, -24);
    ctx.fill();

    // Athletic Jersey Torso
    const jGrad = ctx.createLinearGradient(cx - shoulderW, shoulderY, cx + shoulderW, waistY);
    jGrad.addColorStop(0, shiftHex(jersey, 26));
    jGrad.addColorStop(0.5, jersey);
    jGrad.addColorStop(1, shiftHex(jersey, -26));
    ctx.beginPath();
    ctx.moveTo(cx - shoulderW * 0.74, shoulderY);
    ctx.quadraticCurveTo(cx, shoulderY + 12, cx + shoulderW * 0.74, shoulderY);
    ctx.lineTo(cx + waistW, waistY);
    ctx.quadraticCurveTo(cx, waistY + 10, cx - waistW, waistY);
    ctx.closePath();
    ctx.fillStyle = jGrad;
    ctx.fill();
    ctx.strokeStyle = trim;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Side trim stripes
    ctx.strokeStyle = rgba(trim, 0.55);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - shoulderW * 0.68, shoulderY + 14);
    ctx.lineTo(cx - waistW + 4, waistY - 4);
    ctx.moveTo(cx + shoulderW * 0.68, shoulderY + 14);
    ctx.lineTo(cx + waistW - 4, waistY - 4);
    ctx.stroke();

    ctx.fillStyle = trim;
    ctx.font = '900 42px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(num, cx, shoulderY + (waistY - shoulderY) * 0.56);

    drawHeadAndFace(ctx, s, cx, 88, 0.94, lookX, lookY);
    ctx.restore();
  }

  function renderPipHeadshot(canvas, s) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 96;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = '#040917';
    ctx.fillRect(0, 0, size, size);
    drawHeadAndFace(ctx, s, size * 0.5, size * 0.53, 0.78, pointer.x * 0.5, pointer.y * 0.5);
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
    vp.onmouseleave = () => { pointer.x = 0; pointer.y = 0; drawCanvases(); };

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
              <option value="chalamet-curls" ${av.hairStyle === 'chalamet-curls' ? 'selected' : ''}>Chalamet Curly Flow</option>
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
