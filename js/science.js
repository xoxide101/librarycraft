/* LibraryCraft Science & Number Reference Suite:
 * 1. Complete 118-Element Interactive Periodic Table (click any element for full properties, electron config, shells, uses)
 * 2. Validated Pi Explorer (100,000 Chudnovsky-verified digits, search, landmarks, frequency, world-record timeline)
 * 3. Complete Prime Number Explorer (fast sieve up to 10,000,000 / 664,579 primes, nth prime, Twin/Sophie/Palindromic/Mersenne 52, BigInt Miller-Rabin tester)
 */
(function () {
  'use strict';
  const LC = (window.LC = window.LC || {});

  // ---------------------------------------------------------------- 1. PERIODIC TABLE (ALL 118 IUPAC ELEMENTS)
  // Format: [z, sym, name, mass, cat, period, group, phase, en, mpC, bpC, density, year, summary]
  // cat: ak=Alkali, ae=Alkaline earth, tr=Transition, pt=Post-transition, mt=Metalloid, nm=Nonmetal, ng=Noble gas, la=Lanthanide, ac=Actinide
  const CAT_INFO = {
    ak: ['Alkali metal', '#e57373'],
    ae: ['Alkaline earth metal', '#ffb74d'],
    tr: ['Transition metal', '#64b5f6'],
    pt: ['Post-transition metal', '#81c784'],
    mt: ['Metalloid', '#4db6ac'],
    nm: ['Reactive nonmetal', '#ffd54f'],
    ng: ['Noble gas', '#ba68c8'],
    la: ['Lanthanide', '#f06292'],
    ac: ['Actinide', '#ff8a65']
  };

  const EL_DATA = [
    [1,'H','Hydrogen',1.008,'nm',1,1,'Gas',2.20,-259.16,-252.87,0.0000899,1766,'Lightest and most abundant element in the universe; fuels stars, water, and clean fuel cells.'],
    [2,'He','Helium',4.0026,'ng',1,18,'Gas',null,-272.2,-268.93,0.0001785,1868,'Inert noble gas with the lowest boiling point; used in cryogenics, MRI magnets, and balloons.'],
    [3,'Li','Lithium',6.94,'ak',2,1,'Solid',0.98,180.5,1342,0.534,1817,'Lightest metal; powers rechargeable lithium-ion batteries and lightweight aerospace alloys.'],
    [4,'Be','Beryllium',9.0122,'ae',2,2,'Solid',1.57,1287,2470,1.85,1798,'Stiff, lightweight metal transparent to X-rays; used in aerospace and X-ray windows.'],
    [5,'B','Boron',10.81,'mt',2,13,'Solid',2.04,2076,3927,2.34,1808,'Hard metalloid essential to borosilicate glass (Pyrex), fiberglass, and semiconductors.'],
    [6,'C','Carbon',12.011,'nm',2,14,'Solid',2.55,3550,4027,2.267,null,'Backbone of all organic life; forms diamond, graphite, graphene, and carbon fiber.'],
    [7,'N','Nitrogen',14.007,'nm',2,15,'Gas',3.04,-210.0,-195.79,0.001251,1772,'Makes up 78% of Earth’s atmosphere; vital for fertilizers, proteins, and liquid cooling.'],
    [8,'O','Oxygen',15.999,'nm',2,16,'Gas',3.44,-218.79,-182.96,0.001429,1774,'Makes up 21% of air and nearly half of Earth’s crust; essential for respiration and combustion.'],
    [9,'F','Fluorine',18.998,'nm',2,17,'Gas',3.98,-219.67,-188.11,0.001696,1886,'Most electronegative and reactive element; used in PTFE (Teflon) and dental fluoride.'],
    [10,'Ne','Neon',20.180,'ng',2,18,'Gas',null,-248.59,-246.05,0.000900,1898,'Noble gas famous for bright red-orange glow in high-voltage discharge signs and lasers.'],
    [11,'Na','Sodium',22.990,'ak',3,1,'Solid',0.93,97.79,882.9,0.968,1807,'Soft reactive alkali metal; forms table salt (NaCl), baking soda, and street lamps.'],
    [12,'Mg','Magnesium',24.305,'ae',3,2,'Solid',1.31,650,1091,1.738,1755,'Lightweight structural metal at the center of chlorophyll; burns with a brilliant white flame.'],
    [13,'Al','Aluminium',26.982,'pt',3,13,'Solid',1.61,660.32,2470,2.70,1825,'Most abundant crustal metal; lightweight, corrosion-resistant, used in aircraft, cans, and wiring.'],
    [14,'Si','Silicon',28.085,'mt',3,14,'Solid',1.90,1414,3265,2.329,1824,'Foundation of modern microchips, solar cells, glass, and silicate rocks.'],
    [15,'P','Phosphorus',30.974,'nm',3,15,'Solid',2.19,44.15,280.5,1.823,1669,'Essential to DNA, ATP energy transfer, fertilizers, and safety matches.'],
    [16,'S','Sulfur',32.06,'nm',3,16,'Solid',2.58,115.21,444.6,2.07,null,'Bright yellow nonmetal used in sulfuric acid, vulcanized rubber, and gunpowder.'],
    [17,'Cl','Chlorine',35.45,'nm',3,17,'Gas',3.16,-101.5,-34.04,0.003214,1774,'Greenish-yellow halogen used to purify drinking water and manufacture PVC plastics.'],
    [18,'Ar','Argon',39.948,'ng',3,18,'Gas',null,-189.34,-185.85,0.001784,1894,'Third most common atmospheric gas (~0.93%); used as inert shielding in welding and bulbs.'],
    [19,'K','Potassium',39.098,'ak',4,1,'Solid',0.82,63.5,759,0.89,1807,'Vital electrolyte for nerve signals and plant growth; reacts vigorously with water.'],
    [20,'Ca','Calcium',40.078,'ae',4,2,'Solid',1.00,842,1484,1.55,1808,'Essential for bones, teeth, limestone, marble, and Portland cement.'],
    [21,'Sc','Scandium',44.956,'tr',4,3,'Solid',1.36,1541,2836,2.985,1879,'Silvery transition metal used in high-strength aluminum aerospace and sports alloys.'],
    [22,'Ti','Titanium',47.867,'tr',4,4,'Solid',1.54,1668,3287,4.506,1791,'Strong, lightweight, corrosion-proof metal used in jets, implants, and white pigment (TiO₂).'],
    [23,'V','Vanadium',50.942,'tr',4,5,'Solid',1.63,1910,3407,6.11,1801,'Hardens high-strength tool steel and powers grid-scale vanadium redox flow batteries.'],
    [24,'Cr','Chromium',51.996,'tr',4,6,'Solid',1.66,1907,2671,7.19,1797,'Lustrous hard metal that makes stainless steel corrosion-resistant and gives rubies red color.'],
    [25,'Mn','Manganese',54.938,'tr',4,7,'Solid',1.55,1246,2061,7.21,1774,'Essential additive in almost all steelmaking and alkaline/EV battery cathodes.'],
    [26,'Fe','Iron',55.845,'tr',4,8,'Solid',1.83,1538,2862,7.874,null,'Backbone of steel and Earth’s core; carries oxygen in blood via hemoglobin.'],
    [27,'Co','Cobalt',58.933,'tr',4,9,'Solid',1.88,1495,2927,8.90,1735,'Magnetic metal used in superalloys, lithium-ion batteries, and deep cobalt-blue pigments.'],
    [28,'Ni','Nickel',58.693,'tr',4,10,'Solid',1.91,1455,2730,8.908,1751,'Corrosion-resistant metal used in stainless steel, coins, magnets, and rechargeable batteries.'],
    [29,'Cu','Copper',63.546,'tr',4,11,'Solid',1.90,1084.62,2562,8.96,null,'Reddish metal with superb electrical and thermal conductivity; forms bronze and brass.'],
    [30,'Zn','Zinc',65.38,'tr',4,12,'Solid',1.65,419.53,907,7.14,null,'Galvanizes steel against rust, forms brass with copper, and is an essential dietary mineral.'],
    [31,'Ga','Gallium',69.723,'pt',4,13,'Solid',1.81,29.76,2400,5.91,1875,'Melts right in your hand (29.8 °C); key to LEDs and high-speed GaAs/GaN semiconductors.'],
    [32,'Ge','Germanium',72.630,'mt',4,14,'Solid',2.01,938.25,2833,5.323,1886,'Early transistor semiconductor; now vital in fiber optics and infrared thermal lenses.'],
    [33,'As','Arsenic',74.922,'mt',4,15,'Solid',2.18,817,614,5.727,null,'Metalloid used in GaAs high-frequency chips and specialized alloys; historically known poison.'],
    [34,'Se','Selenium',78.971,'nm',4,16,'Solid',2.55,221,685,4.81,1817,'Photoconductive nonmetal used in glassmaking, solar cells, and trace human nutrition.'],
    [35,'Br','Bromine',79.904,'nm',4,17,'Liquid',2.96,-7.2,58.8,3.1028,1826,'One of only two elements liquid at room temperature; dark red halogen used in flame retardants.'],
    [36,'Kr','Krypton',83.798,'ng',4,18,'Gas',3.00,-157.37,-153.42,0.003749,1898,'Noble gas used in high-speed camera flashes, lasers, and insulated window glazing.'],
    [37,'Rb','Rubidium',85.468,'ak',5,1,'Solid',0.82,39.30,688,1.532,1861,'Soft alkali metal used in ultra-precise rubidium atomic clocks and GPS synchronization.'],
    [38,'Sr','Strontium',87.62,'ae',5,2,'Solid',0.95,777,1377,2.64,1790,'Gives fireworks their brilliant crimson red color; also used in optical lattice atomic clocks.'],
    [39,'Y','Yttrium',88.906,'tr',5,3,'Solid',1.22,1526,2930,4.472,1794,'Rare-earth metal used in YAG lasers, white LED phosphors, and YBCO superconductors.'],
    [40,'Zr','Zirconium',91.224,'tr',5,4,'Solid',1.33,1855,4377,6.52,1789,'Highly heat- and corrosion-resistant; used in nuclear fuel cladding and cubic zirconia gems.'],
    [41,'Nb','Niobium',92.906,'tr',5,5,'Solid',1.60,2477,4744,8.57,1801,'Superconducting wire in MRI scanners and particle accelerators, plus high-strength pipeline steel.'],
    [42,'Mo','Molybdenum',95.95,'tr',5,6,'Solid',2.16,2623,4639,10.28,1778,'Very high melting point; strengthens steel alloys and serves as a dry lubricant (MoS₂).'],
    [43,'Tc','Technetium',98,'tr',5,7,'Solid',1.90,2157,4265,11.0,1937,'Lightest purely radioactive element; Tc-99m is the workhorse of nuclear medical imaging.'],
    [44,'Ru','Ruthenium',101.07,'tr',5,8,'Solid',2.20,2334,4150,12.45,1844,'Platinum-group metal used in wear-resistant electrical contacts and chemical catalysts.'],
    [45,'Rh','Rhodium',102.91,'tr',5,9,'Solid',2.28,1964,3695,12.41,1803,'Ultra-rare, reflective platinum-group metal essential for automotive catalytic converters.'],
    [46,'Pd','Palladium',106.42,'tr',5,10,'Solid',2.20,1554.9,2963,12.023,1803,'Absorbs 900× its volume in hydrogen; widely used in catalytic converters and electronics.'],
    [47,'Ag','Silver',107.87,'tr',5,11,'Solid',1.93,961.78,2162,10.49,null,'Highest electrical and thermal conductivity of any element; used in solar panels and jewelry.'],
    [48,'Cd','Cadmium',112.41,'tr',5,12,'Solid',1.69,321.07,767,8.65,1817,'Soft bluish metal used in CdTe solar panels, pigments, and nuclear control rods.'],
    [49,'In','Indium',114.82,'pt',5,13,'Solid',1.78,156.60,2072,7.31,1863,'Soft silvery metal essential for transparent touchscreen coatings (indium tin oxide, ITO).'],
    [50,'Sn','Tin',118.71,'pt',5,14,'Solid',1.96,231.93,2602,7.265,null,'Malleable metal used in lead-free electronics solder, bronze, and food-can plating.'],
    [51,'Sb','Antimony',121.76,'mt',5,15,'Solid',2.05,630.63,1635,6.697,null,'Metalloid used in flame-retardant textiles, lead-acid batteries, and infrared detectors.'],
    [52,'Te','Tellurium',127.60,'mt',5,16,'Solid',2.10,449.51,988,6.24,1782,'Rare metalloid used in CdTe thin-film solar panels and thermoelectric coolers.'],
    [53,'I','Iodine',126.90,'nm',5,17,'Solid',2.66,113.7,184.3,4.933,1811,'Violet-black halogen vital for thyroid hormones, antiseptics, and LCD polarizers.'],
    [54,'Xe','Xenon',131.29,'ng',5,18,'Gas',2.60,-111.75,-108.1,0.005894,1898,'Heavy noble gas powering spacecraft ion thrusters, cinema arc lamps, and anesthesia.'],
    [55,'Cs','Cesium',132.91,'ak',6,1,'Solid',0.79,28.5,671,1.93,1860,'Defines the SI second via cesium-133 atomic clocks; golden metal that melts near room temp.'],
    [56,'Ba','Barium',137.33,'ae',6,2,'Solid',0.89,727,1845,3.51,1808,'Dense alkaline earth metal used in medical X-ray contrast meals and green fireworks.'],
    [57,'La','Lanthanum',138.91,'la',6,3,'Solid',1.10,920,3464,6.162,1839,'First lanthanide; used in high-index camera lenses and hybrid vehicle NiMH batteries.'],
    [58,'Ce','Cerium',140.12,'la',6,3,'Solid',1.12,795,3443,6.77,1803,'Most abundant rare-earth element; sparks in lighter flints and polishes precision glass.'],
    [59,'Pr','Praseodymium',140.91,'la',6,3,'Solid',1.13,935,3520,6.77,1885,'Strengthens aircraft engine magnets and tints welder’s protective goggles.'],
    [60,'Nd','Neodymium',144.24,'la',6,3,'Solid',1.14,1024,3074,7.01,1885,'Key ingredient in the world’s strongest permanent magnets (NdFeB) for motors and speakers.'],
    [61,'Pm','Promethium',145,'la',6,3,'Solid',1.13,1042,3000,7.26,1945,'Radioactive lanthanide used in miniature nuclear batteries and luminous paint.'],
    [62,'Sm','Samarium',150.36,'la',6,3,'Solid',1.17,1072,1900,7.52,1879,'Forms high-temperature SmCo permanent magnets and absorbs neutrons in reactors.'],
    [63,'Eu','Europium',151.96,'la',6,3,'Solid',1.20,826,1529,5.244,1901,'Produces bright red and blue phosphors in LEDs and anti-counterfeit euro banknotes.'],
    [64,'Gd','Gadolinium',157.25,'la',6,3,'Solid',1.20,1312,3273,7.90,1880,'Strongly paramagnetic; widely used as an intravenous MRI contrast agent.'],
    [65,'Tb','Terbium',158.93,'la',6,3,'Solid',1.20,1356,3123,8.23,1843,'Produces vivid green phosphors and magnetostrictive alloys (Terfenol-D).'],
    [66,'Dy','Dysprosium',162.50,'la',6,3,'Solid',1.22,1407,2562,8.54,1886,'Added to EV motor magnets so they keep their magnetism at high temperatures.'],
    [67,'Ho','Holmium',164.93,'la',6,3,'Solid',1.23,1461,2600,8.79,1878,'Has the highest magnetic strength of any natural element; used in medical lasers.'],
    [68,'Er','Erbium',167.26,'la',6,3,'Solid',1.24,1529,2868,9.066,1843,'Amplifies light signals inside long-distance undersea fiber-optic internet cables.'],
    [69,'Tm','Thulium',168.93,'la',6,3,'Solid',1.25,1545,1950,9.32,1879,'Rarest non-radioactive rare-earth metal; used in portable X-ray and surgical lasers.'],
    [70,'Yb','Ytterbium',173.05,'la',6,3,'Solid',1.10,824,1196,6.90,1878,'Used in high-power fiber lasers and ultra-accurate optical atomic clocks.'],
    [71,'Lu','Lutetium',174.97,'la',6,3,'Solid',1.27,1652,3402,9.841,1907,'Densest and hardest lanthanide; used in PET scan detectors and cancer radiotherapy.'],
    [72,'Hf','Hafnium',178.49,'tr',6,4,'Solid',1.30,2233,4603,13.31,1923,'Crucial high-k gate insulator in modern CPUs and nuclear submarine control rods.'],
    [73,'Ta','Tantalum',180.95,'tr',6,5,'Solid',1.50,3017,5458,16.69,1802,'Ultra-corrosion-resistant metal used in tiny smartphone capacitors and surgical implants.'],
    [74,'W','Tungsten',183.84,'tr',6,6,'Solid',2.36,3422,5930,19.25,1783,'Highest melting point of all metals (3,422 °C); used in filaments and carbide cutting tools.'],
    [75,'Re','Rhenium',186.21,'tr',6,7,'Solid',1.90,3186,5596,21.02,1925,'Rare superalloy metal enabling single-crystal jet turbine blades to withstand extreme heat.'],
    [76,'Os','Osmium',190.23,'tr',6,8,'Solid',2.20,3033,5012,22.59,1803,'Densest naturally occurring element on Earth (22.59 g/cm³); used in ultra-hard alloys.'],
    [77,'Ir','Iridium',192.22,'tr',6,9,'Solid',2.20,2446,4428,22.56,1803,'Most corrosion-resistant metal; enriched in the K-Pg asteroid impact clay layer.'],
    [78,'Pt','Platinum',195.08,'tr',6,10,'Solid',2.28,1768.3,3825,21.45,1735,'Precious catalytic metal used in fuel cells, catalytic converters, labware, and jewelry.'],
    [79,'Au','Gold',196.97,'tr',6,11,'Solid',2.54,1064.18,2970,19.30,null,'Malleable, non-tarnishing noble metal used in electronics contacts, satellites, and finance.'],
    [80,'Hg','Mercury',200.59,'tr',6,12,'Liquid',2.00,-38.83,356.73,13.534,null,'Only metal liquid at room temperature ("quicksilver"); historically used in thermometers.'],
    [81,'Tl','Thallium',204.38,'pt',6,13,'Solid',1.62,304,1473,11.85,1861,'Soft heavy metal used in infrared optics and cardiac stress-test imaging; highly toxic.'],
    [82,'Pb','Lead',207.2,'pt',6,14,'Solid',2.33,327.46,1749,11.34,null,'Dense, soft metal used for radiation shielding and automotive lead-acid batteries.'],
    [83,'Bi','Bismuth',208.98,'pt',6,15,'Solid',2.02,271.5,1564,9.78,1753,'Forms iridescent hopper crystals; non-toxic heavy metal in Pepto-Bismol and low-melt alloys.'],
    [84,'Po','Polonium',209,'pt',6,16,'Solid',2.00,254,962,9.196,1898,'Intensely radioactive element discovered by Marie and Pierre Curie; used in antistatic brushes.'],
    [85,'At','Astatine',210,'mt',6,17,'Solid',2.20,302,337,6.35,1940,'Rarest naturally occurring element in Earth’s crust; studied for targeted alpha-therapy.'],
    [86,'Rn','Radon',222,'ng',6,18,'Gas',2.20,-71,-61.7,0.00973,1900,'Colorless radioactive noble gas produced by natural radium decay in rocks and soil.'],
    [87,'Fr','Francium',223,'ak',7,1,'Solid',0.70,27,677,2.48,1939,'Extremely radioactive alkali metal with a 22-minute half-life; last natural element discovered.'],
    [88,'Ra','Radium',226,'ae',7,2,'Solid',0.90,700,1737,5.5,1898,'Glows faint blue in the dark due to radioactivity; isolated by Marie and Pierre Curie.'],
    [89,'Ac','Actinium',227,'ac',7,3,'Solid',1.10,1050,3198,10.07,1899,'First actinide; strong alpha-emitter studied for targeted cancer therapy.'],
    [90,'Th','Thorium',232.04,'ac',7,3,'Solid',1.30,1750,4788,11.72,1828,'Weakly radioactive metal; candidate fuel for next-generation molten-salt nuclear reactors.'],
    [91,'Pa','Protactinium',231.04,'ac',7,3,'Solid',1.50,1568,4027,15.37,1913,'Scarce, dense radioactive actinide used in radiometric dating of marine sediments.'],
    [92,'U','Uranium',238.03,'ac',7,3,'Solid',1.38,1132.2,4131,19.1,1789,'Primary fuel for nuclear power reactors; U-238 also powers Earth’s internal geothermal heat.'],
    [93,'Np','Neptunium',237,'ac',7,3,'Solid',1.36,644,3902,20.45,1940,'First synthetic transuranium element; used to produce Pu-238 for deep-space probes.'],
    [94,'Pu','Plutonium',244,'ac',7,3,'Solid',1.28,639.4,3228,19.816,1940,'Powers Voyager, Curiosity, and Perseverance spacecraft via Pu-238 RTG generators.'],
    [95,'Am','Americium',243,'ac',7,3,'Solid',1.13,1176,2607,13.67,1944,'Found in everyday household ionization smoke detectors (Am-241).'],
    [96,'Cm','Curium',247,'ac',7,3,'Solid',1.28,1340,3110,13.51,1944,'Named for the Curies; powers alpha-particle X-ray spectrometers on Mars rovers.'],
    [97,'Bk','Berkelium',247,'ac',7,3,'Solid',1.30,986,2627,14.78,1949,'Synthetic actinide used as target material to synthesize superheavy elements like Tennessine.'],
    [98,'Cf','Californium',251,'ac',7,3,'Solid',1.30,900,1470,15.1,1950,'Intense neutron emitter used to start up nuclear reactors and scan metal/coal seams.'],
    [99,'Es','Einsteinium',252,'ac',7,3,'Solid',1.30,860,996,8.84,1952,'Discovered in 1952 thermonuclear test debris; named after Albert Einstein.'],
    [100,'Fm','Fermium',257,'ac',7,3,'Solid',1.30,1527,null,9.7,1952,'Heaviest element formed by neutron bombardment; named after Enrico Fermi.'],
    [101,'Md','Mendelevium',258,'ac',7,3,'Solid',1.30,827,null,10.3,1955,'Synthetic actinide named in honor of Dmitri Mendeleev, creator of the Periodic Table.'],
    [102,'No','Nobelium',259,'ac',7,3,'Solid',1.30,827,null,9.9,1958,'Synthetic radioactive actinide named after Alfred Nobel.'],
    [103,'Lr','Lawrencium',266,'ac',7,3,'Solid',1.30,1627,null,15.6,1961,'Final actinide; named after Ernest Lawrence, inventor of the cyclotron.'],
    [104,'Rf','Rutherfordium',267,'tr',7,4,'Solid',null,2100,5500,23.2,1964,'First transactinide superheavy element; named after Ernest Rutherford.'],
    [105,'Db','Dubnium',268,'tr',7,5,'Solid',null,null,null,29.3,1968,'Synthetic superheavy element named after the research city of Dubna, Russia.'],
    [106,'Sg','Seaborgium',269,'tr',7,6,'Solid',null,null,null,35.0,1974,'Named after Glenn T. Seaborg; chemically behaves like tungsten.'],
    [107,'Bh','Bohrium',270,'tr',7,7,'Solid',null,null,null,37.1,1981,'Synthetic superheavy element named after quantum physicist Niels Bohr.'],
    [108,'Hs','Hassium',277,'tr',7,8,'Solid',null,null,null,40.7,1984,'Named after the German state of Hesse; behaves like osmium.'],
    [109,'Mt','Meitnerium',278,'tr',7,9,'Solid',null,null,null,37.4,1982,'Named in honor of Lise Meitner, co-discoverer of nuclear fission.'],
    [110,'Ds','Darmstadtium',281,'tr',7,10,'Solid',null,null,null,34.8,1994,'Synthetic superheavy element synthesized at GSI in Darmstadt, Germany.'],
    [111,'Rg','Roentgenium',282,'tr',7,11,'Solid',null,null,null,28.7,1994,'Named after Wilhelm Röntgen, discoverer of X-rays.'],
    [112,'Cn','Copernicium',285,'tr',7,12,'Gas',null,null,84,23.7,1996,'Named after Nicolaus Copernicus; predicted to be unusually volatile like mercury.'],
    [113,'Nh','Nihonium',286,'pt',7,13,'Solid',null,430,1130,16,2004,'First element discovered in Asia (RIKEN, Japan); named after Nihon (Japan).'],
    [114,'Fl','Flerovium',289,'pt',7,14,'Solid',null,null,null,14,1998,'Superheavy element near the predicted "island of stability"; named after Flerov Lab.'],
    [115,'Mc','Moscovium',290,'pt',7,15,'Solid',null,400,1100,13.5,2003,'Synthetic superheavy element named after Moscow Oblast.'],
    [116,'Lv','Livermorium',293,'pt',7,16,'Solid',null,435,812,12.9,2000,'Named after Lawrence Livermore National Laboratory.'],
    [117,'Ts','Tennessine',294,'mt',7,17,'Solid',null,450,610,7.2,2010,'Second-heaviest known element; named in recognition of Tennessee labs and universities.'],
    [118,'Og','Oganesson',294,'ng',7,18,'Solid',null,52,177,5.0,2002,'Heaviest confirmed element; named after Yuri Oganessian, predicted solid at room temp.']
  ].map(r => ({ z: r[0], sym: r[1], name: r[2], mass: r[3], cat: r[4], period: r[5], group: r[6], phase: r[7], en: r[8], mp: r[9], bp: r[10], den: r[11], year: r[12], summary: r[13] }));

  // Accurate Aufbau electron configuration + experimental exceptions
  const SUBSHELLS = [
    ['1s',1,2],['2s',2,2],['2p',2,6],['3s',3,2],['3p',3,6],['4s',4,2],['3d',3,10],['4p',4,6],
    ['5s',5,2],['4d',4,10],['5p',5,6],['6s',6,2],['4f',4,14],['5d',5,10],['6p',6,6],['7s',7,2],['5f',5,14],['6d',6,10],['7p',7,6]
  ];
  const EC_EXC = {
    24: {'3d':5,'4s':1}, 29: {'3d':10,'4s':1}, 41: {'4d':4,'5s':1}, 42: {'4d':5,'5s':1},
    44: {'4d':7,'5s':1}, 45: {'4d':8,'5s':1}, 46: {'4d':10,'5s':0}, 47: {'4d':10,'5s':1},
    57: {'5d':1,'4f':0}, 58: {'4f':1,'5d':1}, 64: {'4f':7,'5d':1}, 78: {'5d':9,'6s':1},
    79: {'5d':10,'6s':1}, 89: {'6d':1,'5f':0}, 90: {'6d':2,'5f':0}, 91: {'5f':2,'6d':1},
    92: {'5f':3,'6d':1}, 93: {'5f':4,'6d':1}, 96: {'5f':7,'6d':1}, 103: {'7p':1,'6d':0}
  };
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const toSup = n => String(n).split('').map(d => SUP[d]).join('');
  function electronConfig(z) {
    let rem = z;
    const occ = {};
    for (const [lbl, , cap] of SUBSHELLS) {
      if (rem <= 0) break;
      const put = Math.min(rem, cap);
      occ[lbl] = put;
      rem -= put;
    }
    if (EC_EXC[z]) Object.assign(occ, EC_EXC[z]);
    const shells = [];
    const parts = [];
    for (const [lbl, n] of SUBSHELLS) {
      const c = occ[lbl] || 0;
      if (c > 0) {
        parts.push(lbl + toSup(c));
        shells[n - 1] = (shells[n - 1] || 0) + c;
      }
    }
    const block = parts.length ? parts[parts.length - 1][1] : 's';
    return { full: parts.join(' '), shells: shells.join(', '), block };
  }

  const PSTATE = { sel: 6, cat: 'all', phase: 'all', q: '' };

  function renderPeriodic(host, ctx) {
    const { h, lookup, copyText } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page pt-page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Interactive Periodic Table (All 118 Elements)' }),
        h('p', { class: 'sub', text: 'Click any element for full atomic data, electron configuration, shells, melting/boiling points, and uses.' })
      )
    );

    const qIn = h('input', { type: 'text', class: 'math-in', value: PSTATE.q, placeholder: 'Search element by name, symbol, or atomic number (e.g. Gold, Au, 79)…' });
    const catSel = h('select', { onchange: () => { PSTATE.cat = catSel.value; draw(); } },
      h('option', { value: 'all', text: 'All categories' }),
      Object.entries(CAT_INFO).map(([k, [lbl]]) => h('option', { value: k, selected: PSTATE.cat === k, text: lbl }))
    );
    const phSel = h('select', { onchange: () => { PSTATE.phase = phSel.value; draw(); } },
      ['all', 'Solid', 'Liquid', 'Gas'].map(p => h('option', { value: p, selected: PSTATE.phase === p, text: p === 'all' ? 'All phases' : p }))
    );

    const legend = h('div', { class: 'pt-legend' });
    Object.entries(CAT_INFO).forEach(([k, [lbl, col]]) => {
      legend.append(h('button', {
        type: 'button', class: 'pt-leg' + (PSTATE.cat === k ? ' on' : ''),
        onclick: () => { PSTATE.cat = PSTATE.cat === k ? 'all' : k; catSel.value = PSTATE.cat; draw(); }
      }, h('span', { class: 'pt-dot', style: 'background:' + col }), lbl));
    });

    const detailBox = h('div', { class: 'card pt-detail' });
    const gridWrap = h('div', { class: 'pt-scroll' });
    const grid = h('div', { class: 'pt-grid' });
    gridWrap.append(grid);

    function drawDetail() {
      const el = EL_DATA.find(e => e.z === PSTATE.sel) || EL_DATA[0];
      const [catName, col] = CAT_INFO[el.cat];
      const ec = electronConfig(el.z);
      detailBox.replaceChildren(
        h('div', { class: 'pt-dhead' },
          h('div', { class: 'pt-badge', style: `border-color:${col};background:${col}22` },
            h('span', { class: 'pt-bz', text: String(el.z) }),
            h('strong', { class: 'pt-bsym', text: el.sym }),
            h('span', { class: 'pt-bmass', text: String(el.mass) })
          ),
          h('div', { class: 'pt-dtitle' },
            h('h2', { text: `${el.name} (${el.sym})` }),
            h('div', { class: 'chip-wrap' },
              h('span', { class: 'pill', style: `border-color:${col}`, text: catName }),
              h('span', { class: 'pill', text: `Period ${el.period} · Group ${el.group} · ${ec.block}-block` }),
              h('span', { class: 'pill', text: `Phase: ${el.phase}` }),
              h('span', { class: 'pill', text: `Discovered: ${el.year || 'Ancient'}` })
            ),
            h('p', { style: 'margin:6px 0 0', text: el.summary })
          )
        ),
        h('div', { class: 'pt-props' },
          h('div', null, h('span', { class: 'dim', text: 'Atomic Mass' }), h('strong', { text: el.mass + ' u' })),
          h('div', null, h('span', { class: 'dim', text: 'Electronegativity' }), h('strong', { text: el.en != null ? String(el.en) + ' (Pauling)' : '—' })),
          h('div', null, h('span', { class: 'dim', text: 'Melting Point' }), h('strong', { text: el.mp != null ? `${el.mp} °C (${(el.mp + 273.15).toFixed(1)} K)` : '—' })),
          h('div', null, h('span', { class: 'dim', text: 'Boiling Point' }), h('strong', { text: el.bp != null ? `${el.bp} °C (${(el.bp + 273.15).toFixed(1)} K)` : '—' })),
          h('div', null, h('span', { class: 'dim', text: 'Density' }), h('strong', { text: el.den != null ? el.den + ' g/cm³' : '—' })),
          h('div', null, h('span', { class: 'dim', text: 'Electron Shells' }), h('strong', { text: ec.shells })),
          h('div', { style: 'grid-column:1 / -1' }, h('span', { class: 'dim', text: 'Electron Configuration' }), h('strong', { style: 'font-family:ui-monospace,Consolas,monospace', text: ec.full }))
        ),
        h('div', { class: 'math-row', style: 'margin-top:8px' },
          h('button', { type: 'button', class: 'btn sm pri', text: `📖 Look up "${el.name}" in Dictionary`, onclick: () => lookup(el.name.toLowerCase()) }),
          h('button', { type: 'button', class: 'btn sm', text: '📋 Copy summary', onclick: () => copyText(`${el.z} ${el.sym} ${el.name} (${el.mass} u) — ${catName}, ${ec.full}. ${el.summary}`, 'Copied element') })
        )
      );
    }

    function draw() {
      grid.replaceChildren();
      const q = qIn.value.trim().toLowerCase();
      PSTATE.q = qIn.value;
      const matches = el => {
        if (PSTATE.cat !== 'all' && el.cat !== PSTATE.cat) return false;
        if (PSTATE.phase !== 'all' && el.phase !== PSTATE.phase) return false;
        if (q && !(el.name.toLowerCase().includes(q) || el.sym.toLowerCase() === q || String(el.z) === q)) return false;
        return true;
      };
      EL_DATA.forEach(el => {
        let row = el.period, col = el.group;
        if (el.z >= 57 && el.z <= 71) { row = 9; col = 4 + (el.z - 57); }
        else if (el.z >= 89 && el.z <= 103) { row = 10; col = 4 + (el.z - 89); }
        const [, color] = CAT_INFO[el.cat];
        const ok = matches(el);
        const btn = h('button', {
          type: 'button',
          class: 'pt-cell' + (PSTATE.sel === el.z ? ' sel' : '') + (ok ? '' : ' dim-cell'),
          style: `grid-row:${row};grid-column:${col};--ec:${color}`,
          title: `${el.z} ${el.name} (${el.mass})`,
          onclick: () => { PSTATE.sel = el.z; drawDetail(); grid.querySelectorAll('.pt-cell.sel').forEach(x => x.classList.remove('sel')); btn.classList.add('sel'); }
        },
          h('span', { class: 'pt-z', text: String(el.z) }),
          h('b', { class: 'pt-s', text: el.sym }),
          h('span', { class: 'pt-n', text: el.name })
        );
        grid.append(btn);
      });
      // Lanthanide / Actinide markers in rows 6 & 7 col 3
      grid.append(
        h('div', { class: 'pt-gap', style: 'grid-row:6;grid-column:3', text: '57–71' }),
        h('div', { class: 'pt-gap', style: 'grid-row:7;grid-column:3', text: '89–103' }),
        h('div', { class: 'pt-rowlbl', style: 'grid-row:9;grid-column:1 / span 3', text: 'Lanthanides' }),
        h('div', { class: 'pt-rowlbl', style: 'grid-row:10;grid-column:1 / span 3', text: 'Actinides' })
      );
      drawDetail();
    }

    qIn.addEventListener('input', draw);
    page.append(h('div', { class: 'math-row' }, qIn, catSel, phSel), legend, detailBox, gridWrap);
    host.append(page);
    draw();
  }

  // ---------------------------------------------------------------- 2. VALIDATED PI EXPLORER (100,000 DIGITS)
  let piPromise = null;
  function loadPi100k() {
    if (LC.PI_100K) return Promise.resolve(LC.PI_100K);
    if (!piPromise) {
      piPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = (window.LC_BASE || '') + 'data/pi100k.js?v=1';
        s.onload = () => { s.remove(); resolve(LC.PI_100K); };
        s.onerror = () => { s.remove(); reject(new Error('Could not load data/pi100k.js')); };
        document.head.appendChild(s);
      });
    }
    return piPromise;
  }

  const PI_RECORDS = [
    ['~250 BCE', 'Archimedes', '3 digits (223/71 < π < 22/7)'],
    ['~480 CE', 'Zu Chongzhi', '7 digits (355/113)'],
    ['1706', 'John Machin', '100 digits (Machin formula)'],
    ['1949', 'ENIAC computer', '2,037 digits'],
    ['1973', 'Guilloud & Bouyer', '1,001,250 digits (1 Million)'],
    ['1989', 'Chudnovsky brothers', '1,011,196,691 digits (1 Billion)'],
    ['2011', 'Shigeru Kondo & Alexander Yee', '10,000,000,000,000 digits (10 Trillion)'],
    ['2022', 'Emma Haruka Iwao (Google Cloud)', '100,000,000,000,000 digits (100 Trillion)'],
    ['2024', 'StorageReview / Jordan Ranous', '202,112,290,000,000 digits (202 Trillion)'],
    ['2025', 'Kioxia / Linus Media Group', '300,000,000,000,000 digits (300 Trillion)']
  ];

  const PISTATE = { page: 0, perPage: 1000, search: '' };

  function renderPi(host, ctx) {
    const { h, copyText, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Validated π (Pi) Explorer — 100,000 Digits' }),
        h('p', { class: 'sub', text: 'Computed with the Chudnovsky algorithm and validated against published checkpoints (Feynman point 999999 at digit 762, digit 1,000 = 9, digit 10,000 = 8, digit 100,000 = 6).' })
      )
    );
    const body = h('div', null, h('p', { class: 'dim', text: 'Loading 100,000 validated digits of π…' }));
    page.append(body);
    host.append(page);

    loadPi100k().then(piStr => {
      const frac = piStr.slice(2); // 100,000 digits after "3."
      body.replaceChildren();

      const searchIn = h('input', { type: 'text', class: 'math-in', value: PISTATE.search, placeholder: 'Search digits in π (e.g. your birthday 1206, 999999, 314159)…' });
      const jumpIn = h('input', { type: 'number', min: 1, max: frac.length, placeholder: 'Jump to digit #', style: 'width:150px' });
      const searchOut = h('div', { class: 'pi-hit' });
      const digitsBox = h('pre', { class: 'st-m pi-block' });
      const pager = h('div', { class: 'math-row' });

      function drawDigits() {
        const start = PISTATE.page * PISTATE.perPage;
        const slice = frac.slice(start, start + PISTATE.perPage);
        const lines = [];
        for (let i = 0; i < slice.length; i += 50) {
          const idx = String(start + i + 1).padStart(6, ' ');
          const row = slice.slice(i, i + 50).replace(/(.{10})/g, '$1 ').trim();
          lines.push(`${idx}: ${row}`);
        }
        digitsBox.textContent = (start === 0 ? '     3.\n' : '') + lines.join('\n');
        const maxP = Math.ceil(frac.length / PISTATE.perPage) - 1;
        pager.replaceChildren(
          h('button', { type: 'button', class: 'btn sm', disabled: PISTATE.page <= 0, text: '◀ Prev 1,000', onclick: () => { PISTATE.page--; drawDigits(); } }),
          h('span', { class: 'dim', text: `Digits ${start + 1} – ${Math.min(frac.length, start + PISTATE.perPage)} of ${frac.length.toLocaleString()}` }),
          h('button', { type: 'button', class: 'btn sm', disabled: PISTATE.page >= maxP, text: 'Next 1,000 ▶', onclick: () => { PISTATE.page++; drawDigits(); } }),
          h('button', { type: 'button', class: 'btn sm', text: '📋 Copy page', onclick: () => copyText((start === 0 ? '3.' : '') + slice, 'Copied 1,000 digits') }),
          h('button', { type: 'button', class: 'btn sm', text: '⬇ Download all 100K (.txt)', onclick: () => download('pi-100000-validated.txt', piStr, 'text/plain') })
        );
      }

      function doSearch() {
        const q = searchIn.value.replace(/\D/g, '');
        PISTATE.search = q;
        searchOut.replaceChildren();
        if (!q) return;
        const idx = frac.indexOf(q);
        if (idx < 0) {
          searchOut.append(h('div', { class: 'studio-warn', text: `"${q}" does not appear in the first 100,000 decimal digits of π.` }));
        } else {
          const pos = idx + 1;
          const ctxStr = frac.slice(Math.max(0, idx - 12), idx) + `[${q}]` + frac.slice(idx + q.length, idx + q.length + 12);
          searchOut.append(
            h('div', { class: 'mf-balance ok' },
              h('strong', { text: `✔ Found "${q}" at decimal digit #${pos.toLocaleString()}` }),
              h('code', { text: '…' + ctxStr + '…' }),
              h('button', { type: 'button', class: 'btn sm', style: 'width:fit-content;margin-top:4px', text: 'Jump to this page', onclick: () => { PISTATE.page = Math.floor(idx / PISTATE.perPage); drawDigits(); } })
            )
          );
        }
      }

      searchIn.addEventListener('input', doSearch);
      const jumpBtn = h('button', {
        type: 'button', class: 'btn', text: 'Jump',
        onclick: () => {
          const n = Math.max(1, Math.min(frac.length, Number(jumpIn.value) || 1));
          PISTATE.page = Math.floor((n - 1) / PISTATE.perPage);
          drawDigits();
        }
      });

      const marks = h('div', { class: 'math-pad' }, h('span', { class: 'dim', text: 'Landmarks: ' }));
      [['Feynman Point (#762)', '999999'], ['Digit #1,000', null, 1000], ['Digit #10,000', null, 10000], ['Digit #100,000', null, 100000]].forEach(([lbl, seq, pos]) => {
        marks.append(h('button', {
          type: 'button', class: 'chip', text: lbl,
          onclick: () => {
            if (seq) { searchIn.value = seq; doSearch(); }
            if (pos) { PISTATE.page = Math.floor((pos - 1) / PISTATE.perPage); drawDigits(); }
          }
        }));
      });

      // Digit frequency across all 100,000 digits
      const freq = new Array(10).fill(0);
      for (let i = 0; i < frac.length; i++) freq[frac.charCodeAt(i) - 48]++;
      const freqCard = h('div', { class: 'card' }, h('h3', { text: 'Digit Frequency Check (100,000 digits — expected ~10,000 each)' }));
      const fRow = h('div', { class: 'chip-wrap' });
      freq.forEach((c, d) => fRow.append(h('span', { class: 'pill', text: `${d}: ${c.toLocaleString()}` })));
      freqCard.append(fRow);

      // Published World-Record Timeline
      const recCard = h('div', { class: 'card' }, h('h3', { text: 'Published World-Record π Timeline (up to 300 Trillion Digits)' }));
      const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: 'Year' }), h('th', { text: 'Record Holder' }), h('th', { text: 'Validated Digits' })));
      PI_RECORDS.forEach(([y, who, dig]) => tbl.append(h('tr', null, h('td', { text: y }), h('td', { text: who }), h('td', { text: dig }))));
      recCard.append(tbl);

      body.append(h('div', { class: 'math-row' }, searchIn, jumpIn, jumpBtn), marks, searchOut, pager, digitsBox, freqCard, recCard);
      drawDigits();
    }).catch(err => {
      body.replaceChildren(h('p', { class: 'math-err', text: err.message }));
    });
  }

  // ---------------------------------------------------------------- 3. COMPLETE PRIME NUMBER EXPLORER
  let PRIMES_CACHE = null; // Uint32Array of all primes <= 10,000,000 (664,579 primes)
  function getPrimes10M() {
    if (PRIMES_CACHE) return PRIMES_CACHE;
    const N = 10000000;
    const comp = new Uint8Array(N + 1);
    const lim = Math.floor(Math.sqrt(N));
    for (let i = 2; i <= lim; i++) {
      if (!comp[i]) for (let j = i * i; j <= N; j += i) comp[j] = 1;
    }
    let cnt = 0;
    for (let i = 2; i <= N; i++) if (!comp[i]) cnt++;
    const arr = new Uint32Array(cnt);
    let k = 0;
    for (let i = 2; i <= N; i++) if (!comp[i]) arr[k++] = i;
    PRIMES_CACHE = arr;
    return arr;
  }

  // Deterministic BigInt Miller-Rabin primality test (exact for all 64-bit ints, probabilistic <4^-12 beyond)
  function modPow(base, exp, mod) {
    let res = 1n;
    base %= mod;
    while (exp > 0n) {
      if (exp & 1n) res = (res * base) % mod;
      exp >>= 1n;
      base = (base * base) % mod;
    }
    return res;
  }
  function isPrimeBig(n) {
    if (n < 2n) return false;
    const small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
    for (const p of small) { if (n === p) return true; if (n % p === 0n) return false; }
    let d = n - 1n, s = 0;
    while ((d & 1n) === 0n) { d >>= 1n; s++; }
    for (const a of small) {
      if (a >= n) continue;
      let x = modPow(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      let ok = false;
      for (let r = 1; r < s; r++) {
        x = (x * x) % n;
        if (x === n - 1n) { ok = true; break; }
      }
      if (!ok) return false;
    }
    return true;
  }

  // All 52 known published Mersenne prime exponents (2^p - 1)
  const MERSENNE_EXPS = [
    2,3,5,7,13,17,19,31,61,89,107,127,521,607,1279,2203,2281,3217,4253,4423,9689,9941,11213,19937,21701,
    23209,44497,86243,110503,132049,216091,756839,859433,1257787,1398269,2976221,3021377,6972593,13466917,
    20996011,24036583,25964951,30402457,32582657,37156667,42643801,43112609,57885161,74207281,77232917,82589933,136279841
  ];

  const PRSTATE = { mode: 'all', page: 0, perPage: 120 };

  function renderPrimes(host, ctx) {
    const { h, copyText, download } = ctx;
    host.replaceChildren();
    const page = h('div', { class: 'page' });
    page.append(
      h('div', { class: 'head' },
        h('h1', { text: 'Complete Prime Number Explorer' }),
        h('p', { class: 'sub', text: 'All 664,579 prime numbers up to 10,000,000 generated offline, plus Twin/Sophie Germain/Palindromic/all 52 published Mersenne primes and a BigInt primality tester.' })
      )
    );

    const primes = getPrimes10M();

    // 1. BigInt Primality Tester + Next/Prev Prime + Nth Prime
    const testCard = h('div', { class: 'card' }, h('h3', { text: 'Test Any Number / Find Nth Prime' }));
    const numIn = h('input', { type: 'text', class: 'math-in', placeholder: 'Enter any integer (even 30+ digits) to test primality, e.g. 104729 or 2147483647…' });
    const nthIn = h('input', { type: 'number', min: 1, max: primes.length, placeholder: `Nth prime (1–${primes.length.toLocaleString()})`, style: 'width:190px' });
    const testOut = h('div', { style: 'margin-top:8px' });

    function testNum() {
      const clean = numIn.value.replace(/[\s,_]/g, '');
      if (!/^\d+$/.test(clean)) { testOut.replaceChildren(h('p', { class: 'math-err', text: 'Enter a positive integer.' })); return; }
      const n = BigInt(clean);
      const prime = isPrimeBig(n);
      let nextP = n + 1n; while (!isPrimeBig(nextP)) nextP++;
      let prevP = n > 2n ? n - 1n : 2n; while (prevP > 2n && !isPrimeBig(prevP)) prevP--;
      let extra = '';
      if (!prime && n <= 1000000000000n && LC.math && LC.math.primeFactors) {
        extra = '  |  Factors: ' + LC.math.primeFactors(Number(n)).join(' × ');
      }
      testOut.replaceChildren(
        h('div', { class: 'mf-balance ' + (prime ? 'ok' : 'off') },
          h('strong', { text: `${n.toLocaleString()} is ${prime ? 'PRIME ✔' : 'COMPOSITE'}${extra}` }),
          h('span', { text: `Previous prime: ${prevP.toLocaleString()}  |  Next prime: ${nextP.toLocaleString()}` })
        )
      );
    }
    function findNth() {
      const k = Math.max(1, Math.min(primes.length, Math.floor(Number(nthIn.value) || 1)));
      const p = primes[k - 1];
      testOut.replaceChildren(
        h('div', { class: 'mf-balance ok' },
          h('strong', { text: `Prime #${k.toLocaleString()} = ${p.toLocaleString()}` }),
          h('button', { type: 'button', class: 'btn sm', style: 'width:fit-content;margin-top:4px', text: 'Copy', onclick: () => copyText(String(p), 'Copied') })
        )
      );
    }
    testCard.append(
      h('div', { class: 'math-row' }, numIn, h('button', { type: 'button', class: 'btn pri', text: 'Test Primality', onclick: testNum })),
      h('div', { class: 'math-row' }, nthIn, h('button', { type: 'button', class: 'btn', text: 'Find Nth Prime', onclick: findNth })),
      testOut
    );

    // 2. Browse / Special Primes Browser
    const modeBar = h('div', { class: 'seg-inline' });
    const listBox = h('div', { class: 'card' });

    function drawList() {
      listBox.replaceChildren();
      if (PRSTATE.mode === 'mersenne') {
        listBox.append(h('h3', { text: `All ${MERSENNE_EXPS.length} Published Mersenne Primes (2ᵖ − 1)` }));
        const tbl = h('table', { class: 'sweep-tbl' }, h('tr', null, h('th', { text: '#' }), h('th', { text: 'Formula (2ᵖ − 1)' }), h('th', { text: 'Digits' })));
        MERSENNE_EXPS.forEach((p, idx) => {
          const digits = Math.floor(p * Math.log10(2)) + 1;
          tbl.append(h('tr', null, h('td', { text: 'M' + (idx + 1) }), h('td', { text: `2^${p.toLocaleString()} − 1` }), h('td', { text: digits.toLocaleString() })));
        });
        listBox.append(tbl);
        return;
      }

      let items = [];
      if (PRSTATE.mode === 'all') {
        const start = PRSTATE.page * PRSTATE.perPage;
        for (let i = start; i < Math.min(primes.length, start + PRSTATE.perPage); i++) items.push({ label: primes[i].toLocaleString(), sub: '#' + (i + 1) });
      } else if (PRSTATE.mode === 'twin') {
        for (let i = 0; i < primes.length - 1 && items.length < 200; i++) {
          if (primes[i + 1] - primes[i] === 2) items.push({ label: `(${primes[i]}, ${primes[i + 1]})` });
        }
      } else if (PRSTATE.mode === 'sophie') {
        for (let i = 0; i < primes.length && items.length < 200; i++) {
          const p = primes[i];
          if (isPrimeBig(BigInt(2 * p + 1))) items.push({ label: `${p} → ${2 * p + 1}` });
        }
      } else if (PRSTATE.mode === 'pal') {
        for (let i = 0; i < primes.length && items.length < 200; i++) {
          const s = String(primes[i]);
          if (s === s.split('').reverse().join('')) items.push({ label: s });
        }
      }

      if (PRSTATE.mode === 'all') {
        const maxP = Math.ceil(primes.length / PRSTATE.perPage) - 1;
        listBox.append(
          h('div', { class: 'math-row' },
            h('button', { type: 'button', class: 'btn sm', disabled: PRSTATE.page <= 0, text: '◀ Prev', onclick: () => { PRSTATE.page--; drawList(); } }),
            h('span', { class: 'dim', text: `Page ${PRSTATE.page + 1} of ${(maxP + 1).toLocaleString()} (${primes.length.toLocaleString()} total primes ≤ 10,000,000)` }),
            h('button', { type: 'button', class: 'btn sm', disabled: PRSTATE.page >= maxP, text: 'Next ▶', onclick: () => { PRSTATE.page++; drawList(); } }),
            h('button', { type: 'button', class: 'btn sm', text: '⬇ Export first 100K primes (.txt)', onclick: () => download('primes-first-100000.txt', Array.from(primes.slice(0, 100000)).join('\n'), 'text/plain') })
          )
        );
      }

      const grid = h('div', { class: 'prime-grid' });
      items.forEach(it => grid.append(h('button', {
        type: 'button', class: 'chip', title: it.sub || '', text: it.label,
        onclick: () => copyText(it.label, 'Copied ' + it.label)
      })));
      listBox.append(grid);
    }

    [['all', 'All Primes (≤ 10M)'], ['twin', 'Twin Primes'], ['sophie', 'Sophie Germain'], ['pal', 'Palindromic'], ['mersenne', 'All 52 Mersenne Primes']].forEach(([k, lbl]) => {
      modeBar.append(h('button', {
        type: 'button', class: PRSTATE.mode === k ? 'on' : '', text: lbl,
        onclick: ev => { PRSTATE.mode = k; PRSTATE.page = 0; modeBar.querySelectorAll('button').forEach(b => b.classList.remove('on')); ev.currentTarget.classList.add('on'); drawList(); }
      }));
    });

    page.append(testCard, modeBar, listBox);
    host.append(page);
    drawList();
  }

  LC.science = {
    EL_DATA, CAT_INFO, electronConfig, isPrimeBig, getPrimes10M, MERSENNE_EXPS,
    renderPeriodic, renderPi, renderPrimes
  };
})();
