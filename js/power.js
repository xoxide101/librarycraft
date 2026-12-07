/* LibraryCraft Power Tools:
 * - PWA Service Worker registration
 * - One-Click Full Workspace Backup & Restore (.json of all lc.* / lc_* user data)
 * - Global Quick-Jump Command Palette (Ctrl+K)
 * Standalone zero-dependency module attached to window.LC.power
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // 1. Register Offline Service Worker
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  function notify(msg) {
    const t = document.getElementById('toast');
    if (t) {
      t.textContent = msg;
      t.hidden = false;
      clearTimeout(notify._t);
      notify._t = setTimeout(() => { t.hidden = true; }, 2200);
    }
  }

  // 2. Full Workspace Backup & Restore
  function collectBackup() {
    const data = {};
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (/^lc[._]/i.test(k) || /^librarycraft/i.test(k))) {
        data[k] = localStorage.getItem(k);
        count++;
      }
    }
    return {
      app: 'LibraryCraft',
      version: '0.4.0',
      exportedAt: new Date().toISOString(),
      keyCount: count,
      storage: data
    };
  }

  function exportBackup() {
    const payload = collectBackup();
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `librarycraft-workspace-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    notify(`Exported workspace backup (${payload.keyCount} items)`);
  }

  function importBackup() {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const map = parsed && parsed.storage && typeof parsed.storage === 'object' ? parsed.storage : null;
        if (!map) { notify('Invalid LibraryCraft backup file'); return; }
        let n = 0;
        for (const k of Object.keys(map)) {
          if (/^lc[._]/i.test(k) || /^librarycraft/i.test(k)) {
            localStorage.setItem(k, String(map[k]));
            n++;
          }
        }
        notify(`Restored ${n} workspace items — reloading…`);
        setTimeout(() => location.reload(), 900);
      } catch (e) {
        notify('Could not read backup JSON');
      }
    };
    inp.click();
  }

  // 3. Global Quick-Jump Palette (Ctrl+K)
  function injectStyles() {
    if (document.getElementById('lc-palette-css')) return;
    const st = document.createElement('style');
    st.id = 'lc-palette-css';
    st.textContent = `
      #lcPalBack{position:fixed;inset:0;background:#0006;z-index:1200;display:flex;align-items:flex-start;justify-content:center;padding:10vh 14px 20px;backdrop-filter:blur(2px)}
      #lcPalBack[hidden]{display:none}
      #lcPalBox{width:100%;max-width:580px;background:var(--panel,#fff);color:var(--fg,#201f1e);border:1px solid var(--line2,#d2d0ce);border-radius:14px;box-shadow:0 18px 48px #0005;overflow:hidden;display:flex;flex-direction:column}
      #lcPalHead{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line,#e1dfdd)}
      #lcPalIn{flex:1;border:none;outline:none;background:transparent;color:inherit;font-size:1rem;font-weight:500}
      #lcPalKbd{font-size:.72rem;color:var(--muted,#605e5c);border:1px solid var(--line2,#d2d0ce);border-radius:6px;padding:2px 6px}
      #lcPalList{max-height:54vh;overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:2px}
      .lc-pal-it{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:1px solid transparent;border-radius:8px;background:transparent;color:inherit;text-align:left;cursor:pointer;font-size:.9rem}
      .lc-pal-it:hover,.lc-pal-it.on{background:color-mix(in srgb,var(--amber,#0078d4) 16%,transparent);border-color:color-mix(in srgb,var(--amber,#0078d4) 40%,transparent)}
      .lc-pal-b{margin-left:auto;font-size:.72rem;padding:2px 7px;border-radius:999px;background:var(--ribbon,#f3f2f1);color:var(--muted,#605e5c);white-space:nowrap}
      .lc-pal-sub{font-size:.76rem;color:var(--muted,#605e5c);margin-left:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      #lcPalFoot{display:flex;gap:12px;padding:7px 12px;border-top:1px solid var(--line,#e1dfdd);font-size:.74rem;color:var(--muted,#605e5c);background:var(--ribbon,#faf9f8)}
      #lcPalBtn{border:1px solid var(--line2,#d2d0ce);border-radius:8px;padding:4px 8px;background:var(--panel,#fff);color:var(--fg,#323130);font-size:.76rem;font-weight:600;cursor:pointer;margin-right:4px;white-space:nowrap}
    `;
    document.head.appendChild(st);
  }

  function clickRibbon(tabName, btnTextMatch) {
    const tabBtn = Array.from(document.querySelectorAll('#tabs button')).find(b => b.textContent.trim().toLowerCase() === tabName.toLowerCase());
    if (tabBtn) tabBtn.click();
    if (btnTextMatch) {
      setTimeout(() => {
        const re = new RegExp(btnTextMatch, 'i');
        const btn = Array.from(document.querySelectorAll('#ribbon button')).find(b => re.test(b.textContent));
        if (btn) btn.click();
      }, 20);
    }
  }

  function buildCatalog() {
    const items = [
      { label: 'Calculator (Standard / Scientific / Sharp / Programmer)', badge: 'Math', run: () => clickRibbon('Math', 'Calculator') },
      { label: 'Algebra Solver (Step-by-Step)', badge: 'Math', run: () => clickRibbon('Math', 'Algebra') },
      { label: 'Formula Studio (Sliders & What-If)', badge: 'Math', run: () => clickRibbon('Math', 'Formula Studio') },
      { label: '2D Function Grapher', badge: 'Math', run: () => clickRibbon('Math', 'Graph') },
      { label: 'Guided Standard Formulas (38)', badge: 'Math', run: () => clickRibbon('Math', 'Formulas') },
      { label: 'Formula Notebook', badge: 'Math', run: () => clickRibbon('Math', 'Notebook') },
      { label: 'Lean 4 Proof Workbench', badge: 'Math', run: () => clickRibbon('Math', 'Lean') },
      { label: 'Periodic Table (118 Elements)', badge: 'Science', run: () => clickRibbon('Science', 'Periodic') },
      { label: '100,000 Digits of Pi', badge: 'Science', run: () => clickRibbon('Science', 'Pi') },
      { label: 'Prime Number Explorer', badge: 'Science', run: () => clickRibbon('Science', 'Primes') },
      { label: 'CODATA Constants & World Clocks', badge: 'Science', run: () => clickRibbon('Science', 'Constants|World') },
      { label: 'Solar System & Earth Almanac', badge: 'Science', run: () => clickRibbon('Science', 'Solar') },
      { label: 'Tech Docs & Copy-Paste Recipes (Python, Linux, PowerShell, SQL, AI)', badge: 'Computers', run: () => clickRibbon('Computers', 'Tech Docs|Snippets') },
      { label: 'BASIC Studio (MS / GFA / Visual Basic)', badge: 'Computers', run: () => clickRibbon('Computers', 'BASIC') },
      { label: 'Boolean Truth Table & IPv4/CIDR Subnet Calculator', badge: 'Computers', run: () => clickRibbon('Computers', 'Boolean|CIDR') },
      { label: 'Developer Reference (Regex, Colors, HTTP, Ports, ASCII)', badge: 'Computers', run: () => clickRibbon('Computers', 'Dev Ref') },
      { label: 'Interactive Reading Room (.txt / .md / .html)', badge: 'Reference', run: () => clickRibbon('Reference', 'Reading') },
      { label: 'Bibliography & Citation Builder (APA / MLA / Chicago / BibTeX)', badge: 'Reference', run: () => clickRibbon('Reference', 'Bibliography') },
      { label: 'Unit Converter & Quick Reference', badge: 'Reference', run: () => clickRibbon('Reference', 'Quick Ref') },
      { label: 'Personal Notes Shelf', badge: 'Reference', run: () => clickRibbon('Reference', 'Notes') },
      { label: 'Courses & Lesson Plans', badge: 'Learn', run: () => clickRibbon('Learn', 'Courses') },
      { label: 'Universal Flashcard Studio', badge: 'Learn', run: () => clickRibbon('Learn', 'Flashcard') },
      { label: 'Test Builder & Publisher', badge: 'Learn', run: () => clickRibbon('Learn', 'Test Builder') },
      { label: 'Student Answer Grader & CSV Analytics', badge: 'Learn', run: () => clickRibbon('Learn', 'Grader') },
      { label: 'Printable Study-Packet Builder', badge: 'Learn', run: () => clickRibbon('Learn', 'Study-Packet|Packet') },
      { label: 'Typing Practice & Speed Test', badge: 'Learn', run: () => clickRibbon('Learn', 'Typing') },
      { label: 'Skills & Drills (US/Russian Math, Handwriting, Perception)', badge: 'Learn', run: () => clickRibbon('Learn', 'Skills|Drills') },
      { label: 'Export Full Workspace Backup (.json)', badge: 'Backup', run: exportBackup },
      { label: 'Import Workspace Backup (.json)', badge: 'Backup', run: importBackup },
      { label: 'Toggle Light / Dark Theme', badge: 'View', run: () => { const b = document.getElementById('themeBtn'); if (b) b.click(); } }
    ];

    if (LC.math && Array.isArray(LC.math.FORMULAS)) {
      LC.math.FORMULAS.forEach(f => {
        items.push({
          label: f.name,
          sub: f.cat,
          badge: 'Formula',
          run: () => {
            LC.math.state.selFormula = f.id;
            clickRibbon('Math', 'Formulas');
          }
        });
      });
    }

    if (LC.science && Array.isArray(LC.science.EL_DATA)) {
      LC.science.EL_DATA.forEach(el => {
        items.push({
          label: `${el.name} (${el.sym}, #${el.z})`,
          sub: el.cat || '',
          badge: 'Element',
          run: () => {
            clickRibbon('Science', 'Periodic');
            setTimeout(() => {
              const btn = document.querySelector(`.pt-cell[title^="${el.z} "]`);
              if (btn) btn.click();
            }, 80);
          }
        });
      });
    }

    return items;
  }

  let palBack, palIn, palList, palIdx = 0, palMatches = [];

  function ensurePalette() {
    if (palBack) return;
    injectStyles();
    palBack = document.createElement('div');
    palBack.id = 'lcPalBack';
    palBack.hidden = true;
    palBack.innerHTML = `
      <div id="lcPalBox" role="dialog" aria-label="Quick Jump Palette">
        <div id="lcPalHead">
          <span>⚡</span>
          <input id="lcPalIn" type="text" placeholder="Jump to any tool, formula, element, backup, or word…" autocomplete="off" spellcheck="false">
          <span id="lcPalKbd">Esc</span>
        </div>
        <div id="lcPalList" role="listbox"></div>
        <div id="lcPalFoot">
          <span>↑↓ Navigate</span><span>Enter Open</span><span>Ctrl+K Toggle</span>
        </div>
      </div>
    `;
    document.body.appendChild(palBack);
    palIn = palBack.querySelector('#lcPalIn');
    palList = palBack.querySelector('#lcPalList');

    palBack.addEventListener('mousedown', e => {
      if (e.target === palBack) closePalette();
    });

    palIn.addEventListener('input', () => { palIdx = 0; renderMatches(); });
    palIn.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx + 1) % palMatches.length; highlight(); } }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (palMatches.length) { palIdx = (palIdx - 1 + palMatches.length) % palMatches.length; highlight(); } }
      else if (e.key === 'Enter') { e.preventDefault(); runSelected(); }
      else if (e.key === 'Escape') { e.preventDefault(); closePalette(); }
    });
  }

  function renderMatches() {
    const q = (palIn.value || '').trim().toLowerCase();
    const all = buildCatalog();
    if (!q) {
      palMatches = all.slice(0, 14);
    } else {
      palMatches = all.filter(it =>
        it.label.toLowerCase().includes(q) ||
        (it.sub && it.sub.toLowerCase().includes(q)) ||
        it.badge.toLowerCase().includes(q)
      ).slice(0, 18);
      if (window.LCApp && typeof window.LCApp.lookup === 'function') {
        palMatches.push({
          label: `Look up "${palIn.value.trim()}" in Dictionary`,
          badge: 'Dictionary',
          run: () => window.LCApp.lookup(palIn.value.trim())
        });
      }
    }
    palList.replaceChildren();
    palMatches.forEach((it, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lc-pal-it' + (i === palIdx ? ' on' : '');
      const main = document.createElement('span');
      main.textContent = it.label;
      btn.appendChild(main);
      if (it.sub) {
        const sub = document.createElement('span');
        sub.className = 'lc-pal-sub';
        sub.textContent = it.sub;
        btn.appendChild(sub);
      }
      const b = document.createElement('span');
      b.className = 'lc-pal-b';
      b.textContent = it.badge;
      btn.appendChild(b);
      btn.onclick = () => { palIdx = i; runSelected(); };
      palList.appendChild(btn);
    });
  }

  function highlight() {
    Array.from(palList.children).forEach((el, i) => {
      el.classList.toggle('on', i === palIdx);
      if (i === palIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function runSelected() {
    const pick = palMatches[palIdx];
    closePalette();
    if (pick && pick.run) pick.run();
  }

  function openPalette() {
    ensurePalette();
    palBack.hidden = false;
    palIn.value = '';
    palIdx = 0;
    renderMatches();
    palIn.focus();
  }

  function closePalette() {
    if (palBack) palBack.hidden = true;
  }

  // Intercept Ctrl+K / Cmd+K globally in capture phase so it opens the Quick-Jump Palette
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (palBack && !palBack.hidden) closePalette();
      else openPalette();
    }
  }, true);

  // Add a sleek Ctrl+K button to the titlebar next to #themeBtn
  window.addEventListener('DOMContentLoaded', () => {
    injectStyles();
    const tb = document.getElementById('titlebar');
    const themeBtn = document.getElementById('themeBtn');
    if (tb && themeBtn && !document.getElementById('lcPalBtn')) {
      const btn = document.createElement('button');
      btn.id = 'lcPalBtn';
      btn.type = 'button';
      btn.title = 'Quick Jump Palette & Backup (Ctrl+K)';
      btn.textContent = '⚡ Ctrl+K';
      btn.onclick = openPalette;
      tb.insertBefore(btn, themeBtn);
    }
  });

  LC.power = { exportBackup, importBackup, openPalette, closePalette };
})();
