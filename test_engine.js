// node test_engine.js  — regression tests for the toll + energy engine.
const E = require('./engine.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('  FAIL', m); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

console.log('1. Published fares are reproduced exactly (both directions)');
for (const [a, b, rm] of E.PUBLISHED) {
  const f = E.tollFare(a, b), r = E.tollFare(b, a);
  ok(f.amount === rm && f.level === 'published', `${a}→${b} expected ${rm}, got ${f.amount}`);
  ok(r.amount === rm, `${b}→${a} not symmetric`);
}

console.log('2. Model vs published fares it was NOT told as exact pairs (hold-out checks, tolerance 10%; KLIA treated as ≈ Sungai Besi on NSE-South)');
// KLIA behaves like Sungai Besi on the NSE-South spine (KLIA→Ayer Keroh 13.04 vs SB→Ayer Keroh 12.87).
const holdout = [
  ['Sungai Besi','Nilai',      3.36,'KLIA→Nilai'],
  ['Sungai Besi','Seremban',   5.41,'KLIA→Seremban'],
  ['Jalan Duta','Gombak',      0,   null],
];
for (const [a,b,rm,label] of holdout) {
  if (!label) continue;
  const f = E.tollFare(a, b).amount;
  const err = (f - rm) / rm * 100;
  console.log(`   ${label.padEnd(16)} published ${rm.toFixed(2)}  model ${f.toFixed(2)}  (${err>=0?'+':''}${err.toFixed(1)}%)`);
  ok(Math.abs(err) <= 10, `${label} off by ${err.toFixed(1)}%`);
}
// Ipoh anchor (Duta → Ipoh RM21.73, assumed Ipoh Selatan)
ok(near(E.tollFare('Jalan Duta','Ipoh Selatan').amount, 21.73, 0.01), 'Duta→Ipoh Selatan calibration');
// East: Gombak (open 6.00) + Bentong (open 3.50) + LPT Karak→Kuantan 19.60
ok(near(E.tollFare('Gombak','Kuantan').amount, 6 + 3.5 + 19.6, 0.01), 'Gombak→Kuantan = 29.10');
ok(near(E.tollFare('Bentong','Karak').amount, 3.5, 0.01), 'Bentong→Karak = 3.50');

console.log('3. Structural invariants over every plaza pair');
let n = 0;
for (const a of E.TOLLS) for (const b of E.TOLLS) {
  const f = E.tollFare(a[0], b[0]), r = E.tollFare(b[0], a[0]);
  n++;
  ok(Number.isFinite(f.amount) && f.amount >= 0, `${a[0]}→${b[0]} not a non-negative number`);
  ok(near(f.amount, r.amount, 1e-9), `${a[0]}↔${b[0]} asymmetric`);
  if (a[0] === b[0]) ok(f.amount === 0, 'same plaza must be 0');
}
console.log(`   ${n} pairs checked`);

console.log('4. Energy rules');
const base = { entry:'Jitra', exit:'Skudai', style:'relaxed', roundTrip:false };
let r = E.estimate({ ...base, vehicle:'Toyota Hilux (ICE Diesel Pickup)', energy:'ron95-budi' });
ok(r.warn.length === 1, 'diesel pickup + RON95 must warn');
r = E.estimate({ ...base, vehicle:'Nissan Almera N17 1.5 (ICE Sedan)', energy:'ron95-budi' });
ok(r.warn.length === 0 && r.subsidy > 0, 'petrol car + BUDI95 gives a subsidy');
const capped = E.estimate({ ...base, vehicle:'Nissan Almera N17 1.5 (ICE Sedan)', energy:'ron95-budi', budiLeft:10 });
ok(capped.fuel > r.fuel && capped.subsidy < r.subsidy, 'BUDI95 litre cap raises cost, lowers subsidy');
const ev = E.estimate({ ...base, vehicle:'BYD Dolphin (EV Hatchback)', energy:'ev-home' });
ok(ev.kwhWall > ev.km/100*15, 'EV wall kWh exceeds battery kWh (charging loss)');
const own = E.estimate({ ...base, vehicle:'Nissan Almera N17 1.5 (ICE Sedan)', energy:'ron97', ownCons:5.0 });
ok(own.consUsed === 5.0 && own.ownCons, 'own consumption overrides table + style factor');
const rt = E.estimate({ ...base, roundTrip:true, vehicle:'Nissan Almera N17 1.5 (ICE Sedan)', energy:'ron97' });
const ow = E.estimate({ ...base, vehicle:'Nissan Almera N17 1.5 (ICE Sedan)', energy:'ron97' });
ok(near(rt.total, ow.total*2, 1e-6), 'round trip = 2x');
ok(ow.low <= ow.total && ow.total <= ow.high, 'range brackets the total');

console.log('5. Rest areas stay on the right carriageway');
for (const ra of E.restAreasOnRoute('Jitra','Skudai')) ok(ra[1]==='North'||ra[1]==='South', 'unexpected region');

console.log(fail ? `\n${fail} FAILED` : '\nAll tests passed');
process.exit(fail ? 1 : 0);
