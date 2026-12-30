(() => {
  const L = window.LockIn;
  const SKIN_SWATCHES = ['#f5d5be', '#e5b899', '#d29e76', '#c68b59', '#a66d43', '#84502e', '#5e361e'];
  const HAIR_SWATCHES = ['#111114', '#1b1411', '#312118', '#543521', '#784e2c', '#9c7244'];

  L.shadeHex = (hex, percent) => {
    const clean = String(hex || '#c68b59').replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
    const r = L.clamp(((num >> 16) & 255) + Math.round(2.55 * percent), 0, 255);
    const g = L.clamp(((num >> 8) & 255) + Math.round(2.55 * percent), 0, 255);
    const b = L.clamp((num & 255) + Math.round(2.55 * percent), 0, 255);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };

  L.computeVitals = () => {
    const av = L.state.avatar;
    const h = L.clamp(Number(av.heightIn) || 73, 62, 84);
    const w = L.clamp(Number(av.weightLbs) || 175, 120, 260);
    const bf = L.clamp(Number(av.bodyFat) || 13, 6, 30);
    return {
      strength: L.clamp(Math.round(52 + (w - 135) * 0.32 + (h - 72) * 0.35 - bf * 0.35), 45, 99),
      speed: L.clamp(Math.round(80 - (w - 175) * 0.22 - Math.max(0, h - 76) * 1.4 - (bf - 13) * 0.5), 45, 99),
      vertical: L.clamp(Math.round(64 + (h - 72) * 1.15 - Math.abs(w - 172) * 0.16 - Math.max(0, bf - 14) * 0.45), 45, 99),
      frame: h >= 78 ? 'Stretch Wing' : w >= 210 ? 'Power Builder' : h <= 70 ? 'Quick Guard' : 'Balanced Two-Way'
    };
  };

  L.renderHeadshot = () => {
    const av = L.state.avatar;
    const eq = L.state.equipped;
    const skin = av.skinTone || '#c68b59';
    const skinShade = L.shadeHex(skin, -18);
    const skinHi = L.shadeHex(skin, 14);
    const hc = av.hairColor || '#1b1411';
    const hcDark = L.shadeHex(hc, -24);
    const hcHi = L.shadeHex(hc, 30);
    const jItem = L.getItem ? L.getItem(eq.jersey) : { color: '#6d4734', trim: '#e7d5c9' };
    const hbItem = L.getItem ? L.getItem(eq.headband) : { color: 'none' };

    const jawHalf = 19 + ((av.jawWidth - 50) / 50) * 2.6;
    const eyeSp = 8.6 + ((av.eyeSpacing - 50) / 50) * 1.6;
    const eyeRx = 2.4 + ((av.eyeSize - 50) / 50) * 0.55;
    const mouthW = 6.0 + ((av.mouthWidth - 50) / 50) * 1.4;
    const vol = L.clamp(Number(av.hairVolume ?? 68), 0, 100) / 100;
    const sweep = ((L.clamp(Number(av.hairSweep ?? 65), 0, 100) - 50) / 50) * 6;
    const crownY = 23 - vol * 11;

    let facial = '';
    if (av.facialHair === 'stubble') facial = `<path d="M ${62-jawHalf+4} 77 Q 62 95 ${62+jawHalf-4} 77 Q 62 87 ${62-jawHalf+4} 77 Z" fill="${hcDark}" opacity="0.3"/>`;
    else if (av.facialHair === 'short-beard') facial = `<path d="M ${62-jawHalf+3} 73 Q 62 96 ${62+jawHalf-3} 73 Q 62 85 ${62-jawHalf+3} 73 Z" fill="${hcDark}" opacity="0.86"/>`;
    else if (av.facialHair === 'goatee') facial = `<path d="M 55 87 Q 62 96 69 87 Z" fill="${hcDark}" opacity="0.85"/>`;

    const backHair = av.hairStyle === 'short-athletic' ? '' : `
      <path d="M 32 58 C 28 ${crownY + 12}, 36 ${crownY - 2}, 62 ${crownY} C 88 ${crownY - 2}, 96 ${crownY + 12}, 92 58 C 93 74, 86 84, 78 86 C 75 74, 49 74, 46 86 C 38 84, 31 74, 32 58 Z" fill="${hcDark}"/>
    `;

    const frontHair = av.hairStyle === 'short-athletic'
      ? `<path d="M 39 54 C 39 ${crownY + 14}, 85 ${crownY + 14}, 85 54 C 78 44, 46 44, 39 54 Z" fill="${hc}"/>`
      : `
        <path d="M 35 62 C 32 ${crownY + 8}, 44 ${crownY - 4}, ${64 + sweep * 0.4} ${crownY + 4} C 82 ${crownY - 2}, 92 ${crownY + 10}, 89 62 C 85 48, 76 44, 68 53 C 62 45, 52 46, 44 57 C 40 53, 37 57, 35 62 Z" fill="${hc}"/>
        <path d="M 43 ${crownY + 18} Q ${58 + sweep * 0.5} ${crownY + 6} ${76 + sweep * 0.5} ${crownY + 19}" fill="none" stroke="${hcHi}" stroke-width="2.4" stroke-linecap="round" opacity="0.55"/>
        <path d="M 48 ${crownY + 26} Q ${64 + sweep * 0.4} ${crownY + 16} ${80 + sweep * 0.4} ${crownY + 27}" fill="none" stroke="${hcHi}" stroke-width="1.5" stroke-linecap="round" opacity="0.32"/>
      `;

    const hb = hbItem && hbItem.color !== 'none'
      ? `<path d="M 39 52 Q 62 46 85 52 L 84 59 Q 62 53 40 59 Z" fill="${hbItem.color}" />` : '';

    return `<svg viewBox="0 0 124 124" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="hsSkin" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="${skinHi}"/><stop offset="60%" stop-color="${skin}"/><stop offset="100%" stop-color="${skinShade}"/>
        </linearGradient>
      </defs>
      <path d="M 8 124 C 16 97, 38 91, 62 91 C 86 91, 108 97, 116 124 Z" fill="${jItem.color}"/>
      <path d="M 45 93 L 62 106 L 79 93" fill="none" stroke="${jItem.trim || '#e2e8f0'}" stroke-width="3" opacity="0.7"/>
      <rect x="52" y="83" width="20" height="18" rx="6" fill="${skinShade}"/>
      ${backHair}
      <ellipse cx="40" cy="66" rx="4" ry="6.5" fill="${skinShade}"/>
      <ellipse cx="84" cy="66" rx="4" ry="6.5" fill="${skinShade}"/>
      <path d="M 41 56 C 41 37, 83 37, 83 56 C 83 72, ${62+jawHalf} 83, 62 90 C ${62-jawHalf} 83, 41 72, 41 56 Z" fill="url(#hsSkin)"/>
      <path d="M ${62-eyeSp-4.5} 59 Q ${62-eyeSp} 56.5 ${62-eyeSp+4.5} 58.5" stroke="${hcDark}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <path d="M ${62+eyeSp-4.5} 58.5 Q ${62+eyeSp} 56.5 ${62+eyeSp+4.5} 59" stroke="${hcDark}" stroke-width="2.1" fill="none" stroke-linecap="round"/>
      <ellipse cx="${62-eyeSp}" cy="64" rx="${eyeRx}" ry="1.8" fill="#0f172a"/>
      <ellipse cx="${62+eyeSp}" cy="64" rx="${eyeRx}" ry="1.8" fill="#0f172a"/>
      <path d="M 62 64 L 60.5 73 Q 62 74.5 64 73" fill="none" stroke="${skinShade}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M ${62-mouthW} 80 Q 62 82.6 ${62+mouthW} 80" fill="none" stroke="${L.shadeHex(skin,-30)}" stroke-width="1.9" stroke-linecap="round"/>
      ${facial}${hb}${frontHair}
    </svg>`;
  };

  // Fallback Locker Room panel until Unit 2B mounts the 3D studio
  L.renderLocker = L.renderLocker || (container => {
    const s = L.state, av = s.avatar, vit = L.computeVitals();
    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong>Unit 2A · Vitals & Headshot</strong>
        <span class="vc-tag mono">${L.esc(vit.frame)}</span>
      </div>
      <div class="grid-2" style="margin-bottom:10px;">
        <div class="field"><label>Player Name</label><input class="input" id="pName2a" value="${L.esc(s.player.name)}" /></div>
        <div class="field"><label>Jersey #</label><input class="input mono" id="pJers2a" maxlength="3" value="${L.esc(s.player.jersey)}" /></div>
      </div>
      <div class="grid-3" style="margin-bottom:12px;">
        <div class="field"><label>Height <span class="mono" id="lHt2a">${L.fmtHeight(av.heightIn)}</span></label><input class="range" type="range" min="62" max="84" id="rHt2a" value="${av.heightIn}" /></div>
        <div class="field"><label>Weight <span class="mono" id="lWt2a">${av.weightLbs} lbs</span></label><input class="range" type="range" min="120" max="260" id="rWt2a" value="${av.weightLbs}" /></div>
        <div class="field"><label>Body Fat <span class="mono" id="lBf2a">${av.bodyFat}%</span></label><input class="range" type="range" min="6" max="30" id="rBf2a" value="${av.bodyFat}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Skin Tone</label><div class="swatches">${SKIN_SWATCHES.map(c=>`<button type="button" class="swatch ${av.skinTone===c?'active':''}" data-sk2a="${c}" style="background:${c};"></button>`).join('')}</div></div>
        <div class="field"><label>Hair Color</label><div class="swatches">${HAIR_SWATCHES.map(c=>`<button type="button" class="swatch ${av.hairColor===c?'active':''}" data-hr2a="${c}" style="background:${c};"></button>`).join('')}</div></div>
      </div>
      <div class="grid-3" style="margin-top:12px;">
        <div class="kpi"><div class="muted">STR</div><div class="kpi-v mono">${vit.strength}</div></div>
        <div class="kpi"><div class="muted">SPD</div><div class="kpi-v mono">${vit.speed}</div></div>
        <div class="kpi"><div class="muted">VERT</div><div class="kpi-v mono" style="color:var(--accent-2)">${vit.vertical}</div></div>
      </div>`;
    const sync = () => { L.save(); L.render(); };
    document.getElementById('pName2a').oninput = e => { s.player.name = e.target.value || 'MYPLAYER'; L.save(); };
    document.getElementById('pJers2a').oninput = e => { s.player.jersey = e.target.value.slice(0, 3); sync(); };
    document.getElementById('rHt2a').oninput = e => { av.heightIn = Number(e.target.value); sync(); };
    document.getElementById('rWt2a').oninput = e => { av.weightLbs = Number(e.target.value); sync(); };
    document.getElementById('rBf2a').oninput = e => { av.bodyFat = Number(e.target.value); sync(); };
    container.querySelectorAll('[data-sk2a]').forEach(b => b.onclick = () => { av.skinTone = b.dataset.sk2a; sync(); });
    container.querySelectorAll('[data-hr2a]').forEach(b => b.onclick = () => { av.hairColor = b.dataset.hr2a; sync(); });
  });
})();
