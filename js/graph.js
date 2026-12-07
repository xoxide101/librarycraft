/* LibraryCraft Interactive 2D Grapher / Function Plotter:
 * - Multi-curve y = f(x) plotting via LC.math.evaluate (radians mode for trig)
 * - Pan (mouse/touch drag), Zoom (wheel & buttons), live (x, y) trace crosshair
 * - Automatic root finder (y = 0) & pairwise curve intersection finder
 * - Export PNG + direct integration from Formula Studio
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const COLORS = ['#f2b705', '#4fd1b0', '#7fa8ff', '#f06292', '#ff9f5a', '#ba68c8'];
  const GS = {
    curves: [
      { expr: 'sin(x) * 3', on: true, color: COLORS[0] },
      { expr: 'x^2 / 4 - 2', on: true, color: COLORS[1] },
      { expr: '0.5 * x + 1', on: false, color: COLORS[2] }
    ],
    xmin: -10, xmax: 10, ymin: -6, ymax: 6,
    deg: false
  };

  function fmt(x) {
    if (!Number.isFinite(x)) return '—';
    if (Math.abs(x) < 1e-9) return '0';
    return Number(x.toPrecision(5)).toString();
  }

  function evalY(expr, x) {
    try {
      const y = LC.math.evaluate(expr, { x }, GS.deg);
      return Number.isFinite(y) ? y : NaN;
    } catch (e) { return NaN; }
  }

  function bisect(fn, a, b) {
    let fa = fn(a), fb = fn(b);
    if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
    if (Math.abs(fa) < 1e-10) return a;
    if (Math.abs(fb) < 1e-10) return b;
    if (fa * fb > 0) return null;
    for (let i = 0; i < 36; i++) {
      const m = 0.5 * (a + b), fm = fn(m);
      if (!Number.isFinite(fm)) return null;
      if (Math.abs(fm) < 1e-10) return m;
      if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; }
    }
    return 0.5 * (a + b);
  }

  function plotFromStudio(expr) {
    GS.curves[0] = { expr, on: true, color: COLORS[0] };
    GS.curves.slice(1).forEach(c => { c.on = false; });
    GS.xmin = -10; GS.xmax = 10; GS.ymin = -10; GS.ymax = 10;
  }

  function renderGraph(host, ctx) {
    const { h, toast } = ctx;
    host.replaceChildren();
    const wrap = h('div', { class: 'studio-wrap' });

    // Curve list editor
    const cList = h('div', { class: 'ref-list' });
    const canvas = h('canvas', { width: 760, height: 420, class: 'graph-canvas' });
    const gctx = canvas.getContext('2d');
    const traceOut = h('div', { class: 'dim', style: 'font-family:ui-monospace,Consolas,monospace;font-size:.88rem;min-height:1.4em', text: 'Hover or drag on the graph to pan & trace (x, y).' });
    const featBox = h('div', { class: 'card', style: 'padding:10px 12px' });

    let traceX = null;

    function toPx(x, y) {
      const px = ((x - GS.xmin) / (GS.xmax - GS.xmin)) * canvas.width;
      const py = ((GS.ymax - y) / (GS.ymax - GS.ymin)) * canvas.height;
      return [px, py];
    }
    function fromPx(px, py) {
      const x = GS.xmin + (px / canvas.width) * (GS.xmax - GS.xmin);
      const y = GS.ymax - (py / canvas.height) * (GS.ymax - GS.ymin);
      return [x, y];
    }

    function niceStep(range) {
      const rough = range / 10;
      const pow = Math.pow(10, Math.floor(Math.log10(rough)));
      const frac = rough / pow;
      return (frac <= 1.5 ? 1 : frac <= 3.5 ? 2 : frac <= 7.5 ? 5 : 10) * pow;
    }

    function draw() {
      const W = canvas.width, H = canvas.height;
      const dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && window.matchMedia('(prefers-color-scheme:dark)').matches);
      gctx.fillStyle = dark ? '#18150c' : '#fffdf6';
      gctx.fillRect(0, 0, W, H);

      // Grid
      const sx = niceStep(GS.xmax - GS.xmin), sy = niceStep(GS.ymax - GS.ymin);
      gctx.strokeStyle = dark ? '#332d18' : '#e6dcb8';
      gctx.lineWidth = 1;
      gctx.font = '11px Segoe UI, sans-serif';
      gctx.fillStyle = dark ? '#bdb084' : '#665c37';

      for (let x = Math.ceil(GS.xmin / sx) * sx; x <= GS.xmax; x += sx) {
        const [px] = toPx(x, 0);
        gctx.beginPath(); gctx.moveTo(px, 0); gctx.lineTo(px, H); gctx.stroke();
        if (Math.abs(x) > 1e-9) gctx.fillText(fmt(x), px + 3, Math.min(H - 6, Math.max(14, toPx(0, 0)[1] + 13)));
      }
      for (let y = Math.ceil(GS.ymin / sy) * sy; y <= GS.ymax; y += sy) {
        const [, py] = toPx(0, y);
        gctx.beginPath(); gctx.moveTo(0, py); gctx.lineTo(W, py); gctx.stroke();
        if (Math.abs(y) > 1e-9) gctx.fillText(fmt(y), Math.min(W - 34, Math.max(4, toPx(0, 0)[0] + 5)), py - 3);
      }

      // Axes
      const [ax, ay] = toPx(0, 0);
      gctx.strokeStyle = dark ? '#8a7a42' : '#7a6c36';
      gctx.lineWidth = 1.6;
      if (ax >= 0 && ax <= W) { gctx.beginPath(); gctx.moveTo(ax, 0); gctx.lineTo(ax, H); gctx.stroke(); }
      if (ay >= 0 && ay <= H) { gctx.beginPath(); gctx.moveTo(0, ay); gctx.lineTo(W, ay); gctx.stroke(); }

      const active = GS.curves.filter(c => c.on && c.expr.trim());
      const roots = [];
      const inters = [];
      const N = 320;
      const dx = (GS.xmax - GS.xmin) / N;

      // Plot each curve & collect roots
      active.forEach((c, ci) => {
        gctx.strokeStyle = c.color;
        gctx.lineWidth = 2.4;
        gctx.beginPath();
        let pen = false, prevX = GS.xmin, prevY = evalY(c.expr, prevX);
        for (let i = 0; i <= N; i++) {
          const x = GS.xmin + i * dx;
          const y = evalY(c.expr, x);
          if (i > 0 && Number.isFinite(prevY) && Number.isFinite(y) && prevY * y <= 0 && Math.abs(y - prevY) < (GS.ymax - GS.ymin) * 2) {
            const r = bisect(t => evalY(c.expr, t), prevX, x);
            if (r !== null && roots.length < 16 && !roots.some(o => Math.abs(o.x - r) < dx * 0.5 && o.ci === ci)) {
              roots.push({ ci, x: r, color: c.color, expr: c.expr });
            }
          }
          if (!Number.isFinite(y) || Math.abs(y) > (GS.ymax - GS.ymin) * 50) { pen = false; }
          else {
            const [px, py] = toPx(x, y);
            if (!pen) { gctx.moveTo(px, py); pen = true; } else gctx.lineTo(px, py);
          }
          prevX = x; prevY = y;
        }
        gctx.stroke();
      });

      // Pairwise intersections between first two active curves
      if (active.length >= 2) {
        const c1 = active[0], c2 = active[1];
        let prevX = GS.xmin, prevD = evalY(c1.expr, prevX) - evalY(c2.expr, prevX);
        for (let i = 1; i <= N; i++) {
          const x = GS.xmin + i * dx;
          const d = evalY(c1.expr, x) - evalY(c2.expr, x);
          if (Number.isFinite(prevD) && Number.isFinite(d) && prevD * d <= 0 && Math.abs(d - prevD) < (GS.ymax - GS.ymin) * 2) {
            const ix = bisect(t => evalY(c1.expr, t) - evalY(c2.expr, t), prevX, x);
            if (ix !== null && inters.length < 10) inters.push({ x: ix, y: evalY(c1.expr, ix) });
          }
          prevX = x; prevD = d;
        }
      }

      // Draw root & intersection dots
      roots.forEach(r => {
        const [px, py] = toPx(r.x, 0);
        gctx.fillStyle = r.color; gctx.beginPath(); gctx.arc(px, py, 4.5, 0, Math.PI * 2); gctx.fill();
      });
      inters.forEach(p => {
        const [px, py] = toPx(p.x, p.y);
        gctx.fillStyle = '#ffffff'; gctx.strokeStyle = '#000000'; gctx.lineWidth = 2;
        gctx.beginPath(); gctx.arc(px, py, 5, 0, Math.PI * 2); gctx.fill(); gctx.stroke();
      });

      // Crosshair trace
      if (traceX !== null) {
        const [px] = toPx(traceX, 0);
        gctx.strokeStyle = dark ? '#ffffff44' : '#00000033';
        gctx.lineWidth = 1; gctx.setLineDash([4, 4]);
        gctx.beginPath(); gctx.moveTo(px, 0); gctx.lineTo(px, H); gctx.stroke();
        gctx.setLineDash([]);
        const parts = [`x = ${fmt(traceX)}`];
        active.forEach((c, idx) => {
          const y = evalY(c.expr, traceX);
          if (Number.isFinite(y)) {
            const [cx, cy] = toPx(traceX, y);
            gctx.fillStyle = c.color; gctx.beginPath(); gctx.arc(cx, cy, 4.5, 0, Math.PI * 2); gctx.fill();
            parts.push(`f${idx + 1}(x) = ${fmt(y)}`);
          }
        });
        traceOut.textContent = parts.join('   |   ');
      }

      // Feature summary
      featBox.replaceChildren();
      const lines = [];
      if (roots.length) lines.push('Roots (y = 0): ' + roots.map(r => `x ≈ ${fmt(r.x)}`).join(', '));
      if (inters.length) lines.push('Intersections (f₁ = f₂): ' + inters.map(p => `(${fmt(p.x)}, ${fmt(p.y)})`).join(', '));
      featBox.append(h('div', { class: 'dim', text: lines.length ? lines.join('   ·   ') : 'No roots or intersections found in the current window.' }));
    }

    function drawCurvesUI() {
      cList.replaceChildren();
      GS.curves.forEach((c, idx) => {
        const chk = h('input', { type: 'checkbox', checked: c.on, onchange: () => { c.on = chk.checked; draw(); } });
        const inp = h('input', { type: 'text', class: 'math-in', value: c.expr, placeholder: 'e.g. sin(x), x^2 - 4, 2x + 1', oninput: () => { c.expr = inp.value; draw(); } });
        cList.append(h('div', { class: 'math-row', style: 'margin:3px 0' },
          chk,
          h('span', { class: 'pt-dot', style: `background:${c.color};width:12px;height:12px` }),
          h('strong', { text: `f${idx + 1}(x) =` }),
          inp,
          GS.curves.length > 1 ? h('button', { type: 'button', class: 'btn sm', text: '✕', onclick: () => { GS.curves.splice(idx, 1); drawCurvesUI(); draw(); } }) : null
        ));
      });
    }

    // Pan & zoom interactions
    let drag = null;
    canvas.addEventListener('pointerdown', e => {
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, xmin: GS.xmin, xmax: GS.xmax, ymin: GS.ymin, ymax: GS.ymax };
    });
    canvas.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      const px = (e.clientX - r.left) * (canvas.width / r.width);
      const py = (e.clientY - r.top) * (canvas.height / r.height);
      if (drag) {
        const dx = ((e.clientX - drag.x) / r.width) * (drag.xmax - drag.xmin);
        const dy = ((e.clientY - drag.y) / r.height) * (drag.ymax - drag.ymin);
        GS.xmin = drag.xmin - dx; GS.xmax = drag.xmax - dx;
        GS.ymin = drag.ymin + dy; GS.ymax = drag.ymax + dy;
      }
      traceX = fromPx(px, py)[0];
      draw();
    });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('pointerleave', () => { drag = null; traceX = null; draw(); });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      zoom(e.deltaY > 0 ? 1.2 : 0.8);
    }, { passive: false });

    function zoom(factor) {
      const cx = (GS.xmin + GS.xmax) / 2, cy = (GS.ymin + GS.ymax) / 2;
      const hw = ((GS.xmax - GS.xmin) / 2) * factor, hh = ((GS.ymax - GS.ymin) / 2) * factor;
      GS.xmin = cx - hw; GS.xmax = cx + hw; GS.ymin = cy - hh; GS.ymax = cy + hh;
      draw();
    }

    const ctrlBar = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn sm', text: '+ Add curve', onclick: () => { if (GS.curves.length < 6) { GS.curves.push({ expr: 'cos(x)', on: true, color: COLORS[GS.curves.length % COLORS.length] }); drawCurvesUI(); draw(); } } }),
      h('button', { type: 'button', class: 'btn sm', text: 'Zoom +', onclick: () => zoom(0.75) }),
      h('button', { type: 'button', class: 'btn sm', text: 'Zoom −', onclick: () => zoom(1.33) }),
      h('button', { type: 'button', class: 'btn sm', text: 'Reset view', onclick: () => { GS.xmin = -10; GS.xmax = 10; GS.ymin = -6; GS.ymax = 6; draw(); } }),
      h('button', { type: 'button', class: 'btn sm', text: GS.deg ? 'Angles: DEG' : 'Angles: RAD', onclick: ev => { GS.deg = !GS.deg; ev.currentTarget.textContent = GS.deg ? 'Angles: DEG' : 'Angles: RAD'; draw(); } }),
      h('button', { type: 'button', class: 'btn sm', text: '⬇ PNG', onclick: () => { const a = h('a', { href: canvas.toDataURL('image/png'), download: 'librarycraft-graph.png' }); a.click(); toast('Graph saved as PNG'); } })
    );

    wrap.append(cList, ctrlBar, canvas, traceOut, featBox);
    host.append(wrap);
    drawCurvesUI();
    draw();
  }

  LC.graph = { state: GS, render: renderGraph, plotFromStudio };
})();
