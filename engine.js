/* engine.js — Highway cost estimator: data + calculation (no DOM).
   Loaded by index.html in the browser and by test_engine.js in Node.
   Fuel fallback block is rewritten by update_fuel_prices.py (keep the markers). */
(function (root) {
'use strict';

// ---------------------------------------------------------------- fuel fallback
// Used when the live data.gov.my fetch fails. Source: MOF weekly price notice, 10-16 Dec 2026.
const FUEL_FALLBACK = /*FUEL_START*/{"asOf":"2026-12-10","ron95":1.99,"ron95Market":3.42,"ron97":3.75,"diesel":4.37}/*FUEL_END*/;

// ---------------------------------------------------------------- plaza data
// [name, region, km from KL hub on that corridor]. km values are approximate chainages.
const TOLLS = [
  ["Bukit Kayu Hitam","North",485],["Jitra","North",460],["Alor Setar Utara","North",437],
  ["Alor Setar Selatan","North",430],["Pendang","North",415],["Gurun","North",400],
  ["Sungai Petani Utara","North",375],["Sungai Petani Selatan","North",365],["Bertam","North",355],
  ["Sungai Dua","North",345],["Juru","North",335],["Batu Kawan","North",320],
  ["Bandar Cassia","North",315],["Jawi","North",310],["Bandar Baharu","North",295],
  ["Alor Pongsu","North",280],["Bukit Merah","North",270],["Taiping Utara (Kamunting)","North",250],
  ["Changkat Jering","North",240],["Kuala Kangsar","North",215],["Ipoh Utara","North",195],
  ["Ipoh Selatan","North",190],["Simpang Pulai","North",180],["Gopeng","North",170],
  ["Tapah","North",145],["Bidor","North",130],["Sungkai","North",115],["Slim River","North",100],
  ["Behrang","North",85],["Tanjung Malim","North",70],["Lembah Beringin","North",55],
  ["Bukit Tagar","North",50],["Rawang","North",25],["Sungai Buloh","North",15],
  ["Jalan Duta","Central",0],["Damansara","Central",10],["Subang","Central",15],
  ["Shah Alam","Central",20],["Seafield","Central",25],["USJ","Central",28],
  ["Putra Heights","Central",33],["Bandar Saujana Putra","Central",40],["KLIA","Central",55],
  ["Nilai Utara","Central",70],["Sungai Besi","South",0],["UPM","South",5],["Kajang","South",10],
  ["Bangi","South",18],["Putra Mahkota","South",25],["Nilai","South",35],["Seremban","South",55],
  ["Port Dickson","South",65],["Senawang","South",70],["Pedas Linggi","South",90],
  ["Simpang Ampat","South",110],["Ayer Keroh","South",135],["Jasin","South",155],
  ["Tangkak","South",175],["Pagoh","South",200],["Yong Peng Utara","South",225],
  ["Yong Peng Selatan","South",235],["Ayer Hitam","South",250],["Machap","South",265],
  ["Simpang Renggam","South",275],["Sedenak","South",290],["Kulai","South",305],
  ["Skudai","South",320],["Kempas","South",330],["Johor Bahru (BSI)","South",340],
  ["Gombak","East",0],["Bentong","East",40],["Karak","East",60],["Lanchang","East",85],
  ["Mentakab","East",105],["Temerloh","East",115],["Chenor","East",145],["Maran","East",170],
  ["Sri Jaya","East",190],["Gambang","East",215],["Kuantan","East",240],["Jabor","East",250],
  ["Cheneh","East",275],["Chukai","East",305],["Kijal","East",325],["Kerteh","East",345],
  ["Paka","East",360],["Dungun","East",380],["Iron","East",400],["Ajil","East",430],
  ["Telemong","East",450],["Kuala Terengganu","East",465]
];
const REST_AREAS = [
  ['Bukit Kayu Hitam R&R','North',485,'away','R&R',['Petronas','Shell'],"Duty-free mall, McDonald's, Old Town White Coffee, KK Mart"],
  ['Bukit Kayu Hitam R&R','North',485,'towards','R&R',['Petronas','Shell'],"Duty-free mall, McDonald's, Old Town White Coffee, KK Mart"],
  ['Jitra Layby','North',460,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, nasi kandar stall'],
  ['Gurun Layby','North',400,'towards','Kawasan Rehat (Layby)',['Shell'],'Convenience store, burger stall'],
  ['Sungai Petani R&R','North',370,'away','R&R',['Petronas'],'KFC, nasi lemak stalls, Family Mart'],
  ['Sungai Petani R&R','North',370,'towards','R&R',['Caltex'],'Mini mart, Pizza Hut Express, food court'],
  ['Juru R&R','North',335,'away','R&R',['Petronas','Caltex'],"McDonald's, Old Town White Coffee, mini mart"],
  ['Juru R&R','North',335,'towards','R&R',['Shell'],"KFC, Dunkin', mini mart"],
  ['Bukit Tambun Layby','North',320,'towards','Kawasan Rehat (Layby)',['Petron'],'Convenience store, satay stall'],
  ['Alor Pongsu R&R','North',280,'away','R&R',['Petronas'],'Nasi campur food court, Old Town White Coffee'],
  ['Alor Pongsu R&R','North',280,'towards','R&R',['Shell'],'Nasi campur food court, mini mart'],
  ['Bukit Merah R&R','North',270,'away','R&R',['Petronas'],"McDonald's, mini mart, surau"],
  ['Bukit Merah R&R','North',270,'towards','R&R',['Shell'],'Marrybrown, mini mart, surau'],
  ['Kuala Kangsar (Sungai Perak) R&R','North',215,'away','R&R',['Petronas'],"Food court, McDonald's, KK Mart"],
  ['Kuala Kangsar (Sungai Perak) R&R','North',215,'towards','R&R',['Caltex','Petronas'],'A&W, mini mart'],
  ['Simpang Pulai Layby','North',180,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, coffee stall'],
  ['Gopeng R&R','North',170,'away','R&R',['Shell'],'Nasi lemak stalls, mini mart'],
  ['Gopeng R&R','North',170,'towards','R&R',['Petronas'],'KFC, Old Town White Coffee, mini mart'],
  ['Tapah R&R','North',145,'away','R&R',['Shell'],"McDonald's, Dunkin', food court"],
  ['Tapah R&R','North',145,'towards','R&R',['Petronas'],'Secret Recipe, KFC, mini mart'],
  ['Sungai Perak (Bidor) R&R','North',130,'away','R&R',['Petronas'],'Nasi lemak stalls, mini mart'],
  ['Sungai Perak (Bidor) R&R','North',130,'towards','R&R',['Caltex'],'Nasi lemak stalls, mini mart'],
  ['Sungkai Layby','North',115,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, fruit stalls'],
  ['Behrang Layby','North',85,'away','Kawasan Rehat (Layby)',['Shell'],'Convenience store, burger stall'],
  ['Behrang Layby','North',85,'towards','Kawasan Rehat (Layby)',['Shell'],'Convenience store, burger stall'],
  ['Tanjung Malim Layby','North',70,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, coffee stall'],
  ['Ulu Bernam R&R','North',65,'towards','R&R',['Petronas'],"Food court, McDonald's, mini mart"],
  ['Rawang R&R','North',25,'away','R&R',['Petronas'],'KFC, Old Town White Coffee, Family Mart'],
  ['Sungai Buloh Layby','North',15,'towards','Kawasan Rehat (Layby)',['Shell'],'Convenience store'],
  ['Bandar Saujana Putra Layby','Central',40,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, coffee stall'],
  ['KLIA Rest Point','Central',55,'away','Kawasan Rehat (Layby)',['Petronas'],'Mini mart, fast food kiosk'],
  ['Nilai Utara Layby','Central',70,'away','Kawasan Rehat (Layby)',['Shell'],'Convenience store, nasi lemak stall'],
  ['UPM Layby','South',5,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store'],
  ['Kajang Layby','South',10,'towards','Kawasan Rehat (Layby)',['Shell'],'Coffee stall, convenience store'],
  ['Seremban R&R','South',55,'away','R&R',['Petronas','Shell'],"McDonald's, KFC, Old Town White Coffee, mini mart"],
  ['Seremban R&R','South',55,'towards','R&R',['Shell'],"Marrybrown, Dunkin', mini mart"],
  ['Senawang Layby','South',70,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, satay stall'],
  ['Ayer Keroh R&R','South',135,'away','R&R',['Petronas','Caltex'],'KFC, Old Town White Coffee, Melaka souvenir stalls'],
  ['Ayer Keroh R&R','South',135,'towards','R&R',['Caltex'],"McDonald's, mini mart, food court"],
  ['Jasin R&R','South',155,'away','R&R',['Petronas'],'Nasi campur food court, mini mart'],
  ['Jasin R&R','South',155,'towards','R&R',['Shell'],'Nasi campur food court, mini mart'],
  ['Pagoh R&R','South',200,'away','R&R',['Petronas'],'Secret Recipe, KFC, mini mart'],
  ['Pagoh R&R','South',200,'towards','R&R',['Petron'],"McDonald's, Old Town White Coffee, mini mart"],
  ['Yong Peng Northbound Layby','South',225,'towards','Kawasan Rehat (Layby)',['Shell'],'Convenience store, coffee stall'],
  ['Yong Peng Southbound Layby','South',235,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store, nasi lemak stall'],
  ['Ayer Hitam Layby','South',250,'away','Kawasan Rehat (Layby)',['Petronas'],'Durian & local produce stalls, mini mart'],
  ['Machap R&R','South',265,'towards','R&R',['Shell'],'Food court, KFC, mini mart'],
  ['Machap R&R','South',265,'away','R&R',['Petronas'],"McDonald's, Old Town White Coffee, mini mart"],
  ['Kulai Layby','South',305,'towards','Kawasan Rehat (Layby)',['Petron'],'Convenience store, coffee stall'],
  ['Skudai R&R','South',320,'away','R&R',['Petronas','Shell'],'Wide food court, specialty coffee, EV chargers (Tesla, Jomcharge, Shell Recharge, Charge+)'],
  ['Skudai R&R','South',320,'towards','R&R',['Shell'],'Fast food, teh tarik stalls, mini mart'],
  ['Karak R&R','East',60,'away','R&R',['Petronas'],'Nasi lemak stalls, mini mart, surau'],
  ['Karak R&R','East',60,'towards','R&R',['Shell','Petronas'],"McDonald's, food court"],
  ['Lanchang Layby','East',85,'away','Kawasan Rehat (Layby)',['Petron'],'Convenience store'],
  ['Temerloh R&R','East',115,'away','R&R',['Shell'],'Nasi lemak stalls, mini mart'],
  ['Temerloh R&R','East',115,'towards','R&R',['Petronas'],'Food court, KFC, mini mart'],
  ['Chenor Layby','East',145,'away','Kawasan Rehat (Layby)',['Shell'],'Convenience store, coffee stall'],
  ['Maran R&R','East',170,'away','R&R',['Petronas'],'Nasi campur food court, mini mart'],
  ['Maran R&R','East',170,'towards','R&R',['Petron'],'Nasi campur food court, mini mart'],
  ['Gambang R&R','East',215,'away','R&R',['Petronas','Shell'],"McDonald's, Old Town White Coffee, mini mart"],
  ['Gambang R&R','East',215,'towards','R&R',['Petronas'],'Food court, KFC, mini mart'],
  ['Chukai Layby','East',305,'towards','Kawasan Rehat (Layby)',['Shell'],'Convenience store, seafood stalls'],
  ['Kerteh R&R','East',345,'away','R&R',['Petronas'],'Food court, mini mart, surau'],
  ['Kerteh R&R','East',345,'towards','R&R',['Shell'],'Food court, mini mart'],
  ['Paka Layby','East',360,'towards','Kawasan Rehat (Layby)',['Petron'],'Convenience store, coffee stall'],
  ['Dungun R&R','East',380,'away','R&R',['Shell'],'Food court, KFC, mini mart'],
  ['Dungun R&R','East',380,'towards','R&R',['Petronas'],'Food court, mini mart'],
  ['Ajil Layby','East',430,'towards','Kawasan Rehat (Layby)',['Petron'],'Convenience store']
];

const VEHICLE_ROWS = [
  ["Nissan Almera N17 1.5 (ICE Sedan)","ICE",6.8,"L/100km"],
  ["Nissan Almera 1.0 Turbo (ICE Sedan)","ICE",5.4,"L/100km"],
  ["Nissan Serena S-Hybrid (ICE MPV)","ICE",7.2,"L/100km"],
  ["Nissan Navara 2.5 (ICE Diesel Pickup)","ICE",7.8,"L/100km"],
  ["Nissan Leaf 40kWh (EV Hatchback)","EV",16.5,"kWh/100km"],
  ["Nissan Kicks e-Power (Hybrid SUV)","Hybrid",4.6,"L/100km"],
  ["Perodua Axia (ICE Hatchback)","ICE",5,"L/100km"],
  ["Perodua Myvi 1.5 (ICE Hatchback)","ICE",6,"L/100km"],
  ["Proton Iriz (ICE Hatchback)","ICE",7,"L/100km"],
  ["Honda City 1.5 (ICE Sedan)","ICE",6.5,"L/100km"],
  ["Proton Saga (ICE Sedan)","ICE",6.7,"L/100km"],
  ["Toyota Vios (ICE Sedan)","ICE",6.2,"L/100km"],
  ["Honda Civic 1.5T (ICE Sedan)","ICE",6.8,"L/100km"],
  ["Proton X50 (ICE Compact SUV)","ICE",7.9,"L/100km"],
  ["Honda HR-V (ICE Compact SUV)","ICE",7.5,"L/100km"],
  ["Proton X70 (ICE Mid SUV)","ICE",8.5,"L/100km"],
  ["Perodua Alza (ICE MPV)","ICE",6.5,"L/100km"],
  ["Toyota Hilux (ICE Diesel Pickup)","ICE",8.5,"L/100km"],
  ["BYD Dolphin (EV Hatchback)","EV",15,"kWh/100km"],
  ["GWM Ora Good Cat (EV Hatchback)","EV",16,"kWh/100km"],
  ["BYD Atto 3 (EV SUV)","EV",17,"kWh/100km"],
  ["Chery Omoda E5 (EV SUV)","EV",16.5,"kWh/100km"],
  ["Tesla Model 3 (EV Sedan)","EV",15.5,"kWh/100km"],
  ["Tesla Model Y (EV SUV)","EV",17.5,"kWh/100km"],
  ["Hyundai Ioniq 5 (EV SUV)","EV",18,"kWh/100km"],
  ["BMW iX (EV Large SUV)","EV",21,"kWh/100km"],
  ["Porsche Taycan (EV Sports Sedan)","EV",23,"kWh/100km"]
];
// FIX: every vehicle now carries its fuel kind, so a diesel pickup can no longer be priced at RON95.
const VEHICLES = VEHICLE_ROWS.map(v => ({
  name: v[0], type: v[1], cons: v[2], unit: v[3],
  fuel: v[1] === 'EV' ? 'ev' : (/Diesel/.test(v[0]) ? 'diesel' : 'petrol')
}));

// Energy options. `kind` ties them to a vehicle fuel kind. Prices are refreshed from data.gov.my.
const ENERGY = [
  { key:'ron95-budi', name:'RON95 (BUDI95 subsidised)', kind:'petrol', unit:'RM/L',   price:FUEL_FALLBACK.ron95,  market:FUEL_FALLBACK.ron95Market },
  { key:'ron95-open', name:'RON95 (unsubsidised)',      kind:'petrol', unit:'RM/L',   price:FUEL_FALLBACK.ron95Market, market:FUEL_FALLBACK.ron95Market },
  { key:'ron97',      name:'RON97',                     kind:'petrol', unit:'RM/L',   price:FUEL_FALLBACK.ron97,  market:FUEL_FALLBACK.ron97 },
  { key:'diesel',     name:'Diesel (Peninsular, unsubsidised)', kind:'diesel', unit:'RM/L', price:FUEL_FALLBACK.diesel, market:FUEL_FALLBACK.diesel },
  { key:'ev-home',    name:'Home charging (~RM0.50/kWh)',     kind:'ev', unit:'RM/kWh', price:0.50, market:0.50, eff:0.90, home:true },
  { key:'ev-ac',      name:'Public AC (~RM1.10/kWh)',         kind:'ev', unit:'RM/kWh', price:1.10, market:1.10, eff:0.90 },
  { key:'ev-dc',      name:'Public DC (~RM1.50/kWh)',         kind:'ev', unit:'RM/kWh', price:1.50, market:1.50, eff:0.95 }
];

// Driving-style multipliers on the listed (combined-cycle) consumption. ASSUMPTIONS, not measurements:
// sustained 110 km/h costs more than the brochure figure, EVs lose proportionally more.
const STYLE = {
  relaxed: { label:'Relaxed (≤90 km/h)',  ice:1.00, ev:1.05 },
  steady:  { label:'Steady (~110 km/h)',  ice:1.10, ev:1.20 },
  fast:    { label:'Fast (120+ km/h)',    ice:1.25, ev:1.40 }
};

// ---------------------------------------------------------------- published fares (Class 1, RM)
// Pairs are symmetric. These override every model. Sources: Motorist.my toll list (updated 22 May 2026),
// klia2.info PLUS fare table (verified 1 Nov 2026), Carsome/Motorist for LPT & Karak Expressway.
const PUBLISHED = [
  ["Sungai Besi","Skudai",33.21,"Motorist.my 2026"],
  ["Sungai Besi","Ayer Keroh",12.87,"Motorist.my 2026"],
  ["Sungai Besi","Juru",44.20,"Motorist.my 2026"],
  ["Jalan Duta","Juru",35.51,"Motorist.my 2026"],
  ["Damansara","Juru",35.26,"Motorist.my 2026"],
  ["KLIA","Nilai",3.36,"klia2.info, Nov 2026"],
  ["KLIA","Kajang",4.92,"klia2.info, Nov 2026"],
  ["KLIA","Seremban",5.41,"klia2.info, Nov 2026"],
  ["KLIA","Subang",5.66,"klia2.info, Nov 2026"],
  ["KLIA","Jalan Duta",7.46,"klia2.info, Nov 2026"],
  ["KLIA","Ayer Keroh",13.04,"klia2.info, Nov 2026"],
  ["KLIA","Tapah",21.24,"klia2.info, Nov 2026"],
  ["KLIA","Simpang Pulai",25.67,"klia2.info, Nov 2026"],
  ["KLIA","Johor Bahru (BSI)",37.46,"klia2.info, Nov 2026"],
  ["KLIA","Juru",40.75,"klia2.info, Nov 2026"],
  ["Karak","Kuantan",19.60,"Motorist.my / Carsome (LPT)"],
  ["Karak","Kuala Terengganu",39.24,"Motorist.my 2026 (LPT1&2)"]
];
// "Jalan Duta to Ipoh RM21.73" does not name the plaza. Used only as a calibration point, assumed Ipoh Selatan.

// Open-system (flat) plazas on the Karak Expressway: paid per plaza passed.
const OPEN_PLAZAS_EAST = { "Gombak": 6.00, "Bentong": 3.50 };

// Road distances (km) that were published rather than hand-entered (KLIA toll plaza, via PLUS).
const DIST_PUBLISHED = [
  ["KLIA","Seremban",42.9],["KLIA","Ayer Keroh",110.9],["KLIA","Ipoh Selatan",234.1],["KLIA","Jalan Duta",58.6]
];

// ---------------------------------------------------------------- calibrated fare curves (RM)
const LINK_SB_DUTA = 8.69;          // 44.20 (Sg Besi–Juru) − 35.51 (Duta–Juru)
const RATE_FALLBACK = 0.1011;       // mean RM/km across the published anchors (was a flat 0.1088)
const CENTRAL_RATE = 7.46 / 55;     // KLIA (km 55) is RM7.46 from Jalan Duta
const SOUTH = [[0,0],[135,12.87],[320,33.21],[340,37.29]];                 // km -> RM from Sungai Besi
const NORTH = [[0,0],[205,21.73],[350,35.51],[500,49.76]];                 // (km+15) -> RM from Jalan Duta; last point extrapolated
const NORTH_CAL_MAX = 350, SOUTH_CAL_MAX = 340;
const EAST_LPT = [[60,0],[240,19.60],[465,39.24]];                         // km -> RM from Karak
const ERR = { published:0, calibrated:0.06, estimate:0.15 };               // typical error used for the range

function pw(pts, x){
  if (x <= pts[0][0]) return pts[0][1];
  for (let i=1;i<pts.length;i++){
    if (x <= pts[i][0]){
      const [x0,y0]=pts[i-1],[x1,y1]=pts[i];
      return y0 + (y1-y0)*(x-x0)/(x1-x0);
    }
  }
  const [x0,y0]=pts[pts.length-2],[x1,y1]=pts[pts.length-1];
  return y1 + (y1-y0)/(x1-x0)*(x-x1);
}
const tollByName = n => TOLLS.find(t => t[0] === n);
const vehicleByName = n => VEHICLES.find(v => v.name === n);
const energyByKey = k => ENERGY.find(e => e.key === k);

function openEast(kmA, kmB){
  const lo=Math.min(kmA,kmB), hi=Math.max(kmA,kmB);
  let sum=0;
  for (const n in OPEN_PLAZAS_EAST){ const k=tollByName(n)[2]; if (k>=lo && k<=hi) sum+=OPEN_PLAZAS_EAST[n]; }
  return sum;
}
// fare from the KL hub (Jalan Duta) to a plaza, and whether that figure sits inside the calibrated range
function hubFare(t){
  const [name, region, km] = t;
  if (region==='North'){ const d=km+15; return { v:pw(NORTH,d), cal:d<=NORTH_CAL_MAX }; }
  if (region==='South'){ return { v:pw(SOUTH,km)+LINK_SB_DUTA, cal:km<=SOUTH_CAL_MAX }; }
  if (region==='East'){ return { v:openEast(0,km)+pw(EAST_LPT,km), cal:km>=60 }; }
  return { v:km*CENTRAL_RATE, cal:false };
}

function tollFare(entryName, exitName){
  const a=tollByName(entryName), b=tollByName(exitName);
  if (!a||!b) return { amount:0, level:'published', note:'' };
  if (a[0]===b[0]) return { amount:0, level:'published', note:'same plaza' };
  const pub = PUBLISHED.find(p => (p[0]===a[0]&&p[1]===b[0])||(p[0]===b[0]&&p[1]===a[0]));
  if (pub) return { amount:pub[2], level:'published', note:pub[3] };

  if (a[1]===b[1]){
    if (a[1]==='South') return { amount:Math.abs(pw(SOUTH,a[2])-pw(SOUTH,b[2])), level:(Math.max(a[2],b[2])<=SOUTH_CAL_MAX?'calibrated':'estimate'), note:'interpolated between published NSE-South fares' };
    if (a[1]==='North') return { amount:Math.abs(pw(NORTH,a[2]+15)-pw(NORTH,b[2]+15)), level:(Math.max(a[2],b[2])+15<=NORTH_CAL_MAX?'calibrated':'estimate'), note:'interpolated between published NSE-North fares' };
    if (a[1]==='East'){
      const lo=Math.min(a[2],b[2]), hi=Math.max(a[2],b[2]);
      return { amount:openEast(lo,hi)+Math.abs(pw(EAST_LPT,a[2])-pw(EAST_LPT,b[2])), level:'calibrated', note:'open plaza fees + LPT interpolated between published fares' };
    }
    return { amount:Math.abs(a[2]-b[2])*CENTRAL_RATE, level:'estimate', note:'Klang Valley / ELITE plazas: no published pair fare for this trip' };
  }
  const ha=hubFare(a), hb=hubFare(b);
  return { amount:ha.v+hb.v, level:'estimate', note:'cross-corridor trip priced via the KL link; confirm with the PLUS calculator' };
}

function distanceKm(entryName, exitName){
  const a=tollByName(entryName), b=tollByName(exitName);
  if (!a||!b||a[0]===b[0]) return 0;
  const pub = DIST_PUBLISHED.find(p => {
    const pa = p[0], pb = p[1];
    return (a[0]===pa&&b[0]===pb)||(a[0]===pb&&b[0]===pa);
  });
  if (pub) return pub[2];
  if (a[1]===b[1]) return Math.abs(a[2]-b[2]);
  return a[2]+b[2]+15;
}

// ---------------------------------------------------------------- full estimate
function estimate(o){
  const v = vehicleByName(o.vehicle), e = energyByKey(o.energy);
  const trips = o.roundTrip ? 2 : 1;
  const km = distanceKm(o.entry, o.exit);
  const t = tollFare(o.entry, o.exit);
  const out = { km:km*trips, trips, toll:t, tollTotal:t.amount*trips, fuel:0, charge:0, subsidy:0, pumpValue:0,
                consUsed:0, unit:v?v.unit:'', litres:0, kwhWall:0, warn:[] };
  if (!v||!e||km<=0){ out.total=out.tollTotal; out.low=out.high=out.total; return out; }
  if (v.fuel!==e.kind){ out.warn.push('This vehicle cannot use '+e.name+'.'); }

  const own = (typeof o.ownCons==='number' && o.ownCons>0) ? o.ownCons : null;
  const st = STYLE[o.style] || STYLE.steady;
  const cons = own!==null ? own : v.cons * (v.fuel==='ev' ? st.ev : st.ice);
  out.consUsed = cons; out.ownCons = own!==null;
  const energyUnits = out.km/100*cons;                    // L or kWh at the tank / battery
  let cost = 0;
  if (e.kind==='ev'){
    out.kwhWall = energyUnits / e.eff;                    // FIX: charging losses — you pay for wall kWh, not battery kWh
    cost = out.kwhWall*e.price;
    if (e.home) out.fuel = cost; else out.charge = cost;
    out.pumpValue = cost;
  } else {
    out.litres = energyUnits;
    if (e.key==='ron95-budi'){
      const left = (typeof o.budiLeft==='number' && o.budiLeft>=0) ? o.budiLeft : Infinity;   // FIX: monthly BUDI95 litre cap
      const sub = Math.min(energyUnits,left), rest = energyUnits-sub;
      cost = sub*e.price + rest*e.market;
      out.subsidy = sub*(e.market-e.price);
      out.pumpValue = energyUnits*e.market;
      out.litresAtMarket = rest;
    } else { cost = energyUnits*e.price; out.pumpValue = cost; }
    out.fuel = cost;
  }
  out.total = out.tollTotal + out.fuel + out.charge;
  const te = ERR[t.level], fe = own!==null ? 0.05 : 0.10;
  out.low  = out.tollTotal*(1-te) + (out.fuel+out.charge)*(1-fe);
  out.high = out.tollTotal*(1+te) + (out.fuel+out.charge)*(1+fe);
  return out;
}

// ---------------------------------------------------------------- rest areas (unchanged logic)
function directionLabel(region, dir){
  if(region==="North") return dir==="away" ? "Northbound" : "Southbound";
  if(region==="Central"||region==="South") return dir==="away" ? "Southbound" : "Northbound";
  if(region==="East") return dir==="away" ? "Towards East Coast" : "Towards KL";
  return "";
}
function restAreasOnRoute(entryName, exitName){
  const entry=tollByName(entryName), exit=tollByName(exitName);
  if(!entry||!exit) return [];
  const eR=entry[1], eK=entry[2], xR=exit[1], xK=exit[2];
  if(eR===xR){
    const goingAway = eK<=xK, lo=Math.min(eK,xK), hi=Math.max(eK,xK);
    return REST_AREAS.filter(r => r[1]===eR && r[3]===(goingAway?"away":"towards") && r[2]>=lo && r[2]<=hi)
                     .sort((a,b)=> goingAway ? a[2]-b[2] : b[2]-a[2]);
  }
  const entrySide = REST_AREAS.filter(r => r[1]===eR && r[3]==="towards" && r[2]<=eK).sort((a,b)=>b[2]-a[2]);
  const exitSide  = REST_AREAS.filter(r => r[1]===xR && r[3]==="away"    && r[2]<=xK).sort((a,b)=>a[2]-b[2]);
  return entrySide.concat(exitSide);
}

const api = { FUEL_FALLBACK, TOLLS, VEHICLES, ENERGY, STYLE, PUBLISHED, REST_AREAS, ERR,
              tollByName, vehicleByName, energyByKey, tollFare, distanceKm, estimate,
              restAreasOnRoute, directionLabel };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
