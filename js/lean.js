/* LibraryCraft Lean 4 Proof Workbench:
 * - Interactive Lean 4 editor with Unicode math symbol bar (→ ∀ ∃ ∧ ∨ ¬ ≤ ≥ ℕ ℤ ℚ ℝ)
 * - Starter proof templates + Formula Studio -> Lean 4 translator
 * - Runs against optional local server `api/lean.php` (real Lean 4 if installed),
 *   with automatic offline structure/tactic linter + `#eval` evaluator + one-click Lean 4 Web runner
 * - Searchable Lean 4 Tactic & Syntax Cheat Sheet (click to insert)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  const TEMPLATES = [
    {
      id: 'arith',
      name: 'Arithmetic & #eval',
      code: '-- Basic Lean 4 check and computation\n#eval 2 + 2\n#eval (3 + 5) * 4\n\ntheorem two_plus_two : 2 + 2 = 4 := by\n  rfl\n'
    },
    {
      id: 'comm',
      name: 'Algebra Identity (Nat)',
      code: '-- Commutativity and associativity on natural numbers\ntheorem add_swap (a b c : Nat) : a + b + c = c + b + a := by\n  omega\n'
    },
    {
      id: 'logic',
      name: 'Logic: Modus Ponens & And',
      code: '-- Propositional logic proof\ntheorem modus_ponens (P Q : Prop) (hp : P) (hpq : P → Q) : Q := by\n  exact hpq hp\n\ntheorem and_swap (P Q : Prop) (h : P ∧ Q) : Q ∧ P := by\n  exact ⟨h.2, h.1⟩\n'
    },
    {
      id: 'ind',
      name: 'Induction on Nat',
      code: '-- Proof by mathematical induction\ntheorem zero_add_eq (n : Nat) : 0 + n = n := by\n  induction n with\n  | zero => rfl\n  | succ k ih =>\n    simp [Nat.add_succ, ih]\n'
    },
    {
      id: 'prop',
      name: 'Cross-Multiply Proportion',
      code: '-- Turning a conceptual ratio (a / b = c / d) into a formal theorem\ntheorem cross_mul_check (a b c d : Nat) (h1 : a = 3) (h2 : b = 4) (h3 : c = 9) (h4 : d = 12) :\n    a * d = c * b := by\n  subst h1; subst h2; subst h3; subst h4\n  rfl\n'
    }
  ];

  const UNICODE_KEYS = [
    ['→', '\\to'], ['↔', '\\iff'], ['∀', '\\forall'], ['∃', '\\exists'],
    ['∧', '\\and'], ['∨', '\\or'], ['¬', '\\not'], ['≠', '\\ne'],
    ['≤', '\\le'], ['≥', '\\ge'], ['ℕ', '\\N'], ['ℤ', '\\Z'],
    ['ℚ', '\\Q'], ['ℝ', '\\R'], ['λ', '\\lambda'], ['⟨⟩', '\\<\\>']
  ];

  const TACTICS = [
    ['rfl', 'Closes a goal of the form `a = a` (true by definition/computation).', 'rfl'],
    ['simp', 'Simplifies the goal using built-in simplification lemmas (or `simp [h1, h2]`).', 'simp'],
    ['omega', 'Solves linear integer and natural-number arithmetic goals automatically.', 'omega'],
    ['ring', 'Proves polynomial / ring algebra identities (Mathlib).', 'ring'],
    ['linarith', 'Solves linear arithmetic inequalities over ℝ, ℚ, ℤ (Mathlib).', 'linarith'],
    ['intro h', 'Introduces a hypothesis or universally quantified variable (`∀ x`, `P → Q`).', 'intro h'],
    ['exact h', 'Closes the goal directly using term or hypothesis `h`.', 'exact '],
    ['apply h', 'Applies a theorem/implication backwards to transform the current goal.', 'apply '],
    ['rw [h]', 'Rewrites the goal using an equality `h : a = b` (`rw [← h]` reverses it).', 'rw []'],
    ['cases h', 'Splits a hypothesis `h` into its cases (e.g. `Or`, `And`, `Option`, `Nat`).', 'cases '],
    ['induction n with', 'Starts a proof by structural induction on `n`.', 'induction n with\n  | zero => \n  | succ k ih => '],
    ['constructor', 'Splits a conjunction (`P ∧ Q`) or `↔` goal into two subgoals.', 'constructor'],
    ['have h : T := by', 'Introduces an intermediate helper fact `h` of type `T`.', 'have h :  := by\n  '],
    ['calc', 'Writes a human-readable chain of equalities or inequalities step by step.', 'calc\n  _ = _ := by rfl'],
    ['#eval expr', 'Evaluates an expression and prints the result.', '#eval '],
    ['#check expr', 'Prints the type of an expression or theorem.', '#check ']
  ];

  const LS = {
    code: TEMPLATES[0].code,
    selTpl: TEMPLATES[0].id,
    out: null,
    tFilter: ''
  };

  // Offline Lean 4 structure & #eval analyzer (when server Lean binary is not installed)
  function checkOffline(code) {
    const lines = String(code || '').split(/\r?\n/);
    const notes = [];
    const evals = [];
    const decls = [];
    let parens = 0, brackets = 0, braces = 0, sorries = 0;

    lines.forEach((raw, idx) => {
      const noComment = raw.replace(/--.*$/, '');
      for (const ch of noComment) {
        if (ch === '(') parens++; else if (ch === ')') parens--;
        if (ch === '[') brackets++; else if (ch === ']') brackets--;
        if (ch === '{') braces++; else if (ch === '}') braces--;
      }
      const trimmed = noComment.trim();
      if (!trimmed) return;
      if (/\bsorry\b/.test(trimmed)) {
        sorries++;
        notes.push(`Line ${idx + 1}: contains "sorry" (placeholder — proof not yet complete).`);
      }
      const dm = trimmed.match(/^(theorem|lemma|def|example|structure|inductive)\s+([A-Za-z0-9_']*)/);
      if (dm) decls.push(`${dm[1]} ${dm[2] || '(anonymous)'} (line ${idx + 1})`);

      const em = trimmed.match(/^#eval\s+(.+)$/);
      if (em && LC.math && LC.math.evaluate) {
        try {
          const val = LC.math.evaluate(em[1], {}, true);
          evals.push(`Line ${idx + 1}: #eval ${em[1]}  ⇒  ${val}`);
        } catch (e) {
          evals.push(`Line ${idx + 1}: #eval ${em[1]}  (needs full Lean 4 runtime to evaluate)`);
        }
      }
    });

    if (parens !== 0) notes.push(`Unbalanced parentheses (net ${parens > 0 ? '+' : ''}${parens}).`);
    if (brackets !== 0) notes.push(`Unbalanced square brackets [ ] (net ${brackets > 0 ? '+' : ''}${brackets}).`);
    if (braces !== 0) notes.push(`Unbalanced curly braces { } (net ${braces > 0 ? '+' : ''}${braces}).`);
    return { decls, evals, notes, sorries };
  }

  // Convert current Formula Studio script into a Lean 4 starter file
  function fromFormulaStudio() {
    const st = LC.studio && LC.studio.state;
    if (!st || !st.code) return TEMPLATES[4].code;
    const info = LC.studio.analyzeScript(st.code, st.vals);
    const out = [`-- Imported from Formula Studio: ${st.name || 'My Formula'}`];
    if (info.inputVars.length) {
      out.push(`-- Variables: ${info.inputVars.map(v => `${v} = ${st.vals[v]}`).join(', ')}`);
    }
    out.push('');
    info.lines.forEach((l, i) => {
      if (l.kind === 'assign') {
        const params = info.inputVars.map(v => `(${v} : Float)`).join(' ');
        out.push(`def ${l.name} ${params} : Float :=`);
        out.push(`  ${l.rhs}`);
        out.push('');
      } else if (l.kind === 'eq') {
        const params = info.inputVars.map(v => `(${v} : Float)`).join(' ');
        out.push(`-- Conceptual equation (line ${i + 1}): ${l.lhs} = ${l.rhs}`);
        out.push(`theorem formula_check_${i + 1} ${params} :`);
        out.push(`    (${l.lhs}) = (${l.rhs}) := by`);
        out.push('  sorry -- replace with proof tactics (e.g. ring, linarith, field_simp)');
        out.push('');
      }
    });
    return out.join('\n');
  }

  function renderLean(host, ctx) {
    const { h, toast, copyText, download } = ctx;
    host.replaceChildren();

    const wrap = h('div', { class: 'studio-wrap' });
    wrap.append(
      h('p', { class: 'dim', style: 'margin:0', text: 'Write and check Lean 4 proofs & definitions. Runs on your server’s Lean 4 compiler if installed, or uses the built-in offline checker + one-click Lean 4 Web.' })
    );

    // Top bar
    const tplSel = h('select', {
      'aria-label': 'Lean 4 starter templates',
      onchange: () => {
        const t = TEMPLATES.find(x => x.id === tplSel.value);
        if (t) { LS.selTpl = t.id; LS.code = t.code; LS.out = null; renderLean(host, ctx); }
      }
    }, TEMPLATES.map(t => h('option', { value: t.id, selected: LS.selTpl === t.id, text: t.name })));

    const importBtn = h('button', {
      type: 'button', class: 'btn', text: '🧪 Import from Formula Studio',
      onclick: () => { LS.code = fromFormulaStudio(); LS.out = null; toast('Imported Formula Studio code as Lean 4'); renderLean(host, ctx); }
    });
    const dlBtn = h('button', {
      type: 'button', class: 'btn sm', text: '⬇ .lean',
      onclick: () => download('librarycraft-proof.lean', LS.code, 'text/plain')
    });
    const copyBtn = h('button', {
      type: 'button', class: 'btn sm', text: '📋 Copy',
      onclick: () => copyText(LS.code, 'Lean code copied')
    });
    wrap.append(h('div', { class: 'math-row' }, tplSel, importBtn, copyBtn, dlBtn));

    // Editor
    const ta = h('textarea', {
      class: 'math-ta sharp-code', rows: 10, spellcheck: 'false',
      placeholder: 'theorem example_proof : 2 + 2 = 4 := by\n  rfl'
    });
    ta.value = LS.code;
    ta.addEventListener('input', () => { LS.code = ta.value; });

    // Unicode math symbol bar
    const uniBar = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Symbols: ' }));
    UNICODE_KEYS.forEach(([sym, tip]) => {
      uniBar.append(h('button', {
        type: 'button', class: 'chip', text: sym, title: 'Shortcut: ' + tip,
        onclick: () => {
          const s = ta.selectionStart, e = ta.selectionEnd;
          ta.value = ta.value.slice(0, s) + sym + ta.value.slice(e);
          LS.code = ta.value;
          ta.focus();
          ta.setSelectionRange(s + sym.length, s + sym.length);
        }
      }));
    });

    const outBox = h('div', { class: 'lean-out' });

    async function runCheck() {
      LS.code = ta.value;
      outBox.replaceChildren(h('p', { class: 'dim', text: 'Checking Lean 4…' }));
      // 1. Try server Lean 4 runner (api/lean.php)
      try {
        const resp = await fetch('api/lean.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: LS.code })
        });
        if (resp.ok) {
          const data = await resp.json();
          if (data && data.available) {
            outBox.replaceChildren();
            const ok = data.exitCode === 0;
            outBox.append(
              h('div', { class: 'mf-balance ' + (ok ? 'ok' : 'off') },
                h('strong', { text: ok ? '✔ Lean 4 verified cleanly (exit 0)' : `✘ Lean 4 reported issues (exit ${data.exitCode})` })
              )
            );
            if (data.stdout) outBox.append(h('pre', { class: 'st-m', text: data.stdout }));
            if (data.stderr) outBox.append(h('pre', { class: 'st-m', text: data.stderr }));
            return;
          }
        }
      } catch (e) { /* fall through to offline check */ }

      // 2. Offline Lean 4 check + #eval + Lean 4 Web link
      const res = checkOffline(LS.code);
      outBox.replaceChildren();
      const hasErr = res.notes.length > 0;
      outBox.append(
        h('div', { class: 'mf-balance ' + (hasErr ? 'off' : 'ok') },
          h('strong', { text: hasErr ? '⚠ Offline Lean 4 Check — notes found' : '✔ Offline syntax & structure look good' }),
          h('span', { class: 'dim', text: 'Local Lean 4 binary is not installed on this server yet. Install elan/lean on the server for full kernel verification, or click "Open in Lean 4 Web" below.' })
        )
      );
      if (res.decls.length) {
        outBox.append(h('div', { style: 'margin-top:6px' }, h('strong', { text: 'Declarations: ' }), h('span', { text: res.decls.join(' · ') })));
      }
      if (res.evals.length) {
        outBox.append(h('pre', { class: 'st-m', style: 'margin-top:6px', text: res.evals.join('\n') }));
      }
      res.notes.forEach(n => outBox.append(h('div', { class: 'studio-warn', text: '⚠ ' + n })));
    }

    const actions = h('div', { class: 'math-row' },
      h('button', { type: 'button', class: 'btn pri', text: '▶ Check / Run Lean 4', onclick: runCheck }),
      h('button', {
        type: 'button', class: 'btn', text: '🌐 Open in Lean 4 Web ↗',
        onclick: () => window.open('https://live.lean-lang.org/#code=' + encodeURIComponent(ta.value), '_blank', 'noopener')
      })
    );

    // Searchable Tactic & Syntax Cheat Sheet
    const cheat = h('div', { class: 'card' }, h('h3', { text: 'Lean 4 Tactic & Keyword Cheat Sheet (click to insert)' }));
    const tIn = h('input', { type: 'text', class: 'math-in', value: LS.tFilter, placeholder: 'Filter tactics (e.g. simp, omega, ring, induction, rw)…' });
    const tList = h('div', { class: 'ref-list' });
    function drawTactics() {
      tList.replaceChildren();
      const q = tIn.value.trim().toLowerCase();
      TACTICS.filter(([k, d]) => !q || (k + ' ' + d).toLowerCase().includes(q)).forEach(([k, d, ins]) => {
        tList.append(
          h('div', { class: 'cf-card', style: 'padding:6px 0;border-bottom:1px solid var(--line)' },
            h('div', { class: 'f-head' },
              h('code', { style: 'font-weight:700', text: k }),
              h('button', {
                type: 'button', class: 'btn sm', text: '+ Insert',
                onclick: () => {
                  const s = ta.selectionStart, e = ta.selectionEnd;
                  ta.value = ta.value.slice(0, s) + ins + ta.value.slice(e);
                  LS.code = ta.value;
                  ta.focus();
                }
              })
            ),
            h('p', { class: 'dim', style: 'margin:2px 0 0;font-size:.88rem', text: d })
          )
        );
      });
    }
    tIn.addEventListener('input', () => { LS.tFilter = tIn.value; drawTactics(); });
    cheat.append(tIn, tList);
    drawTactics();

    wrap.append(ta, uniBar, actions, outBox, cheat);
    host.append(wrap);
  }

  LC.lean = { state: LS, render: renderLean, checkOffline, fromFormulaStudio };
})();
