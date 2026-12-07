/* LibraryCraft CODATA Constants, World Reference Atlas & Live Time Zone Desk */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // Exact CODATA 2018/2022 Scientific & Mathematical Constants
  const CONSTANTS = [
    ['c', 'Speed of light in vacuum', '299792458', 'm/s', 'Exact SI defining constant'],
    ['h', 'Planck constant', '6.62607015e-34', 'J·s', 'Exact SI defining constant'],
    ['ħ', 'Reduced Planck constant (h / 2π)', '1.054571817e-34', 'J·s', 'Quantum mechanics action unit'],
    ['G', 'Newtonian gravitational constant', '6.67430e-11', 'm³·kg⁻¹·s⁻²', 'Universal gravitation'],
    ['k_B', 'Boltzmann constant', '1.380649e-23', 'J/K', 'Exact SI defining constant'],
    ['N_A', 'Avogadro constant', '6.02214076e23', 'mol⁻¹', 'Particles per mole (exact)'],
    ['R', 'Molar gas constant (N_A · k_B)', '8.314462618', 'J/(mol·K)', 'Ideal gas law PV = nRT'],
    ['e', 'Elementary charge', '1.602176634e-19', 'C', 'Charge of a proton (exact)'],
    ['m_e', 'Electron mass', '9.1093837015e-31', 'kg', 'Rest mass of an electron'],
    ['m_p', 'Proton mass', '1.67262192369e-27', 'kg', 'Rest mass of a proton'],
    ['ε₀', 'Vacuum electric permittivity', '8.8541878128e-12', 'F/m', 'Electrostatics constant'],
    ['μ₀', 'Vacuum magnetic permeability', '1.25663706212e-6', 'N/A²', 'Magnetism constant'],
    ['σ', 'Stefan–Boltzmann constant', '5.670374419e-8', 'W·m⁻²·K⁻⁴', 'Black-body radiation'],
    ['g₀', 'Standard gravity', '9.80665', 'm/s²', 'Earth nominal surface gravity'],
    ['atm', 'Standard atmosphere', '101325', 'Pa', '1 atm in Pascals (exact)'],
    ['π', 'Pi (circle ratio)', '3.141592653589793', '—', 'Circumference / diameter'],
    ['e (math)', 'Euler’s number', '2.718281828459045', '—', 'Base of natural logarithms'],
    ['φ', 'Golden ratio (1 + √5)/2', '1.618033988749895', '—', 'Fibonacci limit ratio'],
    ['γ', 'Euler–Mascheroni constant', '0.5772156649015329', '—', 'Harmonic series minus ln(n)']
  ];

  const ZONES = [
    ['UTC', 'UTC'],
    ['New York (ET)', 'America/New_York'],
    ['Chicago (CT)', 'America/Chicago'],
    ['Denver (MT)', 'America/Denver'],
    ['Los Angeles (PT)', 'America/Los_Angeles'],
    ['London (UK)', 'Europe/London'],
    ['Paris / Berlin (CET)', 'Europe/Berlin'],
    ['Cairo (EET)', 'Africa/Cairo'],
    ['Dubai (GST)', 'Asia/Dubai'],
    ['Mumbai (IST)', 'Asia/Kolkata'],
    ['Singapore (SGT)', 'Asia/Singapore'],
    ['Tokyo (JST)', 'Asia/Tokyo'],
    ['Sydney (AET)', 'Australia/Sydney'],
    ['Auckland (NZ)', 'Pacific/Auckland']
  ];

  // Compact World Countries Atlas: [Country, Capital, Region, ISO, Currency, Dial]
  const COUNTRIES = [
    ['United States','Washington, D.C.','Americas','US','USD ($)','+1'],
    ['Canada','Ottawa','Americas','CA','CAD ($)','+1'],
    ['Mexico','Mexico City','Americas','MX','MXN ($)','+52'],
    ['Brazil','Brasília','Americas','BR','BRL (R$)','+55'],
    ['Argentina','Buenos Aires','Americas','AR','ARS ($)','+54'],
    ['Chile','Santiago','Americas','CL','CLP ($)','+56'],
    ['Colombia','Bogotá','Americas','CO','COP ($)','+57'],
    ['Peru','Lima','Americas','PE','PEN (S/)','+51'],
    ['United Kingdom','London','Europe','GB','GBP (£)','+44'],
    ['Ireland','Dublin','Europe','IE','EUR (€)','+353'],
    ['France','Paris','Europe','FR','EUR (€)','+33'],
    ['Germany','Berlin','Europe','DE','EUR (€)','+49'],
    ['Italy','Rome','Europe','IT','EUR (€)','+39'],
    ['Spain','Madrid','Europe','ES','EUR (€)','+34'],
    ['Portugal','Lisbon','Europe','PT','EUR (€)','+351'],
    ['Netherlands','Amsterdam','Europe','NL','EUR (€)','+31'],
    ['Belgium','Brussels','Europe','BE','EUR (€)','+32'],
    ['Switzerland','Bern','Europe','CH','CHF','+41'],
    ['Austria','Vienna','Europe','AT','EUR (€)','+43'],
    ['Sweden','Stockholm','Europe','SE','SEK','+46'],
    ['Norway','Oslo','Europe','NO','NOK','+47'],
    ['Denmark','Copenhagen','Europe','DK','DKK','+45'],
    ['Finland','Helsinki','Europe','FI','EUR (€)','+358'],
    ['Poland','Warsaw','Europe','PL','PLN','+48'],
    ['Czechia','Prague','Europe','CZ','CZK','+420'],
    ['Greece','Athens','Europe','GR','EUR (€)','+30'],
    ['Ukraine','Kyiv','Europe','UA','UAH (₴)','+380'],
    ['Turkey','Ankara','Europe/Asia','TR','TRY (₺)','+90'],
    ['Egypt','Cairo','Africa','EG','EGP','+20'],
    ['South Africa','Pretoria','Africa','ZA','ZAR (R)','+27'],
    ['Nigeria','Abuja','Africa','NG','NGN (₦)','+234'],
    ['Kenya','Nairobi','Africa','KE','KES','+254'],
    ['Morocco','Rabat','Africa','MA','MAD','+212'],
    ['Saudi Arabia','Riyadh','Asia','SA','SAR','+966'],
    ['United Arab Emirates','Abu Dhabi','Asia','AE','AED','+971'],
    ['Israel','Jerusalem','Asia','IL','ILS (₪)','+972'],
    ['India','New Delhi','Asia','IN','INR (₹)','+91'],
    ['China','Beijing','Asia','CN','CNY (¥)','+86'],
    ['Japan','Tokyo','Asia','JP','JPY (¥)','+81'],
    ['South Korea','Seoul','Asia','KR','KRW (₩)','+82'],
    ['Taiwan','Taipei','Asia','TW','TWD (NT$)','+886'],
    ['Singapore','Singapore','Asia','SG','SGD ($)','+65'],
    ['Thailand','Bangkok','Asia','TH','THB (฿)','+66'],
    ['Vietnam','Hanoi','Asia','VN','VND (₫)','+84'],
    ['Philippines','Manila','Asia','PH','PHP (₱)','+63'],
    ['Indonesia','Jakarta','Asia','ID','IDR (Rp)','+62'],
    ['Malaysia','Kuala Lumpur','Asia','MY','MYR (RM)','+60'],
    ['Pakistan','Islamabad','Asia','PK','PKR','+92'],
    ['Australia','Canberra','Oceania','AU','AUD ($)','+61'],
    ['New Zealand','Wellington','Oceania','NZ','NZD ($)','+64']
  ];

  function fmtInZone(date, tz) {
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(date);
    } catch (e) { return date.toUTCString(); }
  }

  let clockTimer = 0;

  function renderWorld(host, ctx) {
    const { h, copyText } = ctx;
    clearInterval(clockTimer);
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Constants, World Reference & Time Zones' }),
        h('p', { class: 'sub', text: 'CODATA scientific & mathematical constants, live world clocks & converter, and countries/capitals/currencies/dialing codes.' })
      )
    );

    // 1. CODATA Constants
    const cCard = h('div', { class: 'card' }, h('h2', { text: 'CODATA Scientific & Mathematical Constants (click to copy)' }));
    const cIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Filter constants (e.g. planck, light, boltzmann, avogadro, phi)…' });
    const cTbl = h('table', { class: 'sweep-tbl' });
    function drawConst() {
      const q = cIn.value.trim().toLowerCase();
      cTbl.replaceChildren(h('tr', null, h('th', { text: 'Symbol' }), h('th', { text: 'Name' }), h('th', { text: 'Value' }), h('th', { text: 'Units' })));
      CONSTANTS.filter(r => !q || r.join(' ').toLowerCase().includes(q)).forEach(([sym, name, val, unit, note]) => {
        const tr = h('tr', { style: 'cursor:pointer', title: note + ' — click to copy value', onclick: () => copyText(val, `Copied ${sym} = ${val}`) },
          h('td', { style: 'font-weight:700', text: sym }),
          h('td', { text: name }),
          h('td', { text: val }),
          h('td', { text: unit })
        );
        cTbl.append(tr);
      });
    }
    cIn.addEventListener('input', drawConst);
    cCard.append(cIn, cTbl);
    drawConst();

    // 2. Live World Clock & Time Zone Converter
    const tCard = h('div', { class: 'card', style: 'margin-top:12px' }, h('h2', { text: 'Live World Clock & Time Zone Converter' }));
    const timeIn = h('input', { type: 'time', value: '' });
    const nowBtn = h('button', { type: 'button', class: 'btn sm', text: 'Use Live Now', onclick: () => { timeIn.value = ''; drawClocks(); } });
    const clockGrid = h('div', { class: 'stat-grid' });
    function drawClocks() {
      let d = new Date();
      if (timeIn.value) {
        const [hh, mm] = timeIn.value.split(':').map(Number);
        d = new Date(); d.setHours(hh || 0, mm || 0, 0, 0);
      }
      clockGrid.replaceChildren();
      ZONES.forEach(([lbl, tz]) => {
        clockGrid.append(h('div', { class: 'card stat' }, h('b', { style: 'font-size:.98rem', text: fmtInZone(d, tz) }), h('span', { text: lbl })));
      });
    }
    timeIn.addEventListener('input', drawClocks);
    tCard.append(h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Test local time:' }), timeIn, nowBtn), clockGrid);
    drawClocks();
    clockTimer = setInterval(() => { if (!timeIn.value && document.body.contains(clockGrid)) drawClocks(); else if (!document.body.contains(clockGrid)) clearInterval(clockTimer); }, 1000);

    // 3. World Countries & Capitals Atlas
    const wCard = h('div', { class: 'card', style: 'margin-top:12px' }, h('h2', { text: 'Countries, Capitals, Currencies & Dialing Codes' }));
    const wIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Search country, capital, currency, ISO, or dialing code (e.g. Tokyo, EUR, +44)…' });
    const wTbl = h('table', { class: 'sweep-tbl' });
    function drawWorld() {
      const q = wIn.value.trim().toLowerCase();
      wTbl.replaceChildren(h('tr', null, h('th', { text: 'Country' }), h('th', { text: 'Capital' }), h('th', { text: 'ISO' }), h('th', { text: 'Currency' }), h('th', { text: 'Dial' })));
      COUNTRIES.filter(r => !q || r.join(' ').toLowerCase().includes(q)).forEach(([co, cap, reg, iso, cur, dial]) => {
        wTbl.append(h('tr', { style: 'cursor:pointer', title: 'Click to copy', onclick: () => copyText(`${co} — Capital: ${cap}, Currency: ${cur}, Dial: ${dial}`, 'Copied ' + co) },
          h('td', { style: 'font-weight:600', text: co }),
          h('td', { text: cap }),
          h('td', { text: iso }),
          h('td', { text: cur }),
          h('td', { text: dial })
        ));
      });
    }
    wIn.addEventListener('input', drawWorld);
    wCard.append(wIn, wTbl);
    drawWorld();

    page.append(cCard, tCard, wCard);
    host.append(page);
  }

  LC.world = { CONSTANTS, ZONES, COUNTRIES, render: renderWorld };
})();
