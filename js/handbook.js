/* LibraryCraft Reference Collections:
 * 1. Practical Handbook (Kitchen/Baking, Paper Sizes, Workshop Fractions & AWG, Shoe Sizes)
 * 2. Logical Fallacies & Cognitive Biases Guide
 * 3. World History & Science Timeline
 * 4. Music & Sound Reference (Web Audio Pitch Player, Note Frequencies, Scales/Chords, Tempo BPM)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- 1. PRACTICAL HANDBOOK
  const OVEN = [
    ['250 °F','120 °C','Gas ½','Very slow'],['275 °F','140 °C','Gas 1','Very slow'],
    ['300 °F','150 °C','Gas 2','Slow'],['325 °F','165 °C','Gas 3','Moderately slow'],
    ['350 °F','175 °C','Gas 4','Moderate (standard baking)'],['375 °F','190 °C','Gas 5','Moderately hot'],
    ['400 °F','205 °C','Gas 6','Hot'],['425 °F','220 °C','Gas 7','Hot'],
    ['450 °F','230 °C','Gas 8','Very hot'],['475 °F','245 °C','Gas 9','Very hot']
  ];
  const KITCHEN = [
    ['1 tsp','5 mL','1/3 tbsp'],['1 tbsp','15 mL','3 tsp · 0.5 fl oz'],
    ['1/4 cup','60 mL','4 tbsp · 2 fl oz'],['1/3 cup','80 mL','5 tbsp + 1 tsp'],
    ['1/2 cup','120 mL','8 tbsp · 4 fl oz'],['1 cup','240 mL','16 tbsp · 8 fl oz'],
    ['1 pint (US)','473 mL','2 cups · 16 fl oz'],['1 quart (US)','946 mL','4 cups · 32 fl oz'],
    ['1 gallon (US)','3.785 L','4 quarts · 16 cups'],['1 stick butter','113 g','1/2 cup · 8 tbsp']
  ];
  const PAPER = [
    ['A0','841 × 1189 mm','33.1 × 46.8 in'],['A1','594 × 841 mm','23.4 × 33.1 in'],
    ['A2','420 × 594 mm','16.5 × 23.4 in'],['A3','297 × 420 mm','11.7 × 16.5 in'],
    ['A4','210 × 297 mm','8.27 × 11.69 in'],['A5','148 × 210 mm','5.83 × 8.27 in'],
    ['A6','105 × 148 mm','4.13 × 5.83 in'],['US Letter','215.9 × 279.4 mm','8.5 × 11.0 in'],
    ['US Legal','215.9 × 355.6 mm','8.5 × 14.0 in'],['US Tabloid','279.4 × 431.8 mm','11.0 × 17.0 in']
  ];
  const FRACTIONS = [
    ['1/16"','0.0625"','1.59 mm'],['1/8"','0.1250"','3.18 mm'],['3/16"','0.1875"','4.76 mm'],
    ['1/4"','0.2500"','6.35 mm'],['5/16"','0.3125"','7.94 mm'],['3/8"','0.3750"','9.53 mm'],
    ['7/16"','0.4375"','11.11 mm'],['1/2"','0.5000"','12.70 mm'],['9/16"','0.5625"','14.29 mm'],
    ['5/8"','0.6250"','15.88 mm'],['11/16"','0.6875"','17.46 mm'],['3/4"','0.7500"','19.05 mm'],
    ['13/16"','0.8125"','20.64 mm'],['7/8"','0.8750"','22.23 mm'],['15/16"','0.9375"','23.81 mm'],
    ['1"','1.0000"','25.40 mm']
  ];
  const AWG = [
    ['AWG 10','2.588 mm','30 A (dryers, heavy)'],['AWG 12','2.053 mm','20 A (kitchen/outlets)'],
    ['AWG 14','1.628 mm','15 A (lighting/rooms)'],['AWG 16','1.291 mm','10–13 A (extension cords)'],
    ['AWG 18','1.024 mm','7–10 A (lamps, low-volt)'],['AWG 20','0.812 mm','5 A (electronics)'],
    ['AWG 22','0.644 mm','3 A (breadboard/hooks)'],['AWG 24','0.511 mm','2 A (Ethernet Cat5e/6)']
  ];
  const SHOES = [
    ['US Men 7','US Women 8.5','UK 6','EU 39–40','25.0 cm'],
    ['US Men 8','US Women 9.5','UK 7','EU 41','26.0 cm'],
    ['US Men 9','US Women 10.5','UK 8','EU 42–43','27.0 cm'],
    ['US Men 10','US Women 11.5','UK 9','EU 43–44','28.0 cm'],
    ['US Men 11','US Women 12.5','UK 10','EU 44–45','29.0 cm'],
    ['US Men 12','US Women 13.5','UK 11','EU 46','30.0 cm']
  ];

  function renderHandbook(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Practical Handbook (Kitchen, Paper, Workshop & Sizes)' }),
        h('p', { class: 'sub', text: 'Everyday reference charts for baking, printing, hardware fractions, wire gauges, and shoe sizes.' })
      )
    );
    const mkTbl = (title, cols, rows) => {
      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, cols.map(c => h('th', { text: c }))));
      rows.forEach(r => tbl.append(h('tr', null, r.map(v => h('td', { text: v })))));
      return h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: title }), tbl);
    };
    page.append(
      mkTbl('Kitchen & Baking Equivalents', ['Measure', 'Metric', 'Equivalent'], KITCHEN),
      mkTbl('Oven Temperatures (°F · °C · Gas Mark)', ['Fahrenheit', 'Celsius', 'Gas Mark', 'Description'], OVEN),
      mkTbl('Paper & Print Sizes', ['Format', 'Millimeters', 'Inches'], PAPER),
      mkTbl('Workshop Fraction Inch ↔ Decimal ↔ mm', ['Fraction', 'Decimal', 'Millimeters'], FRACTIONS),
      mkTbl('American Wire Gauge (AWG)', ['Gauge', 'Diameter', 'Typical Max Current / Use'], AWG),
      mkTbl('Shoe Size Chart (US · UK · EU)', ['US Men', 'US Women', 'UK', 'EU', 'Foot Length'], SHOES)
    );
    host.append(page);
  }

  // ---------------------------------------------------------------- 2. LOGICAL FALLACIES & BIASES
  const FALLACIES = [
    ['Ad Hominem','Logical Fallacy','Attacking the person making an argument instead of addressing the argument itself.','“You can’t trust his math; he’s always late to meetings.”'],
    ['Straw Man','Logical Fallacy','Distorting or exaggerating an opponent’s position to make it easier to knock down.','“You want better bike lanes? So you want to ban all cars!”'],
    ['False Dilemma','Logical Fallacy','Presenting only two extreme options when reasonable middle ground or other choices exist.','“Either we spend the entire budget today or the project fails.”'],
    ['Slippery Slope','Logical Fallacy','Claiming a small first step will inevitably trigger a chain of extreme negative events without evidence.','“If we allow remote Fridays, soon nobody will work at all.”'],
    ['Appeal to Authority','Logical Fallacy','Claiming something is true solely because an authority figure said so—especially outside their field.','“A famous actor endorsed this supplement, so it must work.”'],
    ['Bandwagon (Ad Populum)','Logical Fallacy','Assuming something is true or good simply because many people believe or do it.','“Millions downloaded it, so it must be the most accurate tool.”'],
    ['Post Hoc Ergo Propter Hoc','Logical Fallacy','Assuming that because event B happened after event A, A must have caused B.','“I washed my car and then it rained, so washing cars causes rain.”'],
    ['Circular Reasoning','Logical Fallacy','Using the conclusion of an argument as one of its own premises.','“This rule is right because the rulebook says it is right.”'],
    ['Hasty Generalization','Logical Fallacy','Drawing a broad conclusion from a tiny or unrepresentative sample.','“Two phones from that brand froze, so every product they make is junk.”'],
    ['Red Herring','Logical Fallacy','Introducing an irrelevant topic to divert attention away from the original issue.','“Why worry about the bug when our new logo looks amazing?”'],
    ['Tu Quoque','Logical Fallacy','Dismissing a criticism by pointing out the critic’s own hypocrisy rather than answering the claim.','“You tell me not to speed, yet you got a ticket last year.”'],
    ['No True Scotsman','Logical Fallacy','Protecting a generalization by arbitrarily redefining the group to exclude counterexamples.','“No real programmer uses a GUI.”'],
    ['Confirmation Bias','Cognitive Bias','Seeking out, favoring, and remembering information that confirms what you already believe.','Reading only reviews that praise a purchase you already decided on.'],
    ['Sunk Cost Fallacy','Cognitive Bias','Continuing an investment or failing project because of time/money already spent rather than future value.','Staying in a bad movie just because you already paid for the ticket.'],
    ['Survivorship Bias','Cognitive Bias','Focusing only on visible winners/survivors while overlooking the many silent failures.','Studying only hit startups while ignoring thousands that used the same strategy and failed.'],
    ['Anchoring Effect','Cognitive Bias','Relying too heavily on the first number or piece of information offered when making decisions.','A “$200 marked down to $99” tag makes $99 feel cheap regardless of true value.'],
    ['Availability Heuristic','Cognitive Bias','Judging how likely something is by how easily dramatic examples come to mind.','Fearing plane crashes more than car accidents because plane crashes make headlines.'],
    ['Dunning–Kruger Effect','Cognitive Bias','Beginners overestimating their competence while experts often underestimate how rare their skill is.','Feeling like an expert after one tutorial, then realizing how deep the field is later.'],
    ['Hindsight Bias','Cognitive Bias','Believing after an event happens that you “knew it all along” and that it was predictable.','Claiming a surprise market crash was “obviously going to happen.”'],
    ['Fundamental Attribution Error','Cognitive Bias','Blaming others’ mistakes on their character while blaming our own mistakes on circumstances.','“He cut me off because he’s rude; I cut him off because I’m running late.”']
  ];

  function renderFallacies(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Logical Fallacies & Cognitive Biases' }),
        h('p', { class: 'sub', text: 'Spotting flawed arguments and everyday thinking traps in articles, debates, and research.' })
      )
    );
    let kind = 'All';
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Search fallacies or biases (e.g. straw, sunk cost, authority)…' });
    const kSel = h('select', { onchange: () => { kind = kSel.value; draw(); } }, ['All', 'Logical Fallacy', 'Cognitive Bias'].map(k => h('option', { value: k, text: k })));
    const listBox = h('div', { class: 'ref-list' });
    function draw() {
      listBox.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      FALLACIES.filter(r => (kind === 'All' || r[1] === kind) && (!q || r.join(' ').toLowerCase().includes(q))).forEach(([name, k, desc, ex]) => {
        listBox.append(h('div', { class: 'card cf-card' },
          h('div', { class: 'f-head' }, h('strong', { text: name }), h('span', { class: 'pill', text: k })),
          h('p', { text: desc }),
          h('p', { class: 'dim', style: 'font-style:italic;margin-top:4px', text: 'Example: ' + ex })
        ));
      });
    }
    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn, kSel), listBox);
    host.append(page);
    draw();
  }

  // ---------------------------------------------------------------- 3. WORLD HISTORY & SCIENCE TIMELINE
  const TIMELINE = [
    ['~3200 BCE','World','Cuneiform writing develops in Sumer (Mesopotamia).'],
    ['~2560 BCE','World','Great Pyramid of Giza completed in Egypt.'],
    ['~300 BCE','Math','Euclid writes the Elements, foundation of geometry and axiomatic proofs.'],
    ['~250 BCE','Math','Archimedes approximates π and establishes principles of buoyancy and levers.'],
    ['~105 CE','World','Papermaking standardized in Han Dynasty China by Cai Lun.'],
    ['~820 CE','Math','Al-Khwarizmi publishes Al-Jabr, establishing algebra as an independent discipline.'],
    ['~1440','World','Johannes Gutenberg develops movable-type printing press in Europe.'],
    ['1543','Science','Nicolaus Copernicus publishes heliocentric model of the Solar System.'],
    ['1609','Science','Galileo Galilei observes Jupiter’s moons with a telescope; Kepler publishes laws of planetary motion.'],
    ['1687','Science','Isaac Newton publishes Principia Mathematica (laws of motion and universal gravitation).'],
    ['1776','World','United States Declaration of Independence; Adam Smith publishes The Wealth of Nations.'],
    ['1837','Computing','Charles Babbage designs the Analytical Engine; Ada Lovelace writes the first algorithm (1843).'],
    ['1859','Science','Charles Darwin publishes On the Origin of Species.'],
    ['1869','Science','Dmitri Mendeleev publishes the first Periodic Table of Elements.'],
    ['1876','World','Alexander Graham Bell patents the telephone.'],
    ['1903','World','Wright brothers achieve powered, controlled airplane flight at Kitty Hawk.'],
    ['1905','Science','Albert Einstein’s miracle year: Special Relativity (E = mc²) and photoelectric effect.'],
    ['1928','Science','Alexander Fleming discovers penicillin.'],
    ['1936','Computing','Alan Turing defines the Turing Machine, formalizing computation.'],
    ['1945','Computing','ENIAC completed — first programmable, electronic, general-purpose digital computer.'],
    ['1947','Computing','Invention of the transistor at Bell Labs sparks the modern electronics era.'],
    ['1953','Science','Structure of DNA double helix determined (Franklin, Watson, Crick).'],
    ['1964','Computing','Dartmouth BASIC created by John Kemeny and Thomas Kurtz.'],
    ['1969','World','Apollo 11 lands humans on the Moon; first ARPANET message sent.'],
    ['1975','Computing','Altair 8800 launches the personal computer era; Microsoft writes Altair BASIC.'],
    ['1989','Computing','Tim Berners-Lee invents the World Wide Web at CERN.'],
    ['1991','Computing','Visual Basic 1.0 and Linux 0.01 released.'],
    ['2003','Science','Human Genome Project completed.'],
    ['2012','Science','Higgs boson confirmed at CERN’s Large Hadron Collider.'],
    ['2015','Science','LIGO detects gravitational waves from merging black holes.'],
    ['2021','Science','James Webb Space Telescope launches to observe the early universe.'],
    ['2024','Math','52nd Mersenne prime (2^136,279,841 − 1) discovered with 41 million digits.']
  ];

  function renderTimeline(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'World History, Science & Computing Timeline' }),
        h('p', { class: 'sub', text: 'Key milestones in mathematics, science, computing, and human history.' })
      )
    );
    let cat = 'All';
    const qIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Filter timeline (e.g. BASIC, Newton, DNA, 1969)…' });
    const cSel = h('select', { onchange: () => { cat = cSel.value; draw(); } }, ['All', 'Math', 'Science', 'Computing', 'World'].map(c => h('option', { value: c, text: c })));
    const tbl = h('table', { class: 'sweep-tbl' });
    function draw() {
      const q = qIn.value.trim().toLowerCase();
      tbl.replaceChildren(h('tr', null, h('th', { text: 'Date' }), h('th', { text: 'Field' }), h('th', { text: 'Milestone' })));
      TIMELINE.filter(r => (cat === 'All' || r[1] === cat) && (!q || r.join(' ').toLowerCase().includes(q))).forEach(([yr, f, ev]) => {
        tbl.append(h('tr', null, h('td', { style: 'white-space:nowrap;font-weight:700', text: yr }), h('td', null, h('span', { class: 'pill', text: f })), h('td', { style: 'font-family:inherit', text: ev })));
      });
    }
    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn, cSel), h('div', { class: 'card' }, tbl));
    host.append(page);
    draw();
  }

  // ---------------------------------------------------------------- 4. MUSIC & SOUND REFERENCE
  const NOTES = [
    ['C4 (Middle C)', 261.63], ['C#4 / Db4', 277.18], ['D4', 293.66], ['D#4 / Eb4', 311.13],
    ['E4', 329.63], ['F4', 349.23], ['F#4 / Gb4', 369.99], ['G4', 392.00],
    ['G#4 / Ab4', 415.30], ['A4 (Concert A)', 440.00], ['A#4 / Bb4', 466.16], ['B4', 493.88], ['C5', 523.25]
  ];
  const CHORDS = [
    ['Major triad', '1 – 3 – 5 (0, 4, 7 semitones)', 'C – E – G'],
    ['Minor triad', '1 – ♭3 – 5 (0, 3, 7 semitones)', 'C – E♭ – G'],
    ['Dominant 7th', '1 – 3 – 5 – ♭7 (0, 4, 7, 10)', 'C – E – G – B♭'],
    ['Major 7th', '1 – 3 – 5 – 7 (0, 4, 7, 11)', 'C – E – G – B'],
    ['Minor 7th', '1 – ♭3 – 5 – ♭7 (0, 3, 7, 10)', 'C – E♭ – G – B♭'],
    ['Diminished', '1 – ♭3 – ♭5 (0, 3, 6)', 'C – E♭ – G♭'],
    ['Major Scale', 'W – W – H – W – W – W – H', 'C D E F G A B C'],
    ['Natural Minor', 'W – H – W – W – H – W – W', 'A B C D E F G A'],
    ['Pentatonic Major', '1 – 2 – 3 – 5 – 6', 'C D E G A']
  ];
  const TEMPOS = [
    ['Largo','40–60 BPM','Very slow and broad'],['Adagio','66–76 BPM','Slow and stately'],
    ['Andante','76–108 BPM','Walking pace'],['Moderato','108–120 BPM','Moderate speed'],
    ['Allegro','120–156 BPM','Fast, bright, lively'],['Vivace','156–176 BPM','Lively and fast'],
    ['Presto','168–200 BPM','Extremely fast']
  ];

  let audioCtx = null;
  function playTone(hz, wave) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!audioCtx) audioCtx = new Ctx();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = wave || 'sine';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.55);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + 0.56);
    } catch (e) {}
  }

  function renderMusic(host, ctx) {
    const { h } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Music & Sound Reference' }),
        h('p', { class: 'sub', text: 'Tap any note to hear its pitch (A4 = 440 Hz), plus chord/scale formulas and tempo markings.' })
      )
    );

    let wave = 'sine';
    const wSel = h('select', { onchange: () => { wave = wSel.value; } }, ['sine', 'triangle', 'square', 'sawtooth'].map(w => h('option', { value: w, text: 'Wave: ' + w })));
    const hzIn = h('input', { type: 'number', value: '440', min: 20, max: 4000, style: 'width:110px' });
    const pCard = h('div', { class: 'card', style: 'margin-bottom:12px' },
      h('h2', { text: 'Interactive Pitch / Tone Player (C4 – C5)' }),
      h('div', { class: 'math-row' }, wSel, h('span', { class: 'dim', text: 'Custom Hz:' }), hzIn, h('button', { type: 'button', class: 'btn pri sm', text: '▶ Play Hz', onclick: () => playTone(Number(hzIn.value) || 440, wave) }))
    );
    const kWrap = h('div', { class: 'chip-wrap', style: 'margin-top:8px' });
    NOTES.forEach(([nm, hz]) => {
      kWrap.append(h('button', { type: 'button', class: 'chip', text: `${nm} (${hz} Hz)`, onclick: () => { hzIn.value = String(hz); playTone(hz, wave); } }));
    });
    pCard.append(kWrap);

    const cTbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Chord / Scale' }), h('th', { text: 'Formula' }), h('th', { text: 'Example' })));
    CHORDS.forEach(r => cTbl.append(h('tr', null, r.map(v => h('td', { text: v })))));

    const tTbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Tempo' }), h('th', { text: 'BPM' }), h('th', { text: 'Feel' })));
    TEMPOS.forEach(r => tTbl.append(h('tr', null, r.map(v => h('td', { text: v })))));

    page.append(pCard, h('div', { class: 'card', style: 'margin-bottom:12px' }, h('h2', { text: 'Chords & Scales' }), cTbl), h('div', { class: 'card' }, h('h2', { text: 'Tempo Markings (BPM)' }), tTbl));
    host.append(page);
  }

  LC.handbook = { renderHandbook, renderFallacies, renderTimeline, renderMusic, FALLACIES, TIMELINE };
})();
