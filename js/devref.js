/* LibraryCraft Developer Reference Desk & Solar System Almanac:
 * 1. Developer & Tech Reference Desk: ASCII Table, HTTP Status Codes, Network Ports, Live Regex Tester, Color & WCAG Contrast Checker
 * 2. Solar System & Earth Almanac: Interactive 11-body Solar System Explorer + Weight-on-Planet Calculator + Earth Facts
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- 1. DEVELOPER & TECH REFERENCE DESK
  const HTTP_CODES = [
    ['200','OK','Request succeeded.'],['201','Created','New resource created.'],['204','No Content','Succeeded with empty body.'],
    ['301','Moved Permanently','Permanent URL redirect.'],['302','Found','Temporary redirect.'],['304','Not Modified','Use cached version.'],
    ['400','Bad Request','Malformed syntax or invalid input.'],['401','Unauthorized','Authentication required.'],['403','Forbidden','Authenticated but lacks permission.'],
    ['404','Not Found','Resource does not exist.'],['405','Method Not Allowed','HTTP verb not supported on this route.'],['409','Conflict','State conflict (e.g. duplicate key).'],
    ['429','Too Many Requests','Rate limit exceeded.'],['500','Internal Server Error','Unhandled server exception.'],['502','Bad Gateway','Invalid upstream server response.'],
    ['503','Service Unavailable','Server overloaded or in maintenance.'],['504','Gateway Timeout','Upstream server timed out.']
  ];
  const PORTS = [
    ['20 / 21','FTP','File Transfer Protocol'],['22','SSH / SFTP','Secure Shell & file transfer'],
    ['25 / 587','SMTP','Outgoing email'],['53','DNS','Domain Name System'],
    ['80','HTTP','Unencrypted web traffic'],['110 / 995','POP3','Incoming email'],
    ['143 / 993','IMAP','Synced email'],['443','HTTPS','Encrypted web traffic (TLS)'],
    ['445','SMB','Windows file sharing (UNC)'],['3306 / 3307','MySQL / MariaDB','Relational database server'],
    ['3389','RDP','Remote Desktop Protocol'],['5432','PostgreSQL','Relational database server'],
    ['6379','Redis','In-memory key-value store'],['8080 / 3000','Dev HTTP','Common local app/dev server ports']
  ];

  function hexToRgb(hex) {
    const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{6})$/i);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = 0, l = (max + min) / 2;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
  }
  function relLum(rgb) {
    const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }

  function renderDevRef(host, ctx) {
    const { h, copyText } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Developer & Tech Reference Desk' }),
        h('p', { class: 'sub', text: 'Live Regex tester, Color/WCAG contrast checker, ASCII table, HTTP status codes, and common network ports.' })
      )
    );

    // 1. Live Regex Tester
    const rxCard = h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: 'Live Regex Tester' }));
    const rxPat = h('input', { type: 'text', class: 'math-in', value: '\\b[A-Za-z]+\\d+\\b', placeholder: 'Regex pattern' });
    const rxFlg = h('input', { type: 'text', value: 'g', style: 'width:64px', placeholder: 'Flags' });
    const rxTxt = h('textarea', { class: 'math-ta', rows: 2, value: 'Order IDs: A102, B99, item42, hello, Z7' });
    rxTxt.value = 'Order IDs: A102, B99, item42, hello, Z7';
    const rxOut = h('div', { class: 'dim', style: 'margin-top:6px;font-family:ui-monospace,Consolas,monospace' });
    function runRx() {
      try {
        const re = new RegExp(rxPat.value, rxFlg.value);
        const m = rxTxt.value.match(re);
        rxOut.textContent = m ? `Matches (${m.length}): ${m.join('  |  ')}` : 'No matches';
      } catch (e) { rxOut.textContent = 'Invalid regex: ' + e.message; }
    }
    rxPat.addEventListener('input', runRx); rxFlg.addEventListener('input', runRx); rxTxt.addEventListener('input', runRx);
    rxCard.append(h('div', { class: 'math-row' }, h('span', { text: '/' }), rxPat, h('span', { text: '/' }), rxFlg), rxTxt, rxOut);
    runRx();

    // 2. Color Converter & WCAG Contrast Checker
    const colCard = h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: 'Color Converter & WCAG Contrast Checker' }));
    const fgPick = h('input', { type: 'color', value: '#2a2000' });
    const bgPick = h('input', { type: 'color', value: '#f2b705' });
    const colOut = h('div', { style: 'margin-top:8px' });
    function updCol() {
      const fr = hexToRgb(fgPick.value), br = hexToRgb(bgPick.value);
      const l1 = Math.max(relLum(fr), relLum(br)), l2 = Math.min(relLum(fr), relLum(br));
      const ratio = (l1 + 0.05) / (l2 + 0.05);
      colOut.replaceChildren(
        h('div', { style: `padding:10px 14px;border-radius:8px;background:${bgPick.value};color:${fgPick.value};font-weight:700;margin-bottom:6px`, text: `Sample Text — Contrast ${ratio.toFixed(2)}:1  (${ratio >= 7 ? 'AAA ✔' : ratio >= 4.5 ? 'AA ✔' : 'Low contrast ⚠'})` }),
        h('div', { class: 'dim', style: 'font-family:ui-monospace,Consolas,monospace;font-size:.85rem', text: `FG: ${fgPick.value} · rgb(${fr.join(', ')}) · ${rgbToHsl(...fr)}   |   BG: ${bgPick.value} · rgb(${br.join(', ')}) · ${rgbToHsl(...br)}` })
      );
    }
    fgPick.addEventListener('input', updCol); bgPick.addEventListener('input', updCol);
    colCard.append(h('div', { class: 'math-row' }, h('label', null, 'Text: ', fgPick), h('label', null, 'Background: ', bgPick)), colOut);
    updCol();

    // 3. HTTP Status Codes & Common Ports
    const httpTbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Code' }), h('th', { text: 'Status' }), h('th', { text: 'Meaning' })));
    HTTP_CODES.forEach(r => httpTbl.append(h('tr', null, r.map(v => h('td', { text: v })))));
    const portTbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Port' }), h('th', { text: 'Service' }), h('th', { text: 'Description' })));
    PORTS.forEach(r => portTbl.append(h('tr', null, r.map(v => h('td', { text: v })))));

    // 4. Printable ASCII Table (32..126)
    const ascCard = h('div', { class: 'card' }, h('h2', { text: 'ASCII Table (32–126, click to copy)' }));
    const aGrid = h('div', { class: 'sym-grid' });
    for (let i = 32; i <= 126; i++) {
      const ch = i === 32 ? 'SPC' : String.fromCharCode(i);
      aGrid.append(h('button', {
        type: 'button', class: 'sym-btn', title: `Dec ${i} · Hex 0x${i.toString(16).toUpperCase()}`,
        onclick: () => copyText(String.fromCharCode(i), `Copied ASCII ${i} (${ch})`)
      }, h('b', { text: ch }), h('span', { text: `${i} · 0x${i.toString(16).toUpperCase()}` })));
    }
    ascCard.append(aGrid);

    page.append(rxCard, colCard,
      h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: 'HTTP Status Codes' }), httpTbl),
      h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: 'Common Network Ports' }), portTbl),
      ascCard
    );
    host.append(page);
  }

  // ---------------------------------------------------------------- 2. SOLAR SYSTEM & EARTH ALMANAC
  // [name, type, distAU, diamKm, gravityMs2, dayHrs, yearDays, moons, avgTempC, summary]
  const BODIES = [
    ['Sun','G-type Star',0,1392700,274.0,609.1,0,0,5500,'Contains 99.86% of the Solar System’s mass; fuses ~600 million tons of hydrogen into helium every second.'],
    ['Mercury','Terrestrial Planet',0.39,4879,3.70,1407.6,88,0,167,'Smallest and innermost planet; extreme temperature swings from −180 °C at night to +430 °C in daylight.'],
    ['Venus','Terrestrial Planet',0.72,12104,8.87,-5832.5,224.7,0,464,'Hottest planet due to a runaway CO₂ greenhouse atmosphere; rotates backwards (retrograde).'],
    ['Earth','Terrestrial Planet',1.00,12742,9.81,23.93,365.25,1,15,'Our home world; 71% liquid water surface, protective magnetic field, and nitrogen-oxygen atmosphere.'],
    ['Moon','Natural Satellite',1.00,3474,1.62,655.7,27.3,0,-20,'Earth’s tidally locked companion; drives ocean tides and stabilizes Earth’s axial tilt.'],
    ['Mars','Terrestrial Planet',1.52,6779,3.71,24.62,687,2,-65,'The Red Planet; home to Olympus Mons (tallest volcano in the Solar System) and Valles Marineris.'],
    ['Jupiter','Gas Giant',5.20,139820,24.79,9.93,4333,95,-110,'Largest planet (more than twice the mass of all other planets combined); famous for the Great Red Spot.'],
    ['Saturn','Gas Giant',9.58,116460,10.44,10.7,10759,146,-140,'Iconic icy ring system spanning 282,000 km wide; mean density is lower than liquid water.'],
    ['Uranus','Ice Giant',19.22,50724,8.69,-17.24,30687,28,-195,'Rotates on its side (~98° axial tilt), causing extreme 42-year-long polar summers and winters.'],
    ['Neptune','Ice Giant',30.05,49244,11.15,16.11,60190,16,-200,'Windiest planet in the Solar System with supersonic methane-tinted storms up to 2,100 km/h.'],
    ['Pluto','Dwarf Planet',39.48,2377,0.62,-153.3,90560,5,-229,'Largest known Kuiper Belt dwarf planet; features the bright nitrogen-ice heart Tombaugh Regio.']
  ];

  let selBody = 'Earth';
  function renderSpace(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Solar System & Earth Almanac' }),
        h('p', { class: 'sub', text: 'Click any world to inspect its orbit, gravity, moons, temperature, and calculate your weight there.' })
      )
    );

    const wIn = h('input', { type: 'number', value: '160', min: 1, style: 'width:90px' });
    const detail = h('div', { class: 'card', style: 'margin:10px 0;padding:14px 16px' });
    const bar = h('div', { class: 'chip-wrap' });

    function drawDetail() {
      const b = BODIES.find(x => x[0] === selBody) || BODIES[3];
      const earthWt = Number(wIn.value) || 160;
      const worldWt = (earthWt * (b[4] / 9.80665)).toFixed(1);
      detail.replaceChildren(
        h('div', { class: 'f-head' }, h('h2', { style: 'margin:0', text: b[0] }), h('span', { class: 'pill', text: b[1] })),
        h('p', { style: 'margin:6px 0', text: b[9] }),
        h('div', { class: 'pt-props' },
          h('div', null, h('span', { class: 'dim', text: 'Distance from Sun' }), h('strong', { text: b[2] ? `${b[2]} AU (${(b[2] * 149.6).toFixed(1)}M km)` : 'Center' })),
          h('div', null, h('span', { class: 'dim', text: 'Diameter' }), h('strong', { text: b[3].toLocaleString() + ' km' })),
          h('div', null, h('span', { class: 'dim', text: 'Surface Gravity' }), h('strong', { text: `${b[4]} m/s² (${(b[4] / 9.80665).toFixed(2)} g)` })),
          h('div', null, h('span', { class: 'dim', text: 'Rotation (Day)' }), h('strong', { text: `${Math.abs(b[5])} hrs${b[5] < 0 ? ' (retrograde)' : ''}` })),
          h('div', null, h('span', { class: 'dim', text: 'Orbit (Year)' }), h('strong', { text: b[6] ? `${b[6].toLocaleString()} Earth days` : '—' })),
          h('div', null, h('span', { class: 'dim', text: 'Known Moons / Temp' }), h('strong', { text: `${b[7]} moons · avg ${b[8]} °C` }))
        ),
        h('div', { class: 'f-res', style: 'margin-top:10px', text: `Weight calculator: ${earthWt} lb on Earth = ${worldWt} lb on ${b[0]}` })
      );
    }

    BODIES.forEach(b => {
      bar.append(h('button', {
        type: 'button', class: 'btn sm' + (b[0] === selBody ? ' pri' : ''), text: b[0],
        onclick: () => { selBody = b[0]; renderSpace(host, ctx); }
      }));
    });
    wIn.addEventListener('input', drawDetail);

    const earthCard = h('div', { class: 'card', style: 'margin-top:12px' },
      h('h2', { text: 'Earth Quick Facts' }),
      h('p', { text: 'Equatorial circumference: 40,075 km (24,901 mi)  ·  Atmosphere: 78.1% N₂, 20.9% O₂, 0.93% Ar, 0.04% CO₂  ·  Surface: 71% water, 29% land  ·  Highest point: Mt. Everest (8,849 m)  ·  Deepest point: Mariana Trench (−10,984 m).' })
    );

    page.append(h('div', { class: 'math-row' }, h('span', { class: 'dim', text: 'Your Earth weight (lb):' }), wIn), bar, detail, earthCard);
    host.append(page);
    drawDetail();
  }

  LC.devref = { renderDevRef, renderSpace, BODIES, HTTP_CODES, PORTS };
})();
