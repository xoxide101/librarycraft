/* LibraryCraft Reference Desk & Personal Notes Shelf:
 * - Confusable Words & Grammar/Style Guide
 * - Idioms, Proverbs & Quotations
 * - Quick Reference Desk (Unit Converter, Roman Numerals, Symbols, Greek, NATO, SI, Periodic Table)
 * - Personal Library / Notes Shelf (searchable, tagged, [[word]] links, export/import)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- Confusables & Grammar
  const CONFUSABLES = [
    [['accept', 'except'], 'Accept = receive or agree ("accept a gift"). Except = excluding ("everyone except Sam").'],
    [['affect', 'effect'], 'Affect (usually verb) = influence ("rain affects traffic"). Effect (usually noun) = result ("the effect of rain").'],
    [['allusion', 'illusion'], 'Allusion = indirect reference. Illusion = deceptive appearance or false impression.'],
    [['aloud', 'allowed'], 'Aloud = audibly. Allowed = permitted.'],
    [['altar', 'alter'], 'Altar = sacred table. Alter = to change.'],
    [['assure', 'ensure', 'insure'], 'Assure = remove doubt for a person. Ensure = make certain. Insure = protect financially with insurance.'],
    [['breath', 'breathe'], 'Breath (noun) = air taken in. Breathe (verb) = to inhale and exhale.'],
    [['capital', 'capitol'], 'Capital = city, wealth, or uppercase letter. Capitol = the legislative building.'],
    [['cite', 'sight', 'site'], 'Cite = quote as evidence. Sight = vision or view. Site = location or website.'],
    [['complement', 'compliment'], 'Complement = completes or goes well with. Compliment = praise or polite remark.'],
    [['council', 'counsel'], 'Council = advisory group. Counsel = advice, or a lawyer.'],
    [['desert', 'dessert'], 'Desert = dry region (or abandon). Dessert = sweet course after a meal (two s’s for sweet stuff).'],
    [['discreet', 'discrete'], 'Discreet = tactful, careful not to attract attention. Discrete = separate, distinct.'],
    [['elicit', 'illicit'], 'Elicit = draw out a response. Illicit = illegal or forbidden.'],
    [['emigrate', 'immigrate'], 'Emigrate = leave a country (Exit). Immigrate = move into a country (In).'],
    [['eminent', 'imminent'], 'Eminent = famous and respected. Imminent = about to happen very soon.'],
    [['farther', 'further'], 'Farther = physical distance. Further = figurative degree, or "in addition".'],
    [['fewer', 'less'], 'Fewer = countable items ("fewer apples"). Less = uncountable amounts ("less water").'],
    [['flout', 'flaunt'], 'Flout = openly disregard a rule. Flaunt = show off ostentatiously.'],
    [['historic', 'historical'], 'Historic = famous or momentous in history. Historical = relating to history or the past.'],
    [['imply', 'infer'], 'Imply = suggest indirectly (speaker). Infer = deduce from evidence (listener).'],
    [['its', "it's"], 'Its = possessive ("the dog wagged its tail"). It’s = contraction of "it is" or "it has".'],
    [['lay', 'lie'], 'Lay = place something down (needs an object: "lay the book"). Lie = recline ("lie down"). Past tense of lie is lay!'],
    [['lead', 'led'], 'Lead = present tense verb or the metal. Led = past tense of the verb lead.'],
    [['loose', 'lose'], 'Loose = not tight. Lose = misplace or fail to win.'],
    [['peak', 'peek', 'pique'], 'Peak = summit. Peek = quick look. Pique = provoke curiosity or irritation.'],
    [['personal', 'personnel'], 'Personal = private, individual. Personnel = employees or staff.'],
    [['principal', 'principle'], 'Principal = main, or head of a school, or loan sum. Principle = fundamental rule or belief.'],
    [['stationary', 'stationery'], 'Stationary = not moving. Stationery = paper, envelopes, and writing supplies (e for envelope).'],
    [['than', 'then'], 'Than = comparison ("taller than"). Then = time or sequence ("and then we left").'],
    [['their', 'there', 'they’re'], 'Their = belonging to them. There = in that place. They’re = they are.'],
    [['to', 'too', 'two'], 'To = preposition/infinitive. Too = also or excessively. Two = the number 2.'],
    [['weather', 'whether'], 'Weather = atmospheric conditions. Whether = expresses a choice or doubt.'],
    [['who', 'whom'], 'Who = subject (he/she). Whom = object (him/her). Tip: if "him" fits, use "whom".'],
    [['whose', "who's"], 'Whose = possessive. Who’s = who is / who has.'],
    [['your', "you're"], 'Your = belonging to you. You’re = you are.']
  ];

  const GRAMMAR_RULES = [
    ['Semicolon (;)', 'Joins two closely related independent clauses without a conjunction ("She finished early; he stayed late"), or separates complex list items that already contain commas.'],
    ['Colon (:)', 'Introduces a list, explanation, or quotation after a complete clause ("There is one rule: be kind").'],
    ['Hyphen (-), En dash (–), Em dash (—)', 'Hyphen joins compound words (well-known). En dash shows ranges (1990–2026, pages 10–15). Em dash sets off a break or aside—like this.'],
    ['Oxford (serial) comma', 'The final comma before "and" in a list ("red, white, and blue"). Prevents ambiguity in complex lists.'],
    ['Apostrophes', 'Used for contractions (don’t) and possession (the cat’s bowl; the cats’ bowls). Never used to make ordinary nouns plural.'],
    ['Active vs. Passive voice', 'Active: "The chef cooked the meal" (clearer, direct). Passive: "The meal was cooked by the chef" (useful when the actor is unknown or unimportant).']
  ];

  // ---------------------------------------------------------------- Idioms, Proverbs & Quotations
  const IDIOMS_QUOTES = [
    { kind: 'Idiom', text: 'Break the ice', meaning: 'Relieve initial awkwardness or start a conversation in a social setting.' },
    { kind: 'Idiom', text: 'Bite the bullet', meaning: 'Face a difficult or unpleasant situation with courage.' },
    { kind: 'Idiom', text: 'Burn the midnight oil', meaning: 'Work or study late into the night.' },
    { kind: 'Idiom', text: 'Cut corners', meaning: 'Do something cheaply or hastily by skipping important steps.' },
    { kind: 'Idiom', text: 'Devil’s advocate', meaning: 'Someone who argues the opposing side to test the strength of an idea.' },
    { kind: 'Idiom', text: 'Elephant in the room', meaning: 'An obvious problem or awkward truth that everyone avoids mentioning.' },
    { kind: 'Idiom', text: 'Hit the nail on the head', meaning: 'Describe or identify something with complete accuracy.' },
    { kind: 'Idiom', text: 'In the same boat', meaning: 'Facing the same difficult circumstances as others.' },
    { kind: 'Idiom', text: 'Once in a blue moon', meaning: 'Very rarely.' },
    { kind: 'Idiom', text: 'Read between the lines', meaning: 'Understand an implied meaning that is not stated directly.' },
    { kind: 'Idiom', text: 'Silver lining', meaning: 'A hopeful or positive aspect inside a bad situation.' },
    { kind: 'Idiom', text: 'Spill the beans', meaning: 'Reveal a secret, often accidentally.' },
    { kind: 'Idiom', text: 'Take with a grain of salt', meaning: 'View a claim with healthy skepticism.' },
    { kind: 'Idiom', text: 'Under the weather', meaning: 'Feeling slightly ill or unwell.' },
    { kind: 'Proverb', text: 'A stitch in time saves nine.', meaning: 'Fixing a small problem early prevents it from becoming a much bigger one.' },
    { kind: 'Proverb', text: 'Actions speak louder than words.', meaning: 'What people do reveals more than what they say.' },
    { kind: 'Proverb', text: 'Don’t count your chickens before they hatch.', meaning: 'Do not rely on an outcome before it actually happens.' },
    { kind: 'Proverb', text: 'Measure twice, cut once.', meaning: 'Plan and double-check carefully before taking an irreversible action.' },
    { kind: 'Proverb', text: 'Necessity is the mother of invention.', meaning: 'Difficult needs drive people to create clever solutions.' },
    { kind: 'Proverb', text: 'Still waters run deep.', meaning: 'A quiet exterior can hide deep knowledge, thought, or emotion.' },
    { kind: 'Proverb', text: 'The pen is mightier than the sword.', meaning: 'Writing and ideas have more lasting power than violence.' },
    { kind: 'Quotation', text: '“I have always imagined that Paradise will be a kind of library.”', meaning: '— Jorge Luis Borges (Books & Libraries)' },
    { kind: 'Quotation', text: '“The only thing that you absolutely have to know, is the location of the library.”', meaning: '— Albert Einstein (Learning & Research)' },
    { kind: 'Quotation', text: '“Simplicity is the ultimate sophistication.”', meaning: '— Commonly attributed to Leonardo da Vinci (Design & Clarity)' },
    { kind: 'Quotation', text: '“Knowledge speaks, but wisdom listens.”', meaning: '— Jimi Hendrix (Wisdom)' },
    { kind: 'Quotation', text: '“The difference between the almost right word and the right word is really a large matter—’tis the difference between the lightning-bug and the lightning.”', meaning: '— Mark Twain (Writing & Vocabulary)' },
    { kind: 'Quotation', text: '“In the middle of difficulty lies opportunity.”', meaning: '— Albert Einstein (Perseverance)' },
    { kind: 'Quotation', text: '“Not everything that can be counted counts, and not everything that counts can be counted.”', meaning: '— William Bruce Cameron (Statistics & Measurement)' },
    { kind: 'Quotation', text: '“Tell me and I forget. Teach me and I remember. Involve me and I learn.”', meaning: '— Benjamin Franklin (Education)' },
    { kind: 'Quotation', text: '“Mathematics is the language with which God has written the universe.”', meaning: '— Galileo Galilei (Mathematics & Science)' },
    { kind: 'Quotation', text: '“Well done is better than well said.”', meaning: '— Benjamin Franklin (Action)' },
    { kind: 'Quotation', text: '“If I have seen further it is by standing on the shoulders of Giants.”', meaning: '— Isaac Newton (Science & Scholarship)' }
  ];

  // ---------------------------------------------------------------- Quick Reference Data
  const UNITS = {
    Length: { base: 'm', u: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344, nmi: 1852 } },
    'Weight / Mass': { base: 'kg', u: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237, st: 6.35029318 } },
    Volume: { base: 'L', u: { mL: 0.001, L: 1, 'm³': 1000, tsp: 0.00492892, tbsp: 0.0147868, 'fl oz (US)': 0.0295735, 'cup (US)': 0.236588, 'pt (US)': 0.473176, 'qt (US)': 0.946353, 'gal (US)': 3.78541 } },
    Area: { base: 'm²', u: { 'cm²': 1e-4, 'm²': 1, 'km²': 1e6, ha: 1e4, 'in²': 0.00064516, 'ft²': 0.092903, acre: 4046.8564, 'mi²': 2589988.11 } },
    Speed: { base: 'm/s', u: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444, 'ft/s': 0.3048 } },
    Time: { base: 's', u: { ms: 0.001, s: 1, min: 60, hr: 3600, day: 86400, week: 604800, year: 31557600 } },
    Data: { base: 'B', u: { bit: 0.125, B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 } },
    Temperature: { temp: true, u: { '°C': 1, '°F': 1, K: 1 } }
  };

  function convertUnit(cat, val, from, to) {
    if (!Number.isFinite(val)) return NaN;
    if (cat === 'Temperature') {
      let c = from === '°C' ? val : from === '°F' ? (val - 32) * 5 / 9 : val - 273.15;
      return to === '°C' ? c : to === '°F' ? c * 9 / 5 + 32 : c + 273.15;
    }
    const u = UNITS[cat].u;
    return val * u[from] / u[to];
  }

  function toRoman(n) {
    n = Math.floor(n);
    if (n < 1 || n > 3999) return 'Enter 1–3999';
    const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let r = '';
    for (const [v, s] of map) while (n >= v) { r += s; n -= v; }
    return r;
  }
  function fromRoman(str) {
    const s = String(str || '').toUpperCase().trim();
    if (!/^[IVXLCDM]+$/.test(s)) return null;
    const val = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
    let total = 0;
    for (let i = 0; i < s.length; i++) {
      const cur = val[s[i]], nxt = val[s[i + 1]] || 0;
      total += cur < nxt ? -cur : cur;
    }
    return total;
  }

  const SYMBOLS = [
    ['±', 'Plus-minus'], ['×', 'Multiplication'], ['÷', 'Division'], ['≠', 'Not equal'], ['≈', 'Approximately'],
    ['≤', 'Less than or equal'], ['≥', 'Greater than or equal'], ['√', 'Square root'], ['∞', 'Infinity'], ['π', 'Pi'],
    ['∑', 'Summation'], ['∏', 'Product'], ['∫', 'Integral'], ['∂', 'Partial derivative'], ['Δ', 'Delta / change'],
    ['°', 'Degree'], ['′', 'Prime / minutes'], ['″', 'Double prime / seconds'], ['‰', 'Per mille'], ['∠', 'Angle'],
    ['⊥', 'Perpendicular'], ['∥', 'Parallel'], ['∈', 'Element of'], ['∉', 'Not element of'], ['⊂', 'Subset of'],
    ['∪', 'Union'], ['∩', 'Intersection'], ['∅', 'Empty set'], ['→', 'Implies / maps to'], ['⇒', 'Logical implies'],
    ['⇔', 'If and only if'], ['∀', 'For all'], ['∃', 'There exists'], ['¬', 'Logical NOT'], ['∧', 'Logical AND'],
    ['∨', 'Logical OR'], ['—', 'Em dash'], ['–', 'En dash'], ['§', 'Section'], ['¶', 'Pilcrow / paragraph'],
    ['©', 'Copyright'], ['®', 'Registered'], ['™', 'Trademark'], ['€', 'Euro'], ['£', 'Pound'], ['¥', 'Yen']
  ];
  const GREEK = [
    ['Α α', 'Alpha'], ['Β β', 'Beta'], ['Γ γ', 'Gamma'], ['Δ δ', 'Delta'], ['Ε ε', 'Epsilon'], ['Ζ ζ', 'Zeta'],
    ['Η η', 'Eta'], ['Θ θ', 'Theta'], ['Ι ι', 'Iota'], ['Κ κ', 'Kappa'], ['Λ λ', 'Lambda'], ['Μ μ', 'Mu'],
    ['Ν ν', 'Nu'], ['Ξ ξ', 'Xi'], ['Ο ο', 'Omicron'], ['Π π', 'Pi'], ['Ρ ρ', 'Rho'], ['Σ σ', 'Sigma'],
    ['Τ τ', 'Tau'], ['Υ υ', 'Upsilon'], ['Φ φ', 'Phi'], ['Χ χ', 'Chi'], ['Ψ ψ', 'Psi'], ['Ω ω', 'Omega']
  ];
  const NATO = [
    ['A','Alfa'],['B','Bravo'],['C','Charlie'],['D','Delta'],['E','Echo'],['F','Foxtrot'],['G','Golf'],['H','Hotel'],
    ['I','India'],['J','Juliett'],['K','Kilo'],['L','Lima'],['M','Mike'],['N','November'],['O','Oscar'],['P','Papa'],
    ['Q','Quebec'],['R','Romeo'],['S','Sierra'],['T','Tango'],['U','Uniform'],['V','Victor'],['W','Whiskey'],['X','X-ray'],['Y','Yankee'],['Z','Zulu']
  ];
  const SI_PREFIXES = [
    ['Q','quetta','10³⁰'],['R','ronna','10²⁷'],['Y','yotta','10²⁴'],['Z','zetta','10²¹'],['E','exa','10¹⁸'],['P','peta','10¹⁵'],
    ['T','tera','10¹²'],['G','giga','10⁹'],['M','mega','10⁶'],['k','kilo','10³'],['h','hecto','10²'],['da','deca','10¹'],
    ['d','deci','10⁻¹'],['c','centi','10⁻²'],['m','milli','10⁻³'],['μ','micro','10⁻⁶'],['n','nano','10⁻⁹'],['p','pico','10⁻¹²'],
    ['f','femto','10⁻¹⁵'],['a','atto','10⁻¹⁸']
  ];
  const ELEMENTS = 'H:Hydrogen,He:Helium,Li:Lithium,Be:Beryllium,B:Boron,C:Carbon,N:Nitrogen,O:Oxygen,F:Fluorine,Ne:Neon,Na:Sodium,Mg:Magnesium,Al:Aluminium,Si:Silicon,P:Phosphorus,S:Sulfur,Cl:Chlorine,Ar:Argon,K:Potassium,Ca:Calcium,Sc:Scandium,Ti:Titanium,V:Vanadium,Cr:Chromium,Mn:Manganese,Fe:Iron,Co:Cobalt,Ni:Nickel,Cu:Copper,Zn:Zinc,Ga:Gallium,Ge:Germanium,As:Arsenic,Se:Selenium,Br:Bromine,Kr:Krypton,Rb:Rubidium,Sr:Strontium,Y:Yttrium,Zr:Zirconium,Nb:Niobium,Mo:Molybdenum,Tc:Technetium,Ru:Ruthenium,Rh:Rhodium,Pd:Palladium,Ag:Silver,Cd:Cadmium,In:Indium,Sn:Tin,Sb:Antimony,Te:Tellurium,I:Iodine,Xe:Xenon,Cs:Cesium,Ba:Barium,La:Lanthanum,Ce:Cerium,Pr:Praseodymium,Nd:Neodymium,Pm:Promethium,Sm:Samarium,Eu:Europium,Gd:Gadolinium,Tb:Terbium,Dy:Dysprosium,Ho:Holmium,Er:Erbium,Tm:Thulium,Yb:Ytterbium,Lu:Lutetium,Hf:Hafnium,Ta:Tantalum,W:Tungsten,Re:Rhenium,Os:Osmium,Ir:Iridium,Pt:Platinum,Au:Gold,Hg:Mercury,Tl:Thallium,Pb:Lead,Bi:Bismuth,Po:Polonium,At:Astatine,Rn:Radon,Fr:Francium,Ra:Radium,Ac:Actinium,Th:Thorium,Pa:Protactinium,U:Uranium,Np:Neptunium,Pu:Plutonium,Am:Americium,Cm:Curium,Bk:Berkelium,Cf:Californium,Es:Einsteinium,Fm:Fermium,Md:Mendelevium,No:Nobelium,Lr:Lawrencium,Rf:Rutherfordium,Db:Dubnium,Sg:Seaborgium,Bh:Bohrium,Hs:Hassium,Mt:Meitnerium,Ds:Darmstadtium,Rg:Roentgenium,Cn:Copernicium,Nh:Nihonium,Fl:Flerovium,Mc:Moscovium,Lv:Livermorium,Ts:Tennessine,Og:Oganesson'
    .split(',').map((s, i) => { const [sym, name] = s.split(':'); return { n: i + 1, sym, name }; });

  // ---------------------------------------------------------------- UI Renderers
  function renderGrammar(host, ctx) {
    const { h, lookup } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Confusable Words & Grammar Guide' }),
        h('p', { class: 'sub', text: 'Commonly confused word pairs and essential punctuation rules. Click any word to open its full dictionary entry.' })
      )
    );
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Filter confusable words (e.g. affect, lay, fewer, who)…' });
    const listBox = h('div', { class: 'ref-list' });

    function draw() {
      listBox.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      const items = CONFUSABLES.filter(([ws, desc]) => !q || ws.join(' ').toLowerCase().includes(q) || desc.toLowerCase().includes(q));
      if (!items.length) { listBox.append(h('p', { class: 'empty', text: 'No matching pairs.' })); return; }
      items.forEach(([ws, desc]) => {
        const title = h('div', { class: 'cf-words' });
        ws.forEach((w, i) => {
          if (i) title.append(' / ');
          title.append(h('a', { class: 'w', href: '#/w/' + encodeURIComponent(w), text: w, onclick: e => { e.preventDefault(); lookup(w); } }));
        });
        listBox.append(h('div', { class: 'card cf-card' }, title, h('p', { text: desc })));
      });
    }
    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn), listBox);

    page.append(h('h2', { text: 'Quick Grammar & Punctuation Rules', style: 'margin-top:24px' }));
    const rules = h('div', { class: 'ref-list' });
    GRAMMAR_RULES.forEach(([t, d]) => rules.append(h('div', { class: 'card cf-card' }, h('strong', { text: t }), h('p', { text: d }))));
    page.append(rules);
    host.append(page);
    draw();
  }

  function renderIdioms(host, ctx) {
    const { h, copyText } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Idioms, Proverbs & Quotations' }),
        h('p', { class: 'sub', text: 'Search expressions, proverbs, and famous quotes by keyword, theme, or author.' })
      )
    );
    let kind = 'All';
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Search idioms, proverbs, or quotations…' });
    const kSel = h('select', { onchange: () => { kind = kSel.value; draw(); } }, ['All', 'Idiom', 'Proverb', 'Quotation'].map(k => h('option', { value: k, text: k })));
    const listBox = h('div', { class: 'ref-list' });

    function draw() {
      listBox.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      const items = IDIOMS_QUOTES.filter(it => (kind === 'All' || it.kind === kind) && (!q || (it.text + ' ' + it.meaning).toLowerCase().includes(q)));
      if (!items.length) { listBox.append(h('p', { class: 'empty', text: 'No matching entries.' })); return; }
      items.forEach(it => {
        listBox.append(
          h('div', { class: 'card cf-card' },
            h('div', { class: 'f-head' },
              h('strong', { text: it.text }),
              h('span', { class: 'pill', text: it.kind }),
              h('button', { type: 'button', class: 'btn sm', text: 'Copy', onclick: () => copyText(it.text + ' ' + it.meaning, 'Copied') })
            ),
            h('p', { text: it.meaning })
          )
        );
      });
    }
    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn, kSel), listBox);
    host.append(page);
    draw();
  }

  function renderQuickRef(host, ctx) {
    const { h, copyText } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Quick Reference Desk' }),
        h('p', { class: 'sub', text: 'Unit converter, Roman numerals, click-to-copy symbols, Greek alphabet, NATO phonetic, SI prefixes, and periodic table.' })
      )
    );

    // 1. Unit Converter
    let cat = 'Length';
    const uCard = h('div', { class: 'card' }, h('h2', { text: 'Unit Converter' }));
    const catSel = h('select', null, Object.keys(UNITS).map(c => h('option', { value: c, text: c })));
    const valIn = h('input', { type: 'number', step: 'any', value: '1', style: 'width:110px' });
    const fromSel = h('select');
    const toSel = h('select');
    const uOut = h('strong', { class: 'u-out' });

    function populateUnits() {
      const keys = Object.keys(UNITS[cat].u);
      fromSel.replaceChildren(...keys.map(k => h('option', { value: k, text: k })));
      toSel.replaceChildren(...keys.map(k => h('option', { value: k, text: k })));
      if (keys.length > 1) toSel.selectedIndex = 1;
      calcUnit();
    }
    function calcUnit() {
      const v = Number(valIn.value);
      const r = convertUnit(cat, v, fromSel.value, toSel.value);
      uOut.textContent = Number.isFinite(r) ? `${valIn.value} ${fromSel.value} = ${Number(r.toPrecision(7))} ${toSel.value}` : '—';
    }
    catSel.addEventListener('change', () => { cat = catSel.value; populateUnits(); });
    valIn.addEventListener('input', calcUnit);
    fromSel.addEventListener('change', calcUnit);
    toSel.addEventListener('change', calcUnit);
    uCard.append(h('div', { class: 'math-row' }, catSel, valIn, fromSel, h('span', { text: '→' }), toSel), uOut);
    populateUnits();
    page.append(uCard);

    // 2. Roman Numerals
    const rCard = h('div', { class: 'card' }, h('h2', { text: 'Roman Numerals' }));
    const rNum = h('input', { type: 'number', min: 1, max: 3999, value: '2026', placeholder: 'Number (1–3999)', style: 'width:140px' });
    const rRom = h('input', { type: 'text', value: 'MMXXVI', placeholder: 'Roman (e.g. MMXXVI)', style: 'width:160px' });
    rNum.addEventListener('input', () => { rRom.value = toRoman(Number(rNum.value)); });
    rRom.addEventListener('input', () => { const v = fromRoman(rRom.value); rNum.value = v || ''; });
    rCard.append(h('div', { class: 'math-row' }, h('label', null, 'Arabic: ', rNum), h('label', null, 'Roman: ', rRom)));
    page.append(rCard);

    // 3. Click-to-copy Symbols
    const sCard = h('div', { class: 'card' }, h('h2', { text: 'Math & Typographic Symbols (click to copy)' }));
    const sGrid = h('div', { class: 'sym-grid' });
    SYMBOLS.forEach(([sym, name]) => {
      sGrid.append(h('button', { type: 'button', class: 'sym-btn', title: name, onclick: () => copyText(sym, `Copied ${sym} (${name})`) }, h('b', { text: sym }), h('span', { text: name })));
    });
    sCard.append(sGrid);
    page.append(sCard);

    // 4. Greek, NATO, SI Prefixes
    const tCard = h('div', { class: 'card' }, h('h2', { text: 'Greek Alphabet' }));
    const gGrid = h('div', { class: 'sym-grid' });
    GREEK.forEach(([sym, name]) => {
      gGrid.append(h('button', { type: 'button', class: 'sym-btn', onclick: () => copyText(sym.split(' ')[1], `Copied ${name}`) }, h('b', { text: sym }), h('span', { text: name })));
    });
    tCard.append(gGrid);
    page.append(tCard);

    const nCard = h('div', { class: 'card' }, h('h2', { text: 'NATO Phonetic Alphabet & SI Prefixes' }));
    const nRow = h('div', { class: 'chip-wrap' });
    NATO.forEach(([l, w]) => nRow.append(h('span', { class: 'pill', text: `${l} — ${w}` })));
    const siRow = h('div', { class: 'chip-wrap', style: 'margin-top:10px' });
    SI_PREFIXES.forEach(([s, n, p]) => siRow.append(h('span', { class: 'pill', text: `${s} (${n}) ${p}` })));
    nCard.append(nRow, siRow);
    page.append(nCard);

    // 5. Periodic Table Quick Search
    const pCard = h('div', { class: 'card' }, h('h2', { text: 'Periodic Table Lookup (118 Elements)' }));
    const pIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Search by name, symbol, or atomic number (e.g. Au, gold, 79)…' });
    const pGrid = h('div', { class: 'chip-wrap', style: 'margin-top:8px' });
    function drawEl() {
      pGrid.replaceChildren();
      const q = pIn.value.trim().toLowerCase();
      const list = ELEMENTS.filter(e => !q || e.name.toLowerCase().includes(q) || e.sym.toLowerCase() === q || String(e.n) === q).slice(0, 40);
      list.forEach(e => pGrid.append(h('button', { type: 'button', class: 'chip', onclick: () => copyText(`${e.n} ${e.sym} ${e.name}`, 'Copied element') }, `${e.n} ${e.sym} — ${e.name}`)));
    }
    pIn.addEventListener('input', drawEl);
    pCard.append(pIn, pGrid);
    drawEl();
    page.append(pCard);

    host.append(page);
  }

  // ---------------------------------------------------------------- Personal Library / Notes Shelf
  function loadNotes() {
    try { return JSON.parse(localStorage.getItem('lc.notes') || '[]'); } catch (e) { return []; }
  }
  function saveNotes(notes, ctx) {
    try { localStorage.setItem('lc.notes', JSON.stringify(notes)); } catch (e) {}
    if (ctx && ctx.onStore) ctx.onStore('notes');
  }

  function renderNotes(host, ctx) {
    const { h, lookup, toast, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    let notes = loadNotes();
    let selId = notes[0] ? notes[0].id : null;
    let q = '';

    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Personal Library & Notes Shelf' }),
        h('p', { class: 'sub', text: 'Save your own reference articles, study notes, and clippings. Wrap any word in [[double brackets]] to link straight to its dictionary entry.' })
      )
    );

    const toolbar = h('div', { class: 'math-row' });
    const searchIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Search your notes and tags…', oninput: () => { q = searchIn.value.trim().toLowerCase(); draw(); } });
    const newBtn = h('button', { type: 'button', class: 'btn pri', text: '+ New note', onclick: () => {
      const item = { id: 'n' + Date.now(), title: 'Untitled note', tags: '', body: '', pinned: false, updated: Date.now() };
      notes.unshift(item);
      selId = item.id;
      saveNotes(notes, ctx);
      draw();
    } });
    const expBtn = h('button', { type: 'button', class: 'btn', text: 'Export JSON', onclick: () => download('librarycraft-notes.json', JSON.stringify(notes, null, 2), 'application/json') });
    toolbar.append(searchIn, newBtn, expBtn);

    const split = h('div', { class: 'notes-split' });
    const listCol = h('div', { class: 'notes-list' });
    const editCol = h('div', { class: 'notes-edit' });
    split.append(listCol, editCol);
    page.append(toolbar, split);

    function renderWiki(text) {
      const frag = document.createDocumentFragment();
      const re = /\[\[([^\]]+)\]\]/g;
      let last = 0, m;
      while ((m = re.exec(text))) {
        if (m.index > last) frag.append(text.slice(last, m.index));
        const word = m[1].trim();
        frag.append(h('a', { class: 'w', href: '#/w/' + encodeURIComponent(word), text: word, onclick: e => { e.preventDefault(); lookup(word); } }));
        last = m.index + m[0].length;
      }
      if (last < text.length) frag.append(text.slice(last));
      return frag;
    }

    function draw() {
      listCol.replaceChildren();
      editCol.replaceChildren();
      const filtered = notes
        .filter(n => !q || (n.title + ' ' + n.tags + ' ' + n.body).toLowerCase().includes(q))
        .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updated - a.updated);
      if (!filtered.length) {
        listCol.append(h('p', { class: 'empty', text: notes.length ? 'No matching notes.' : 'No notes yet. Click "+ New note" to start your personal shelf.' }));
      } else {
        filtered.forEach(n => {
          listCol.append(
            h('button', { type: 'button', class: 'note-item' + (n.id === selId ? ' on' : ''), onclick: () => { selId = n.id; draw(); } },
              h('strong', { text: (n.pinned ? '📌 ' : '') + (n.title || 'Untitled') }),
              n.tags ? h('span', { class: 'dim', text: n.tags }) : null
            )
          );
        });
      }
      const cur = notes.find(n => n.id === selId) || filtered[0];
      if (!cur) return;
      selId = cur.id;
      const tIn = h('input', { type: 'text', class: 'math-in', value: cur.title, placeholder: 'Title' });
      const tagIn = h('input', { type: 'text', class: 'math-vars', value: cur.tags || '', placeholder: 'Tags (comma-separated, e.g. algebra, grammar, book)' });
      const bIn = h('textarea', { class: 'math-ta', rows: 10, value: cur.body, placeholder: 'Write your reference note here… Use [[word]] to link to dictionary entries.' });
      bIn.value = cur.body || '';
      const preview = h('div', { class: 'card note-preview' });
      const syncPreview = () => { preview.replaceChildren(h('div', { class: 'dim', text: 'Preview (with clickable [[word]] links):' }), h('pre', { class: 'st-m' }, renderWiki(bIn.value))); };
      const persist = () => {
        cur.title = tIn.value; cur.tags = tagIn.value; cur.body = bIn.value; cur.updated = Date.now();
        saveNotes(notes, ctx);
        syncPreview();
      };
      tIn.addEventListener('input', persist);
      tagIn.addEventListener('input', persist);
      bIn.addEventListener('input', persist);
      syncPreview();

      const actions = h('div', { class: 'math-row' },
        h('button', { type: 'button', class: 'btn sm', text: cur.pinned ? 'Unpin' : '📌 Pin', onclick: () => { cur.pinned = !cur.pinned; saveNotes(notes, ctx); draw(); } }),
        h('button', { type: 'button', class: 'btn sm', text: 'Export .md', onclick: () => download((cur.title || 'note').replace(/[^\w-]+/g, '_') + '.md', `# ${cur.title}\n\n${cur.body}\n`, 'text/markdown') }),
        h('button', { type: 'button', class: 'btn sm', text: 'Delete', onclick: () => {
          if (!confirm('Delete this note?')) return;
          notes = notes.filter(x => x.id !== cur.id);
          selId = notes[0] ? notes[0].id : null;
          saveNotes(notes, ctx);
          toast('Note deleted');
          draw();
        } })
      );
      editCol.append(tIn, tagIn, bIn, actions, preview);
    }

    host.append(page);
    draw();
  }

  LC.desk = {
    CONFUSABLES, GRAMMAR_RULES, IDIOMS_QUOTES, UNITS, SYMBOLS, GREEK, NATO, SI_PREFIXES, ELEMENTS,
    convertUnit, toRoman, fromRoman,
    renderGrammar, renderIdioms, renderQuickRef, renderNotes
  };
})();
