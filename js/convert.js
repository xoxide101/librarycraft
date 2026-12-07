/* LibraryCraft Number & Unit Converter (Android-first touch keypad + desktop friendly)
 * Standalone zero-dependency module attached to window.LC.convert
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  function haptic() {
    try {
      if (window.LCAndroid && typeof window.LCAndroid.haptic === 'function') window.LCAndroid.haptic();
      else if (navigator.vibrate) navigator.vibrate(8);
    } catch (e) {}
  }

  function fmt(x) {
    if (typeof x !== 'number' || !Number.isFinite(x)) return '—';
    if (x === 0) return '0';
    const ax = Math.abs(x);
    if (ax >= 1e12 || (ax > 0 && ax < 1e-6)) return x.toExponential(6).replace(/\.?0+e/, 'e');
    const r = Math.round(x);
    if (Math.abs(x - r) < 1e-9 && ax < 1e15) return String(r);
    return Number(x.toPrecision(9)).toString();
  }

  function toRoman(n) {
    n = Math.floor(n);
    if (!Number.isFinite(n) || n <= 0 || n >= 4000) return '—';
    const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let out = '';
    for (const [v, s] of map) { while (n >= v) { out += s; n -= v; } }
    return out;
  }

  function toFrac(x) {
    if (!Number.isFinite(x) || Math.abs(x) > 1e7) return '—';
    if (LC.math && LC.math.toFraction) {
      const f = LC.math.toFraction(x);
      if (f && f.text) return f.text;
    }
    const sign = x < 0 ? '-' : '';
    x = Math.abs(x);
    let bestN = Math.round(x), bestD = 1, bestErr = Math.abs(x - bestN);
    for (let d = 1; d <= 1000; d++) {
      const n = Math.round(x * d);
      const err = Math.abs(x - n / d);
      if (err < bestErr - 1e-10) { bestErr = err; bestN = n; bestD = d; if (err < 1e-9) break; }
    }
    return bestD === 1 ? sign + bestN : `${sign}${bestN}/${bestD}`;
  }

  function fmtFtIn(meters) {
    if (!Number.isFinite(meters) || meters < 0) return '';
    const totalIn = meters / 0.0254;
    const ft = Math.floor(totalIn / 12);
    const inch = totalIn - ft * 12;
    return `${ft}' ${inch.toFixed(1).replace(/\.0$/, '')}"`;
  }

  // Linear unit definitions: factor converts 1 unit -> base unit
  const CATS = [
    { id: 'bases', label: '0x Bases', kind: 'bases' },
    {
      id: 'mass', label: '⚖ Weight / Mass', base: 'kg', defFrom: 'lb', defTo: 'kg',
      units: [
        ['lb', 'Pounds (lb)', 0.45359237],
        ['oz', 'Ounces (oz)', 0.028349523125],
        ['kg', 'Kilograms (kg)', 1],
        ['g', 'Grams (g)', 0.001],
        ['mg', 'Milligrams (mg)', 1e-6],
        ['st', 'Stone (st)', 6.35029318],
        ['ton', 'US Ton', 907.18474],
        ['t', 'Metric Tonne (t)', 1000]
      ]
    },
    {
      id: 'len', label: '📏 Length', base: 'm', defFrom: 'ft', defTo: 'm',
      units: [
        ['in', 'Inches (in)', 0.0254],
        ['ft', 'Feet (ft)', 0.3048],
        ['yd', 'Yards (yd)', 0.9144],
        ['mi', 'Miles (mi)', 1609.344],
        ['mm', 'Millimeters (mm)', 0.001],
        ['cm', 'Centimeters (cm)', 0.01],
        ['m', 'Meters (m)', 1],
        ['km', 'Kilometers (km)', 1000],
        ['nmi', 'Nautical Miles', 1852]
      ]
    },
    {
      id: 'temp', label: '🌡 Temp', kind: 'temp', defFrom: 'F', defTo: 'C',
      units: [
        ['F', 'Fahrenheit (°F)'],
        ['C', 'Celsius (°C)'],
        ['K', 'Kelvin (K)']
      ]
    },
    {
      id: 'vol', label: '🧪 Volume', base: 'L', defFrom: 'cup', defTo: 'mL',
      units: [
        ['tsp', 'Teaspoon (tsp)', 0.00492892159375],
        ['tbsp', 'Tablespoon (tbsp)', 0.01478676478125],
        ['floz', 'US fl oz', 0.0295735295625],
        ['cup', 'US Cup', 0.2365882365],
        ['pt', 'US Pint', 0.473176473],
        ['qt', 'US Quart', 0.946352946],
        ['gal', 'US Gallon', 3.785411784],
        ['mL', 'Milliliters (mL)', 0.001],
        ['L', 'Liters (L)', 1]
      ]
    },
    {
      id: 'area', label: '⬛ Area', base: 'm2', defFrom: 'ft2', defTo: 'm2',
      units: [
        ['in2', 'sq in', 0.00064516],
        ['ft2', 'sq ft', 0.09290304],
        ['yd2', 'sq yd', 0.83612736],
        ['acre', 'Acres', 4046.8564224],
        ['mi2', 'sq mi', 2589988.110336],
        ['cm2', 'cm²', 0.0001],
        ['m2', 'm²', 1],
        ['ha', 'Hectares', 10000],
        ['km2', 'km²', 1e6]
      ]
    },
    {
      id: 'speed', label: '🏎 Speed', base: 'ms', defFrom: 'mph', defTo: 'kmh',
      units: [
        ['mph', 'Miles/hr (mph)', 0.44704],
        ['kmh', 'km/hr (km/h)', 1 / 3.6],
        ['ms', 'Meters/sec (m/s)', 1],
        ['kn', 'Knots (kn)', 1852 / 3600],
        ['fts', 'Feet/sec (ft/s)', 0.3048],
        ['mach', 'Mach (sea level)', 340.29]
      ]
    },
    {
      id: 'data', label: '💾 Data', base: 'B', defFrom: 'GB', defTo: 'MB',
      units: [
        ['bit', 'Bits (b)', 0.125],
        ['B', 'Bytes (B)', 1],
        ['KB', 'Kilobytes (10³)', 1e3],
        ['MB', 'Megabytes (10⁶)', 1e6],
        ['GB', 'Gigabytes (10⁹)', 1e9],
        ['TB', 'Terabytes (10¹²)', 1e12],
        ['KiB', 'Kibibytes (2¹⁰)', 1024],
        ['MiB', 'Mebibytes (2²⁰)', 1048576],
        ['GiB', 'Gibibytes (2³⁰)', 1073741824],
        ['TiB', 'Tebibytes (2⁴⁰)', 1099511627776]
      ]
    },
    {
      id: 'time', label: '⏱ Time', base: 's', defFrom: 'hr', defTo: 'min',
      units: [
        ['ms', 'Milliseconds', 0.001],
        ['s', 'Seconds', 1],
        ['min', 'Minutes', 60],
        ['hr', 'Hours', 3600],
        ['day', 'Days', 86400],
        ['wk', 'Weeks', 604800],
        ['yr', 'Years (365d)', 31536000]
      ]
    },
    {
      id: 'press', label: '🔧 Pressure', base: 'Pa', defFrom: 'psi', defTo: 'bar',
      units: [
        ['psi', 'PSI (lb/in²)', 6894.757293168],
        ['bar', 'Bar', 1e5],
        ['kPa', 'Kilopascal (kPa)', 1000],
        ['Pa', 'Pascal (Pa)', 1],
        ['atm', 'Atmosphere (atm)', 101325],
        ['mmHg', 'mmHg (Torr)', 133.322387415]
      ]
    },
    {
      id: 'energy', label: '⚡ Energy & Power', base: 'J', defFrom: 'kWh', defTo: 'J',
      units: [
        ['J', 'Joules (J)', 1],
        ['kJ', 'Kilojoules (kJ)', 1000],
        ['cal', 'Calories (cal)', 4.184],
        ['kcal', 'Food Cal (kcal)', 4184],
        ['Wh', 'Watt-hours (Wh)', 3600],
        ['kWh', 'Kilowatt-hours', 3.6e6],
        ['BTU', 'BTU', 1055.05585262],
        ['eV', 'Electronvolts', 1.602176634e-19]
      ]
    },
    {
      id: 'angle', label: '📐 Angle', base: 'deg', defFrom: 'deg', defTo: 'rad',
      units: [
        ['deg', 'Degrees (°)', 1],
        ['rad', 'Radians (rad)', 180 / Math.PI],
        ['grad', 'Gradians (gon)', 0.9],
        ['turn', 'Turns / Rev', 360]
      ]
    },
    { id: 'const', label: '🔬 Constants', kind: 'const' }
  ];

  const CONSTANTS = [
    ['π', 'Pi', '3.141592653589793', 'Ratio of circumference to diameter'],
    ['e', 'Euler’s number', '2.718281828459045', 'Base of natural logarithms'],
    ['φ', 'Golden ratio', '1.618033988749895', '(1 + √5) / 2'],
    ['c', 'Speed of light', '299792458', 'm/s (exact)'],
    ['g', 'Standard gravity', '9.80665', 'm/s² (Earth surface)'],
    ['G', 'Gravitational constant', '6.67430e-11', 'm³/(kg·s²)'],
    ['h', 'Planck constant', '6.62607015e-34', 'J·s (exact)'],
    ['kB', 'Boltzmann constant', '1.380649e-23', 'J/K (exact)'],
    ['NA', 'Avogadro constant', '6.02214076e23', 'mol⁻¹ (exact)'],
    ['R', 'Gas constant', '8.314462618', 'J/(mol·K)'],
    ['e⁻', 'Elementary charge', '1.602176634e-19', 'C (exact)'],
    ['me', 'Electron mass', '9.1093837015e-31', 'kg'],
    ['mp', 'Proton mass', '1.67262192369e-27', 'kg'],
    ['au', 'Astronomical unit', '149597870700', 'm (Earth–Sun)'],
    ['ly', 'Light-year', '9.4607304725808e15', 'm']
  ];

  const ST = {
    cat: 'mass',
    val: '100',
    from: 'lb',
    to: 'kg',
    baseIn: 10 // 10 | 16 | 8 | 2
  };

  function convertTemp(v, from, to) {
    let c = v;
    if (from === 'F') c = (v - 32) * 5 / 9;
    else if (from === 'K') c = v - 273.15;
    if (to === 'F') return c * 9 / 5 + 32;
    if (to === 'K') return c + 273.15;
    return c;
  }

  function convertLinear(cat, v, from, to) {
    const uf = cat.units.find(u => u[0] === from) || cat.units[0];
    const ut = cat.units.find(u => u[0] === to) || cat.units[1] || cat.units[0];
    return (v * uf[2]) / ut[2];
  }

  function parseBaseVal(str, base) {
    const s = String(str || '').trim().replace(/^0[xbo]/i, '');
    if (!s || s === '-' || s === '.') return NaN;
    if (base === 10) return Number(s);
    const neg = s.startsWith('-');
    const clean = neg ? s.slice(1) : s;
    const n = parseInt(clean, base);
    return Number.isNaN(n) ? NaN : (neg ? -n : n);
  }

  function render(host, ctx) {
    const { h, copyText, toast, sendToCalc } = ctx;
    host.replaceChildren();

    const cat = CATS.find(c => c.id === ST.cat) || CATS[1];
    const root = h('div', { class: 'conv-root' });

    // Category pill strip
    const strip = h('div', { class: 'conv-cats', role: 'tablist', 'aria-label': 'Conversion category' });
    CATS.forEach(c => {
      strip.append(h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(c.id === ST.cat),
        class: 'conv-cat' + (c.id === ST.cat ? ' on' : ''),
        text: c.label,
        onclick: () => {
          haptic();
          ST.cat = c.id;
          if (c.defFrom) ST.from = c.defFrom;
          if (c.defTo) ST.to = c.defTo;
          if (c.kind === 'bases') {
            if (!/^[0-9A-Fa-f-]+$/.test(ST.val)) ST.val = '255';
          }
          render(host, ctx);
        }
      }));
    });
    root.append(strip);

    // Constants view
    if (cat.kind === 'const') {
      const grid = h('div', { class: 'conv-const-grid' });
      CONSTANTS.forEach(([sym, name, val, desc]) => {
        const card = h('div', { class: 'conv-card' },
          h('div', { class: 'conv-card-top' },
            h('span', { class: 'conv-sym', text: sym }),
            h('span', { class: 'conv-cname', text: name })
          ),
          h('div', { class: 'conv-cval', text: val }),
          h('div', { class: 'conv-cdesc', text: desc }),
          h('div', { class: 'conv-cacts' },
            h('button', { type: 'button', class: 'conv-mini', text: 'Copy', onclick: () => { haptic(); copyText(val, `Copied ${sym}`); } }),
            sendToCalc ? h('button', { type: 'button', class: 'conv-mini primary', text: '→ Calc', onclick: () => { haptic(); sendToCalc(val); } }) : null
          )
        );
        grid.append(card);
      });
      root.append(grid);
      host.append(root);
      return;
    }

    // Two-column responsive body (stacked in portrait, side-by-side in landscape!)
    const body = h('div', { class: 'conv-body' });
    const left = h('div', { class: 'conv-panel' });
    const right = h('div', { class: 'conv-pad-wrap' });

    // Input readout (no soft keyboard!)
    const dispRow = h('div', { class: 'conv-display' });
    const valDisp = h('input', {
      type: 'text', inputmode: 'none', class: 'conv-in', value: ST.val, placeholder: '0',
      'aria-label': 'Value to convert', autocomplete: 'off', spellcheck: 'false'
    });
    valDisp.addEventListener('input', () => { ST.val = valDisp.value; updateOutputs(); });

    let primaryOutVal = '';
    const outHero = h('div', { class: 'conv-hero', title: 'Tap to copy' });
    const outMain = h('div', { class: 'conv-hero-val', text: '—' });
    const outSub = h('div', { class: 'conv-hero-sub', text: '' });
    outHero.append(outMain, outSub);
    outHero.addEventListener('click', () => {
      if (primaryOutVal) { haptic(); copyText(primaryOutVal, 'Copied ' + primaryOutVal); }
    });

    // Unit selectors or Base selectors
    const selRow = h('div', { class: 'conv-sel-row' });
    let fromSel, toSel;
    if (cat.kind === 'bases') {
      [
        [10, 'DEC'],
        [16, 'HEX'],
        [8, 'OCT'],
        [2, 'BIN']
      ].forEach(([b, lbl]) => {
        selRow.append(h('button', {
          type: 'button', class: 'conv-base-btn' + (ST.baseIn === b ? ' on' : ''), text: lbl,
          onclick: () => {
            haptic();
            const cur = parseBaseVal(ST.val, ST.baseIn);
            ST.baseIn = b;
            if (Number.isFinite(cur)) {
              const i = Math.trunc(cur);
              ST.val = b === 10 ? String(cur) : (i < 0 ? '-' : '') + Math.abs(i).toString(b).toUpperCase();
            }
            render(host, ctx);
          }
        }));
      });
    } else {
      fromSel = h('select', { class: 'conv-select', 'aria-label': 'From unit' },
        cat.units.map(u => h('option', { value: u[0], selected: u[0] === ST.from, text: u[1] }))
      );
      fromSel.onchange = () => { haptic(); ST.from = fromSel.value; updateOutputs(); };

      const swapBtn = h('button', {
        type: 'button', class: 'conv-swap', text: '⇄', title: 'Swap units', 'aria-label': 'Swap units',
        onclick: () => {
          haptic();
          const tmp = ST.from; ST.from = ST.to; ST.to = tmp;
          fromSel.value = ST.from; toSel.value = ST.to;
          updateOutputs();
        }
      });

      toSel = h('select', { class: 'conv-select', 'aria-label': 'To unit' },
        cat.units.map(u => h('option', { value: u[0], selected: u[0] === ST.to, text: u[1] }))
      );
      toSel.onchange = () => { haptic(); ST.to = toSel.value; updateOutputs(); };
      selRow.append(fromSel, swapBtn, toSel);
    }

    dispRow.append(valDisp);
    left.append(dispRow, selRow, outHero);

    // All-units live table
    const allList = h('div', { class: 'conv-all' });
    left.append(allList);

    function updateOutputs() {
      valDisp.value = ST.val;
      allList.replaceChildren();

      if (cat.kind === 'bases') {
        const n = parseBaseVal(ST.val, ST.baseIn);
        if (!Number.isFinite(n)) {
          primaryOutVal = '';
          outMain.textContent = '—';
          outSub.textContent = 'Enter a valid ' + ({ 10: 'decimal', 16: 'hex', 8: 'octal', 2: 'binary' }[ST.baseIn]) + ' number';
          return;
        }
        const i = Math.trunc(n);
        const sign = i < 0 ? '-' : '';
        const ai = Math.abs(i);
        const decS = fmt(n);
        const hexS = sign + '0x' + ai.toString(16).toUpperCase();
        const octS = sign + '0o' + ai.toString(8);
        const binS = sign + ai.toString(2).replace(/\B(?=(\d{4})+(?!\d))/g, ' ');
        const fracS = toFrac(n);
        const romS = toRoman(i);
        const sciS = n.toExponential(4);
        const asciiS = (i >= 32 && i <= 126) ? `'${String.fromCharCode(i)}'` : (i >= 0 && i <= 127 ? 'CTRL' : '—');

        primaryOutVal = ST.baseIn === 10 ? hexS : decS;
        outMain.textContent = primaryOutVal;
        outSub.textContent = ST.baseIn === 10 ? `BIN: ${binS}` : `HEX: ${hexS} · OCT: ${octS}`;

        const rows = [
          ['DEC (Base 10)', decS],
          ['HEX (Base 16)', hexS],
          ['OCT (Base 8)', octS],
          ['BIN (Base 2)', binS],
          ['Fraction', fracS],
          ['Scientific', sciS],
          ['Roman', romS],
          ['ASCII', asciiS]
        ];
        rows.forEach(([lbl, val]) => {
          allList.append(h('button', {
            type: 'button', class: 'conv-row',
            onclick: () => { haptic(); copyText(val.replace(/\s+/g, ''), `Copied ${lbl}`); }
          },
            h('span', { class: 'conv-rlbl', text: lbl }),
            h('span', { class: 'conv-rval', text: val })
          ));
        });
        return;
      }

      const v = Number(ST.val);
      if (!ST.val.trim() || !Number.isFinite(v)) {
        primaryOutVal = '';
        outMain.textContent = '—';
        outSub.textContent = 'Tap keypad to convert';
        return;
      }

      const conv = (toCode) => cat.kind === 'temp' ? convertTemp(v, ST.from, toCode) : convertLinear(cat, v, ST.from, toCode);
      const res = conv(ST.to);
      primaryOutVal = fmt(res);
      outMain.textContent = `${primaryOutVal} ${ST.to}`;
      let extra = `${ST.val} ${ST.from} = ${primaryOutVal} ${ST.to}`;
      if (cat.id === 'len') {
        const meters = convertLinear(cat, v, ST.from, 'm');
        const fi = fmtFtIn(meters);
        if (fi) extra += `  ·  ${fi}`;
      }
      outSub.textContent = extra;

      cat.units.forEach(([code, label]) => {
        const cv = fmt(conv(code));
        allList.append(h('button', {
          type: 'button', class: 'conv-row' + (code === ST.to ? ' hi' : ''),
          onclick: () => { haptic(); copyText(cv, `Copied ${cv} ${code}`); }
        },
          h('span', { class: 'conv-rlbl', text: label }),
          h('span', { class: 'conv-rval', text: `${cv} ${code}` })
        ));
      });
    }

    // Touch-friendly Android keypad (zero soft keyboard!)
    const pad = h('div', { class: 'conv-pad' });
    const pushK = (ch) => {
      haptic();
      if (ch === '⌫') ST.val = ST.val.slice(0, -1);
      else if (ch === 'C') ST.val = '';
      else if (ch === '±') ST.val = ST.val.startsWith('-') ? ST.val.slice(1) : (ST.val ? '-' + ST.val : '-');
      else if (ch === '.') { if (!ST.val.includes('.')) ST.val = (ST.val || '0') + '.'; }
      else if (ch === '→Calc') { if (sendToCalc && primaryOutVal) sendToCalc(primaryOutVal.replace(/^0x/i, '')); return; }
      else if (ch === 'Copy') { if (primaryOutVal) copyText(primaryOutVal, 'Copied ' + primaryOutVal); return; }
      else {
        if (ST.val === '0' && ch !== '.') ST.val = ch;
        else ST.val += ch;
      }
      updateOutputs();
    };

    if (cat.kind === 'bases' && ST.baseIn === 16) {
      const hexRow = h('div', { class: 'conv-hex-row' });
      ['A', 'B', 'C', 'D', 'E', 'F'].forEach(ch => {
        hexRow.append(h('button', { type: 'button', class: 'conv-key fn', text: ch, onclick: () => pushK(ch) }));
      });
      right.append(hexRow);
    }

    const keys = [
      ['7', ''], ['8', ''], ['9', ''], ['⌫', 'fn'],
      ['4', ''], ['5', ''], ['6', ''], ['C', 'warn'],
      ['1', ''], ['2', ''], ['3', ''], ['±', 'fn'],
      ['0', ''], ['.', ''], ['Copy', 'fn'], ['→Calc', 'eq']
    ];
    keys.forEach(([lbl, cls]) => {
      const disabled =
        (cat.kind === 'bases' && ST.baseIn === 2 && /[2-9.]/.test(lbl)) ||
        (cat.kind === 'bases' && ST.baseIn === 8 && /[89.]/.test(lbl)) ||
        (cat.kind === 'bases' && ST.baseIn === 16 && lbl === '.') ||
        (lbl === '→Calc' && !sendToCalc);
      pad.append(h('button', {
        type: 'button',
        class: 'conv-key' + (cls ? ' ' + cls : ''),
        text: lbl,
        disabled: disabled || false,
        onclick: () => pushK(lbl)
      }));
    });
    right.append(pad);

    body.append(left, right);
    root.append(body);
    host.append(root);
    updateOutputs();
  }

  LC.convert = { state: ST, render, CATS, CONSTANTS };
})();
