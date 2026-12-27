// HALFSEC Signal art: the block ring (one tick per Tempo block) and per-market signature rings.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Block ring on a canvas. advance() lights the next tick; call it on every new block.
export function blockRing(canvas, { ticks = 120, trail = 24, long = 10 } = {}) {
  const ctx = canvas.getContext('2d');
  let lit = reduced ? trail : 0;
  let acc = '#8b9cff';
  let base = 'rgba(255,255,255,.08)';
  function size() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    const cs = getComputedStyle(canvas);
    acc = cs.getPropertyValue('--acc').trim() || acc;
    draw();
  }
  function hexToRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) return [139, 156, 255]; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function draw() {
    const w = canvas.width, h = canvas.height, R = Math.min(w, h) / 2 * 0.96;
    const [r, g, b] = hexToRgb(acc);
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ctx.translate(w / 2, h / 2);
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2 - Math.PI / 2;
      const age = (lit - i + ticks) % ticks;
      const major = i % long === 0;
      const len = R * (major ? 0.1 : 0.06);
      ctx.strokeStyle = age < trail ? `rgba(${r},${g},${b},${(1 - age / trail).toFixed(3)})` : base;
      ctx.lineWidth = Math.max(1, R * (major ? 0.0065 : 0.0042));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R, Math.sin(a) * R);
      ctx.lineTo(Math.cos(a) * (R - len), Math.sin(a) * (R - len));
      ctx.stroke();
    }
    ctx.restore();
  }
  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  return {
    advance() { if (reduced) return; lit = (lit + 1) % ticks; draw(); },
    stop() { ro.disconnect(); },
  };
}

// Signature ring: 36 ticks around a market's logo, lengths drawn from its address bytes.
const cache = new Map();
export function signature(address = '', size = 48) {
  const key = address.toLowerCase() + ':' + size;
  if (cache.has(key)) return cache.get(key);
  const hex = (address.replace(/^0x/i, '') + '0'.repeat(72)).slice(0, 72);
  const n = 36, c = size / 2, outer = c - 1, inner = c - Math.max(3, size * 0.12);
  let d = '';
  for (let i = 0; i < n; i++) {
    const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255;
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r1 = inner + (outer - inner) * (0.25 + 0.75 * (1 - v));
    d += `M${(c + Math.cos(a) * r1).toFixed(2)} ${(c + Math.sin(a) * r1).toFixed(2)}L${(c + Math.cos(a) * outer).toFixed(2)} ${(c + Math.sin(a) * outer).toFixed(2)}`;
  }
  const lead = parseInt(hex.slice(0, 2), 16) % n;
  const la = (lead / n) * Math.PI * 2 - Math.PI / 2;
  const svg = `<svg class="sig" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="${size > 40 ? 1.3 : 1}" stroke-linecap="round" fill="none"/><path d="M${(c + Math.cos(la) * inner).toFixed(2)} ${(c + Math.sin(la) * inner).toFixed(2)}L${(c + Math.cos(la) * outer).toFixed(2)} ${(c + Math.sin(la) * outer).toFixed(2)}" stroke="var(--acc)" stroke-width="${size > 40 ? 2 : 1.6}" stroke-linecap="round"/></svg>`;
  cache.set(key, svg);
  return svg;
}

// Repayment ring: one tick per scheduled payment on a faint track. status: 'paid' | 'due' | 'missed'.
export function repaymentRing(schedule, size = 160) {
  const n = schedule.length, c = size / 2, outer = c - 2, inner = c - size * 0.16;
  const col = { paid: 'var(--up)', due: 'var(--line-2)', missed: 'var(--down)' };
  const paid = schedule.filter((s) => s === 'paid').length;
  const track = `<circle cx="${c}" cy="${c}" r="${((outer + inner) / 2).toFixed(2)}" fill="none" stroke="var(--line-2)" stroke-opacity=".7" stroke-width="${Math.max(1, size * 0.012).toFixed(2)}" stroke-dasharray="${Math.max(1, size * 0.01).toFixed(2)} ${Math.max(2, size * 0.035).toFixed(2)}"/>`;
  return `<svg class="repay" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${n ? `${paid} of ${n} payments made` : 'No payments scheduled yet'}">${track}${schedule.map((s, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return `<line x1="${(c + Math.cos(a) * inner).toFixed(2)}" y1="${(c + Math.sin(a) * inner).toFixed(2)}" x2="${(c + Math.cos(a) * outer).toFixed(2)}" y2="${(c + Math.sin(a) * outer).toFixed(2)}" stroke="${col[s]}" stroke-width="${Math.max(1.5, Math.min(size * 0.035, ((Math.PI * 2 * (outer + inner) / 2) / n) * 0.35)).toFixed(2)}" stroke-linecap="round"/>`;
  }).join('')}</svg>`;
}
