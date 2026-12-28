/**** mappingAS GEE 2.5.0 - module "redlist": Red List tab
 * Section 28: assessment settings, species data and all criteria (A-E in the order of the IUCN summary sheet) with instant recalculation.
 * Loaded by the main script (app): define() registers the functions of this module in the shared namespace MAS,
 * run() executes its statements (interface widgets, tables, state) after every module has been defined, in the
 * original order of the app. Functions of other modules and shared state are reached as MAS.name.
 * Uses: batch, layout, run, tabs, records, iucn_calc, utils, iucn_coding, config, habitat, documents
 * Shared state created here: -
 ****/

// ============================================================================
// 28. RED LIST TAB: assessment settings and species data (instant recalculation), all criteria
//     with plausible ranges, record checks, IUCN coded fields, checklist, narratives and files
// ============================================================================

var MAS = null;   // shared namespace, set by define()

exports.define = function (ns) {
  MAS = ns;
  MAS.refreshRedList = refreshRedList;
  MAS.rlHead = rlHead;
  MAS.rlSmall = rlSmall;
  MAS.renderRedListTab = renderRedListTab;
};

exports.run = function () {

};

function refreshRedList(R) {
  if (MAS.stale(R) || !R.rendered) return;
  if (MAS.CURRENT_TAB !== 'Red List') { MAS.renderOne(R, 'Red List', renderRedListTab); MAS.renderOne(R, 'Summary', MAS.renderAssessmentTab); return; }
  if (R.rlBanner) MAS.uiLater(function () {
    R.rlBanner.clear();
    R.rlBanner.add(ui.Button({label: '↻ New evidence loaded (habitat, threats, climate, IUCN coding or model) - refresh this tab',
      style: {color: '#1a5fb4'}, onClick: function () { MAS.uiLater(function () { renderRedListTab(R); }); }}));
  });
}
function rlHead(T, t) { return MAS.tabAdd(T, ui.Label(t, {fontWeight: 'bold', fontSize: '14px', margin: '14px 8px 2px 8px', color: '#1f3a5f'})); }
function rlSmall(t, col) { return ui.Label(t, {fontSize: '12px', color: col || '#444', whiteSpace: 'pre-wrap'}); }
function renderRedListTab(R) {
  var T = 'Red List', r = MAS.RL(R);
  R.assess = R.assess || {decline: false, fluct: false, frag: false};
  MAS.TABS[T].clear();
  MAS.tabHead(T, 'IUCN Red List assessment - ' + R.cfg.species);
  R.rlBanner = ui.Panel(); MAS.tabAdd(T, R.rlBanner);
  MAS.tabNote(T, 'Everything here recalculates at once (no new run). Parameters follow the IUCN Red List Categories and Criteria 3.1, the Guidelines ' +
    '(sections 3-12), the Required and Recommended Supporting Information and the Documentation Standards. Inputs that the satellite data cannot ' +
    'give (population size, generation length, dispersal...) are yours to type. Codes are suggestions: confirm each before entering it in SIS.');
  var W = MAS.rlAuto(R), DEF = '#1f3a5f';
  var OUT = {sum: ui.Panel(), A: ui.Panel(), Bsize: ui.Panel(), B: ui.Panel(), C: ui.Panel(), D: ui.Panel(), E: ui.Panel(), gl: ui.Panel(), coded: ui.Panel(), check: ui.Panel(), narr: ui.Panel(), recs: ui.Panel()};
  var pending = false;
  function changed() {
    if (pending) return;
    pending = true;
    MAS.uiLater(function () { pending = false; fill(); if (MAS.CURRENT_TAB === 'Red List') MAS.renderOne(R, 'Summary', MAS.renderAssessmentTab); });
  }
  function nbox(key, ph, w) {
    return ui.Textbox({placeholder: ph, value: isFinite(r[key]) ? String(r[key]) : '', style: {width: w || '90px'},
      onChange: function (v) { r[key] = MAS.toNum(v); changed(); }});
  }
  function tbox(key, ph, w) { return ui.Textbox({placeholder: ph, value: r[key] || '', style: {width: w || '200px'}, onChange: function (v) { r[key] = v; changed(); }}); }
  function chk(obj, key, label, man) {   // man: key of a box that is ticked from the evidence until the assessor changes it
    return ui.Checkbox({label: label, value: !!obj[key], style: {fontSize: '12px'}, onChange: function (v) { obj[key] = v; if (man) r.man[man] = true; changed(); }});
  }
  function sh(t) { MAS.tabAdd(T, ui.Label(t, {fontSize: '12px', fontWeight: 'bold', color: '#333', margin: '8px 8px 0 8px'})); }
  function ev(t, ok) { return ui.Label(t, {fontSize: '11px', color: ok ? '#1f6b2f' : '#6a6a6a', margin: '0 8px 4px 30px', whiteSpace: 'pre-wrap'}); }
  function item(obj, key, label, man, why) { MAS.tabAdd(T, chk(obj, key, label, man)); if (why) MAS.tabAdd(T, ev(why[1], why[0])); }
  function lvl(v, t, le) {   // the highest category whose threshold the value meets
    if (!isFinite(v)) return '-';
    var c = ['CR', 'EN', 'VU'].filter(function (L) { return le ? v <= t[L] : v < t[L]; })[0];
    return c || 'none';
  }
  function thrTable(rows) {
    return MAS.tableChart([['', 'string'], ['CR', 'string'], ['EN', 'string'], ['VU', 'string'], ['This taxon', 'string'], ['Meets', 'string']], rows);
  }
  function res(t) { return ui.Label(t, {fontSize: '13px', fontWeight: 'bold', color: '#7a1f00', whiteSpace: 'pre-wrap'}); }
  function sel(key, items, w) { return ui.Select({items: items, value: r[key], style: {width: w || '260px'}, onChange: function (v) { r[key] = v; changed(); }}); }
  function lab(t) { return ui.Label(t, {fontSize: '12px', color: '#333', margin: '6px 4px 0 8px'}); }

  // ---------------- result
  rlHead(T, '1. Category - all criteria, best estimate and plausible range');
  MAS.tabAdd(T, OUT.sum);

  // ---------------- settings
  rlHead(T, '2. Assessment settings');
  MAS.tabAdd(T, MAS.cardRow([lab('Scope'), sel('scope', ['Global', 'Regional', 'Subpopulation'], '120px'), lab('Attitude to uncertainty'),
    sel('attitude', [{label: 'Best estimate (mid-point)', value: 'BEST'}, {label: 'Precautionary (highest plausible)', value: 'PRECAUTIONARY'},
      {label: 'Evidentiary (lowest plausible)', value: 'EVIDENTIARY'}], '230px')]));
  MAS.tabAdd(T, MAS.cardRow([chk(r, 'ddRule', 'Data Deficient when every category from LC to CR is plausible (Guidelines 4.10.8, 10.1)')]));
  MAS.tabAdd(T, rlSmall('Guidelines 3.2: use plausible ranges; a precautionary but realistic attitude is recommended. RAMAS notation: EN (CR-VU) = ' +
    'best estimate with its plausible range; CR* (CR-VU) = highest category chosen by precaution. If the best estimate is LC but the range ' +
    'reaches a threatened category the taxon is NT.'));
  MAS.tabAdd(T, MAS.cardRow([lab('Assessor(s)'), tbox('assessors', 'Surname, I.'), lab('Reviewer(s)'), tbox('reviewers', 'Surname, I.')]));
  MAS.tabAdd(T, MAS.cardRow([lab('Contributors'), tbox('contributors', ''), lab('Compiler / map citation'), tbox('compiler', 'name or institution')]));
  MAS.tabAdd(T, MAS.cardRow([lab('Common name'), tbox('commonName', 'English common name', '180px')]));
  MAS.tabAdd(T, rlSmall('Sections 4-8 follow the IUCN summary sheet of the five criteria. Boxes are ticked from the evidence shown under each one ' +
    '(green = supports it); a box you change keeps your choice in later refreshes and runs of this species.', DEF));
  MAS.tabAdd(T, MAS.cardRow([ui.Button({label: 'Reset the boxes to the evidence', onClick: function () {
    r.man = {}; MAS.uiLater(function () { renderRedListTab(R); MAS.renderOne(R, 'Summary', MAS.renderAssessmentTab); }); }})]));

  // ---------------- generation length
  rlHead(T, '3. Generation length (Guidelines 4.4) and time windows');
  MAS.tabAdd(T, MAS.cardRow([sel('glMethod', MAS.GL_METHODS, '360px')]));
  MAS.tabAdd(T, MAS.cardRow([lab('GL (yr)'), nbox('glDirect', 'years', '70px'), lab('Age 1st repr.'), nbox('glAfr', 'years', '70px'),
    lab('Adult mortality /yr'), nbox('glMort', '0-1', '60px')]));
  MAS.tabAdd(T, MAS.cardRow([lab('Reproductive lifespan'), nbox('glRepro', 'years', '70px'), lab('z'), nbox('glZ', '0.29', '50px'),
    lab('Juvenile period'), nbox('glJuv', 'years', '60px'), lab('Seed-bank half-life'), nbox('glSeed', 'years', '60px')]));
  MAS.tabAdd(T, OUT.gl);

  // ---------------- A. Population size reduction (summary sheet: A1-A4, then the basis (a)-(e))
  rlHead(T, '4. Criterion A - Population size reduction');
  MAS.tabAdd(T, rlSmall('Population reduction measured over the longer of 10 years or 3 generations, based on any of A1 to A4. ' +
    'A1: CR ≥ 90%, EN ≥ 70%, VU ≥ 50%. A2, A3 and A4: CR ≥ 80%, EN ≥ 50%, VU ≥ 30%.', DEF));
  sh('Sub-criteria (tick every one that applies)');
  item(r.aSubs, 'A1', 'A1 - reduction in the past where the causes are clearly reversible AND understood AND have ceased', 'aSubs.A1',
    [false, 'all three conditions below are needed; otherwise the A2 thresholds are used']);
  MAS.tabAdd(T, MAS.cardRow([lab('A1 conditions:'), chk(r, 'a1rev', 'reversible'), chk(r, 'a1und', 'understood'), chk(r, 'a1ceased', 'ceased')]));
  item(r.aSubs, 'A2', 'A2 - reduction in the past where the causes may not have ceased OR may not be understood OR may not be reversible', 'aSubs.A2', W['aSubs.A2']);
  item(r.aSubs, 'A3', 'A3 - reduction projected, inferred or suspected in the future (max. 100 years); (a) cannot be used', 'aSubs.A3', W['aSubs.A3']);
  MAS.tabAdd(T, MAS.cardRow([chk(r, 'sdmA3', 'A3: combine the habitat trend with the bioclimate model (Bioclimate model tab)')]));
  item(r.aSubs, 'A4', 'A4 - reduction over a window that includes past and future (max. 100 years in the future); causes may not have ceased, be understood or be reversible',
    'aSubs.A4', [false, 'set the years of the window before now (default: half of it)']);
  MAS.tabAdd(T, MAS.cardRow([lab('A4: years before now'), nbox('a4Back', 'W/2', '60px')]));
  sh('Based on any of the following');
  item(r.aBasis, 'a', '(a) direct observation [except A3]', 'aBasis.a', [false, 'counts of individuals over time (not from satellite data)']);
  item(r.aBasis, 'b', '(b) an index of abundance appropriate to the taxon', 'aBasis.b', [false, 'monitoring data']);
  item(r.aBasis, 'c', '(c) a decline in area of occupancy (AOO), extent of occurrence (EOO) and/or habitat quality', 'aBasis.c', W['aBasis.c']);
  item(r.aBasis, 'd', '(d) actual or potential levels of exploitation', 'aBasis.d', [false, 'use and trade data']);
  item(r.aBasis, 'e', '(e) effects of introduced taxa, hybridization, pathogens, pollutants, competitors or parasites', 'aBasis.e', [false, 'field or literature data']);
  sh('Reduction from the habitat (AOH) series');
  MAS.tabAdd(T, MAS.cardRow([lab('Pattern of decline'), sel('aPattern', [{label: 'Exponential (default)', value: 'EXP'}, {label: 'Linear', value: 'LIN'}], '170px'),
    lab('Population response z (N ∝ AOH^z)'), nbox('aZ', '1', '50px'), lab('Qualifier'), sel('aQual', ['observed', 'estimated', 'inferred', 'suspected'], '110px')]));
  MAS.tabAdd(T, rlSmall('Guidelines 4.5: a model is fitted to every habitat value in the window (not only the end points); when the window is longer ' +
    'than the data the fitted pattern is extrapolated. Guidelines 5.8: population may not decline in proportion to habitat - z < 1 when the species ' +
    'persists in degraded land, z > 1 when it needs large or interior patches.'));
  MAS.tabAdd(T, OUT.A);

  // ---------------- B. Geographic range (summary sheet: B1, B2, then at least 2 of (a), (b), (c))
  rlHead(T, '5. Criterion B - Geographic range');
  MAS.tabAdd(T, rlSmall('B1 extent of occurrence (EOO): CR < 100 km², EN < 5,000 km², VU < 20,000 km². B2 area of occupancy (AOO): CR < 10 km², ' +
    'EN < 500 km², VU < 2,000 km². AND at least 2 of the 3 conditions (a), (b), (c).', DEF));
  MAS.tabAdd(T, OUT.Bsize);
  var cs = MAS.cellSummary(R), per = MAS.recordPeriods(R), dv = MAS.declineEvidence(R), lr = MAS.locRange(R), lt = lr.t;
  sh('(a) Severely fragmented OR number of locations: CR = 1, EN ≤ 5, VU ≤ 10');
  item(R.assess, 'frag', 'Severely fragmented: most (> 50%) of the AOO in small, isolated habitat patches (Guidelines 4.8)', 'assess.frag', W['assess.frag']);
  MAS.tabAdd(T, ev('Number of locations: ' + R.loc.n + ' (' + R.loc.method + '); plausible ' + lr.min + '-' + (isFinite(lr.max) ? lr.max : 'not applicable') +
    '. By threat (Guidelines 4.11): ' + (!lt ? 'per-cell land cover still loading' : lt.skipped ? 'not computed (' + lt.nCells + ' cells)' :
      lt.none ? 'no converted land (≥ 5%) in any occupied cell - if no other plausible threat exists, locations do not apply and (a) is met only by fragmentation' :
        lt.n + ' (' + lt.nAff + ' of ' + lt.nCells + ' cells with converted land): ' + lt.parts.map(function (p) {
          return p.name + (p.strict ? ' in strict PAs' : '') + ' ' + p.cells + ' cells -> ' + p.loc; }).join('; ') +
        (lt.unaffPct > 50 ? '. WARNING: ' + MAS.fmt(lt.unaffPct, 0) + '% of the cells have no converted land: document the threat used for them' : '')) +
    '. Most serious plausible threat: ' + (MAS.mostSeriousThreat(R) ? MAS.mostSeriousThreat(R).code + ' ' + MAS.mostSeriousThreat(R).name : 'none coded yet') + '.', isFinite(R.loc.n) && R.loc.n <= 10));
  sh('(b) Continuing decline observed, estimated, inferred or projected in any of');
  item(r.bDec, 'i', '(i) extent of occurrence', 'bDec.i', [false, per.historical.n && isFinite(per.current.eoo) && per.all.eoo > 0 ? 'EOO of the current records is ' +
    MAS.fmt(100 * per.current.eoo / per.all.eoo, 0) + '% of the EOO of all records (tick only if the historical sites are lost, not just unsurveyed)' : 'no dated historical records to compare']);
  item(r.bDec, 'ii', '(ii) area of occupancy', 'bDec.ii', W['bDec.ii']);
  item(r.bDec, 'iii', '(iii) area, extent and/or quality of habitat', 'bDec.iii', [W['bDec.iii'][0], W['bDec.iii'][1] +
    dv.items.filter(function (e) { return !e.strong; }).map(function (e) { return '\nsupporting: ' + e.text; }).join('') + (dv.pending.length ? '\nstill loading: ' + dv.pending.join(', ') : '')]);
  var ongoing = MAS.threatCoding(R).filter(function (t) { return t.timing === 'Ongoing' && /declines/.test(t.severity) && !/Negligible/.test(t.severity); });
  item(r.bDec, 'iv', '(iv) number of locations or subpopulations', 'bDec.iv', [false, (cs && cs.lost ? cs.lost + ' occupied cells lost all habitat since ' + R.yA + '; ' : '') +
    (ongoing.length ? 'ongoing threats causing declines: ' + ongoing.map(function (t) { return t.code + ' ' + t.name; }).join('; ') : 'no ongoing threat causing declines coded') +
    ' - tick if sites have been or will be lost']);
  item(r.bDec, 'v', '(v) number of mature individuals', 'bDec.v', W['bDec.v']);
  sh('(c) Extreme fluctuations in any of');
  MAS.tabAdd(T, MAS.cardRow([chk(r.bFl, 'i', '(i) extent of occurrence', 'bFl.i'), chk(r.bFl, 'ii', '(ii) area of occupancy', 'bFl.ii'),
    chk(r.bFl, 'iii', '(iii) number of locations or subpopulations', 'bFl.iii'), chk(r.bFl, 'iv', '(iv) number of mature individuals', 'bFl.iv')]));
  MAS.tabAdd(T, ev('Changes of about 10-fold, rapid and frequent (Guidelines 4.7): not detectable in annual land cover; needs field data.', false));
  sh('Uncertainty');
  MAS.tabAdd(T, MAS.cardRow([chk(r, 'bCertain', 'EOO/AOO estimates are highly certain (NT margin 10% instead of 50%)')]));
  MAS.tabAdd(T, MAS.cardRow([chk(r, 'bPlaus', 'An inferred decline (b) left unticked and the threat-based locations set the highest plausible category (Guidelines 3.2.4)')]));
  MAS.tabAdd(T, OUT.B);

  // ---------------- C. Small population size and decline
  rlHead(T, '6. Criterion C - Small population size and decline');
  MAS.tabAdd(T, rlSmall('Number of mature individuals: CR < 250, EN < 2,500, VU < 10,000, AND at least one of C1 or C2.', DEF));
  MAS.tabAdd(T, MAS.cardRow([lab('Mature individuals: best'), nbox('nBest', 'N'), lab('min'), nbox('nMin', 'N'), lab('max'), nbox('nMax', 'N')]));
  MAS.tabAdd(T, ev('Satellite data cannot give the number of mature individuals: C and D stay "not assessed" until you type it (also used by D).', false));
  sh('C1. An observed, estimated or projected continuing decline of at least (up to a max. of 100 years in the future)');
  MAS.tabAdd(T, MAS.cardRow([lab('CR: 25% in 3 years or 1 generation'), nbox('c1g1', '%', '55px'), lab('EN: 20% in 5 years or 2 generations'), nbox('c1g2', '%', '55px'),
    lab('VU: 10% in 10 years or 3 generations'), nbox('c1g3', '%', '55px')]));
  sh('C2. An observed, estimated, projected or inferred continuing decline AND at least 1 of the following 3 conditions');
  item(r, 'c2decline', 'Continuing decline in the number of mature individuals', 'c2decline', [false, 'when ticked, (b)(v) of criterion B is ticked too']);
  MAS.tabAdd(T, MAS.cardRow([lab('(a)(i) mature individuals in each subpopulation (the largest): CR ≤ 50, EN ≤ 250, VU ≤ 1,000'), nbox('c2ai', 'N', '70px')]));
  MAS.tabAdd(T, ev('The run delimited ' + (R.subpop ? R.subpop.n : '?') + ' subpopulations (Map tab).', false));
  MAS.tabAdd(T, MAS.cardRow([lab('(a)(ii) % of mature individuals in one subpopulation: CR 90-100%, EN 95-100%, VU 100%'), nbox('c2aii', '%', '55px')]));
  MAS.tabAdd(T, MAS.cardRow([chk(r, 'c2b', '(b) extreme fluctuations in the number of mature individuals')]));
  MAS.tabAdd(T, OUT.C);

  // ---------------- D. Very small or restricted population
  rlHead(T, '7. Criterion D - Very small or restricted population');
  MAS.tabAdd(T, rlSmall('D. Number of mature individuals: CR < 50, EN < 250; VU D1 < 1,000. D2 (VU only): restricted area of occupancy (typically AOO < 20 km²) ' +
    'or number of locations (typically ≤ 5) with a plausible future threat that could drive the taxon to CR or EX in a very short time.', DEF));
  MAS.tabAdd(T, ev('D and D1 use the mature individuals of section 6.', false));
  sh('D2');
  var small = R.aoo.areaKm2 < MAS.THR.D2.aoo || R.loc.n <= MAS.THR.D2.loc;
  MAS.tabAdd(T, ev('AOO ' + R.aoo.areaKm2 + ' km² (' + (R.aoo.areaKm2 < MAS.THR.D2.aoo ? '< 20 km²' : 'not < 20 km²') + '); ' + R.loc.n + ' locations (' +
    (R.loc.n <= MAS.THR.D2.loc ? '≤ 5' : 'more than 5') + ') -> restricted range ' + (small ? 'met' : 'not met'), small));
  item(r, 'd2threat', 'A plausible future threat could drive the taxon to CR or EX in a very short time (1-2 generations)', 'd2threat',
    [false, 'never ticked by the app (Guidelines 8: the AOO or the number of locations alone is not enough). Evidence: continuing decline ' + dv.state.toLowerCase() +
      (ongoing.length ? '; ongoing threats ' + ongoing.map(function (t) { return t.code; }).join(', ') : '') + '. Tick it if the threat (e.g. urban expansion, clearing, fire, ' +
      'landslides) could act within 1-2 generations (or 3-5 years) of the event.']);
  MAS.tabAdd(T, OUT.D);

  // ---------------- E. Quantitative analysis
  rlHead(T, '8. Criterion E - Quantitative analysis');
  MAS.tabAdd(T, rlSmall('Probability of extinction in the wild: CR ≥ 50% in 10 years or 3 generations, EN ≥ 20% in 20 years or 5 generations ' +
    '(whichever is longer, max. 100 years), VU ≥ 10% in 100 years.', DEF));
  MAS.tabAdd(T, MAS.cardRow([lab('CR: % in 10 yr / 3 gen'), nbox('pE3', '%', '55px'), lab('EN: % in 20 yr / 5 gen'), nbox('pE5', '%', '55px'),
    lab('VU: % in 100 yr'), nbox('pE100', '%', '55px')]));
  MAS.tabAdd(T, ev('Needs a quantitative model (PVA); the Records and Surveys / Threats models for Possibly Extinct (Guidelines 11.3) need survey data and are not computed here.', false));
  MAS.tabAdd(T, OUT.E);

  // ---------------- records
  rlHead(T, '9. Records - checks and dates');

  MAS.tabAdd(T, MAS.cardRow([lab('Current records = since year'), nbox('since', String(MAS.THIS_YEAR - 30), '70px'),
    ui.Button({label: 'Put records with errors in "Exclude records" (then press Assess)', onClick: function () {
      var ids = MAS.recordFlags(R).filter(function (f) { return f.error; }).map(function (f) { return f.id; });
      var cur = MAS.parseIds(MAS.excludeBox.getValue());
      MAS.excludeBox.setValue(MAS.uniq(cur.concat(ids)).sort(function (a, b) { return a - b; }).join(', '));
      MAS.setStatus(ids.length ? 'Records ' + ids.join(', ') + ' added to "Exclude records". Press Assess to recompute.' : 'No record with errors.');
    }})]));
  MAS.tabAdd(T, MAS.cardRow([ui.Button({label: 'Put historical records (before the year above) in "Exclude records"', onClick: function () {
    var ids = R.all.filter(function (x) { return isFinite(x.year) && x.year < r.since; }).map(function (x) { return x.id; });
    MAS.excludeBox.setValue(MAS.uniq(MAS.parseIds(MAS.excludeBox.getValue()).concat(ids)).sort(function (a, b) { return a - b; }).join(', '));
    MAS.setStatus(ids.length ? 'Historical records ' + ids.join(', ') + ' added to "Exclude records" (EOO and AOO from current occurrences, Guidelines 4.9-4.10). Press Assess.' : 'No dated record before ' + r.since + '.');
  }})]));
  MAS.tabAdd(T, OUT.recs);

  // ---------------- taxon
  rlHead(T, '10. Taxon, system and use');
  var sys = MAS.systemSuggest(R);
  MAS.tabAdd(T, MAS.cardRow([lab('Kingdom'), sel('kingdom', [{label: 'Plantae', value: 'PLANTAE'}, {label: 'Animalia', value: 'ANIMALIA'}, {label: 'Fungi', value: 'FUNGI'}], '110px'),
    lab('Plant growth form (required for plants)'), sel('growthForm', MAS.PLANT_FORMS, '190px')]));
  MAS.tabAdd(T, MAS.cardRow([lab('System'), chk(r, 'sysT', 'Terrestrial'), chk(r, 'sysF', 'Freshwater (inland waters)'), chk(r, 'sysM', 'Marine')]));
  MAS.tabAdd(T, rlSmall('Suggestion: ' + (sys.freshwater ? 'Freshwater too - ' + MAS.fmt(sys.pctWet, 0) + '% of the records in water, wetland or flooded classes.' :
    'Terrestrial (' + MAS.fmt(sys.pctWet, 0) + '% of the records in water, wetland or flooded classes).')));
  MAS.tabAdd(T, MAS.cardRow([lab('Use and trade (General Use and Trade 1.0)'), sel('useTrade', MAS.USE_TRADE, '260px')]));
  MAS.tabAdd(T, rlSmall('Use and trade cannot be read from satellite data: record end uses and scale (subsistence, national, international) in SIS.'));

  // ---------------- coded fields
  rlHead(T, '11. IUCN coded fields (classification schemes)');
  MAS.tabAdd(T, OUT.coded);
  var incl = ui.Panel();
  MAS.tabAdd(T, rlSmall('Include in the files (habitats, threats, actions):'));
  MAS.tabAdd(T, incl);
  var ovNow = MAS.rlCategories(R);
  var inclRow = function (items, title) {
    if (!items.length) return;
    var p = ui.Panel(null, ui.Panel.Layout.flow('horizontal', true));
    p.add(ui.Label(title, {fontSize: '12px', fontWeight: 'bold', margin: '6px 4px 0 8px'}));
    items.forEach(function (it) {
      p.add(ui.Checkbox({label: it.code, value: it.on, style: {fontSize: '12px'}, onChange: function (v) { r.sel[it.key] = v; changed(); }}));
    });
    incl.add(p);
  };
  inclRow(MAS.habitatCoding(R), 'Habitats');
  inclRow(MAS.threatCoding(R), 'Threats');
  inclRow(MAS.actionsNeeded(R, ovNow.category), 'Actions needed');
  inclRow(MAS.researchNeeded(R, ovNow.category), 'Research needed');
  MAS.tabAdd(T, MAS.cardRow([lab('Current population trend'), sel('popTrend', [{label: 'Automatic (from the AOH trend)', value: 'AUTO'}, {label: 'Increasing', value: 'Increasing'}, {label: 'Decreasing', value: 'Decreasing'}, {label: 'Stable', value: 'Stable'}, {label: 'Unknown', value: 'Unknown'}], '220px')]));

  // ---------------- checklist and narratives
  rlHead(T, '12. Pre-submission checklist (Documentation Standards 5)');
  MAS.tabAdd(T, OUT.check);
  rlHead(T, '13. Narrative drafts for SIS (English; actual estimates, not thresholds)');
  MAS.tabAdd(T, OUT.narr);

  // ---------------- files
  rlHead(T, '14. Files');
  var fp = ui.Panel();
  MAS.tabAdd(T, MAS.cardRow([
    ui.Button({label: 'Supplementary information (Word)', onClick: function () { MAS.docDownload(fp, MAS.safeName(R.cfg.species) + '_supplementary_information.doc', MAS.supplementaryDoc(R)); }}),
    ui.Button({label: 'SIS coded tables (CSV)', onClick: function () { MAS.fileLink(fp, MAS.safeName(R.cfg.species) + '_SIS_coding.csv', MAS.sisCSV(R), 'text/csv'); }})]));
  MAS.tabAdd(T, MAS.cardRow([
    ui.Button({label: 'Records with IUCN point attributes (CSV)', onClick: function () { MAS.fileLink(fp, MAS.safeName(R.cfg.species) + '_IUCN_points.csv', MAS.csvOf(MAS.IUCN_POINT_COLS, MAS.iucnPointRows(R)), 'text/csv'); }}),
    ui.Button({label: 'EOO, AOO cells and records with IUCN attributes (GeoJSON)', onClick: function () { MAS.fileLink(fp, MAS.safeName(R.cfg.species) + '_IUCN_map.geojson', MAS.iucnGeoJSON(R), 'application/geo+json', 'Open in QGIS and save as shapefile if SIS asks for one.'); }})]));
  MAS.tabAdd(T, fp);

  // ---------------- fill the output panels
  function fill() {
    var ov = MAS.rlCategories(R), gl = MAS.genLength(R);
    // summary
    OUT.sum.clear();
    var col = MAS.IUCN_COLORS[ov.category] || '#cccccc', dark = ['CR', 'EN', 'DD', 'NA'].indexOf(ov.category) < 0 ? '#000000' : '#ffffff';
    OUT.sum.add(ui.Label(ov.category + ' - ' + (MAS.IUCN_CAT_NAME[ov.category] || ''), {fontSize: '20px', fontWeight: 'bold', color: ov.category === 'CR' || ov.category === 'EN' ? '#ffffff' : '#000000',
      backgroundColor: col, padding: '6px 12px', margin: '4px 8px'}));
    OUT.sum.add(ui.Label(ov.code + '   |   notation ' + ov.notation, {fontSize: '14px', fontWeight: 'bold', color: '#222', margin: '2px 8px'}));
    if (ov.rule) OUT.sum.add(rlSmall(ov.rule, '#7a1f00'));
    if (ov.dd && !r.ddRule) OUT.sum.add(rlSmall('Every category from LC to CR is plausible: consider Data Deficient (Guidelines 10.3).', '#7a1f00'));
    OUT.sum.add(MAS.tableChart([['Criterion', 'string'], ['Result', 'string'], ['Best', 'string'], ['Lowest plausible', 'string'], ['Highest plausible', 'string']],
      ov.crit.map(function (c) { return [c.k, c.code, c.best, c.low, c.high]; })));
    OUT.sum.add(rlSmall('Best estimate ' + ov.best + ', plausible ' + ov.low + ' to ' + ov.high + ', attitude ' + r.attitude.toLowerCase() + ' -> ' + ov.category +
      '. The category is the highest reached by any criterion (Guidelines 2.2); all criteria met at that category are listed.' + (dark ? '' : '')));
    // generation length
    OUT.gl.clear();
    OUT.gl.add(rlSmall('Generation length: ' + (isFinite(gl.gl) ? MAS.fmt(gl.gl, 2) + ' years - ' + gl.how : 'not given (Criterion A uses the minimum 10-year window; C1 periods use years)') +
      '\nCriterion A window: ' + MAS.windowYears(R) + ' years (max of 10 years and 3 generations; future part at most 100 years).' +
      (R.cfg.genLen > 0 && isFinite(gl.gl) && Math.abs(gl.gl - R.cfg.genLen) > 1e-9 ? '\nThe run used ' + R.cfg.genLen + ' years (left panel 4b) for its key years; the window here is recomputed from the fitted series.' : '')));
    // A: one row per ticked sub-criterion, against its thresholds
    OUT.A.clear();
    var A = ov.A, TH = MAS.THR;
    if (A.subs && A.subs.length) OUT.A.add(thrTable(A.subs.map(function (a) {
      var t = TH[a.thrSub];
      return [a.sub + a.letters + (a.thrSub !== a.sub ? ' (A2 thresholds)' : ''), '≥ ' + t.CR + '%', '≥ ' + t.EN + '%', '≥ ' + t.VU + '%',
        isFinite(a.reduction) ? MAS.redText(a.reduction) + ' (' + MAS.redText(a.redLow) + ' to ' + MAS.redText(a.redHigh) + '), ' + a.from + '-' + a.to : 'not computed', a.category];
    })));
    if (A.E || A.A) {
      OUT.A.add(MAS.tableChart([['Extent', 'string'], ['Years in fit', 'string'], ['Observed %', 'number'], ['Exponential %', 'number'], ['Linear %', 'number'],
        ['Best habitat %', 'number'], ['Population % (z)', 'number']],
        [A.E, A.A].filter(function (x) { return x; }).map(function (m) {
          return [m.scope + ' AOH', m.fit.from + '-' + m.fit.to + ' (' + m.fit.n + ')', isFinite(m.obs) ? MAS.round(m.obs, 2) : null, isFinite(m.exp) ? MAS.round(m.exp, 2) : null,
            isFinite(m.lin) ? MAS.round(m.lin, 2) : null, isFinite(m.best) ? MAS.round(m.best, 2) : null, isFinite(MAS.popRed(m.best, A.z)) ? MAS.round(MAS.popRed(m.best, A.z), 2) : null]; })));
    }
    OUT.A.add(res('Criterion A: ' + A.code + (A.subs && A.subs.length ? ' - led by ' + A.sub + ': ' + (isFinite(A.reduction) ? MAS.redText(A.reduction) + ' (' + A.qualifier +
      '; plausible ' + MAS.redText(A.redLow) + ' to ' + MAS.redText(A.redHigh) + ')' : 'not computed') + ' over ' + A.window + ' years, ' + A.from + '-' + A.to +
      (A.short ? ' (extrapolated beyond the land-cover series)' : '') : '') +
      (A.sdm ? '\nBioclimate model: ' + MAS.fmt(A.sdm.best, 1) + '% (range ' + MAS.fmt(A.sdm.lo, 1) + ' to ' + MAS.fmt(A.sdm.hi, 1) + '%)' : '') + (A.note ? '\n' + A.note : '')));
    OUT.A.add(rlSmall('NT from ' + TH.A2.NT + '% (A2-A4) or ' + TH.A1.NT + '% (A1) (Guidelines 10.1 examples). AOH = ' + MAS.aohLabel(R) + '.'));
    // B: B1 and B2 against the thresholds, then the conditions
    var B = ov.B, up = MAS.aooUpper(R), lr2 = ov.locs, sc = MAS.aooScales(R), ah = MAS.alphaHull(R, 2);
    OUT.Bsize.clear();
    OUT.Bsize.add(thrTable([
      ['B1 EOO (km²)', '< 100', '< 5,000', '< 20,000', MAS.fmt(B.eoo, 1) + (B.eoo !== R.eooKm2 ? ' (raised to the AOO)' : ''), lvl(B.eoo, TH.B1)],
      ['B2 AOO (km²)', '< 10', '< 500', '< 2,000', R.aoo.areaKm2 + ' (upper bound ' + MAS.fmt(up, 0) + ')', lvl(R.aoo.areaKm2, TH.B2) + (lvl(up, TH.B2) !== lvl(R.aoo.areaKm2, TH.B2) ? ' (upper: ' + lvl(up, TH.B2) + ')' : '')]]));
    OUT.B.clear();
    var nl = R.loc.n, as = R.assess;
    OUT.B.add(thrTable([
      ['(a) severely fragmented', 'yes', 'yes', 'yes', as.frag ? 'yes' : 'no', as.frag ? 'CR, EN, VU' : '-'],
      ['(a) number of locations', '= 1', '≤ 5', '≤ 10', nl + (lr2.min !== lr2.max ? ' (plausible ' + lr2.min + '-' + (isFinite(lr2.max) ? lr2.max : '∞') + ')' : ''), lvl(nl, TH.Bloc, true)],
      ['(b) continuing decline', 'any', 'any', 'any', as.decline ? 'b(' + MAS.bDecDetail(R) + ')' : 'no', as.decline ? 'CR, EN, VU' : '-'],
      ['(c) extreme fluctuations', 'any', 'any', 'any', as.fluct ? 'c(' + MAS.bFlDetail(R) + ')' : 'no', as.fluct ? 'CR, EN, VU' : '-']]));
    OUT.B.add(res('Criterion B: ' + B.code + '  |  with the AOO upper bound (' + MAS.fmtKm2(up) + '): ' + ov.Bup.code +
      (ov.crit[1].low !== ov.crit[1].high ? '\nPlausible: ' + ov.Blo.code + '  to  ' + ov.Bhi.code : '')));
    OUT.B.add(rlSmall('AOO lower bound = occupied cells (' + R.aoo.areaKm2 + ' km²); upper bound = ' +
      (R.IU && isFinite(R.IU.aooUpper) ? 'AOH within the EOO counted on a 2 x 2 km grid (' + MAS.fmt(R.IU.aooUpper, 0) + ' km², Guidelines 4.10.8)' :
        'AOH area in the EOO (' + MAS.fmt(R.bounds ? R.bounds.upper : NaN, 0) + ' km²; 2-km grid count still loading or not available)') + '.'));
    OUT.B.add(MAS.tableChart([['AOO grid cell (km)', 'number'], ['Occupied cells', 'number'], ['AOO (km²)', 'number']], sc.map(function (s) { return [s.km, s.n, s.area]; })));
    OUT.B.add(rlSmall('AOO must be measured on 2 x 2 km cells (Guidelines 4.10); other sizes show the scale dependence. Alpha hull (α = 2, for EOO trends only): ' +
      MAS.fmt(ah.area, 1) + ' km² (' + ah.nTri + ' of ' + (ah.nAll || 0) + ' Delaunay triangles kept) vs EOO ' + MAS.fmt(R.eooKm2, 1) + ' km².'));
    // C, D, E
    var g = gl.gl, perY = function (y, n) { return isFinite(g) ? Math.min(100, Math.max(y, Math.round(n * g))) : y; };
    var Nt = isFinite(r.nBest) ? MAS.fmt(r.nBest, 0) + (isFinite(r.nMin) || isFinite(r.nMax) ? ' (' + (isFinite(r.nMin) ? MAS.fmt(r.nMin, 0) : '?') + '-' + (isFinite(r.nMax) ? MAS.fmt(r.nMax, 0) : '?') + ')' : '') : 'not given';
    var pc = function (v) { return isFinite(v) ? v + '%' : '-'; };
    OUT.C.clear();
    OUT.C.add(thrTable([
      ['Mature individuals', '< 250', '< 2,500', '< 10,000', Nt, lvl(r.nBest, TH.C)],
      ['C1 decline', '25% in ' + perY(3, 1) + ' yr', '20% in ' + perY(5, 2) + ' yr', '10% in ' + perY(10, 3) + ' yr', [r.c1g1, r.c1g2, r.c1g3].map(pc).join(' / '),
        r.c1g1 >= 25 ? 'CR' : r.c1g2 >= 20 ? 'EN' : r.c1g3 >= 10 ? 'VU' : '-'],
      ['C2 continuing decline', 'yes', 'yes', 'yes', r.c2decline || r.bDec.v ? 'yes' : 'no', r.c2decline || r.bDec.v ? 'CR, EN, VU' : '-'],
      ['C2a(i) largest subpopulation', '≤ 50', '≤ 250', '≤ 1,000', isFinite(r.c2ai) ? MAS.fmt(r.c2ai, 0) : '-', lvl(r.c2ai, TH.C2ai, true)],
      ['C2a(ii) % in one subpopulation', '90-100%', '95-100%', '100%', pc(r.c2aii), r.c2aii >= 90 ? 'CR' : r.c2aii >= 95 ? 'EN' : r.c2aii >= 100 ? 'VU' : '-'],
      ['C2b extreme fluctuations', 'yes', 'yes', 'yes', r.c2b ? 'yes' : 'no', r.c2b ? 'CR, EN, VU' : '-']]));
    OUT.C.add(res('Criterion C: ' + ov.C.code));
    OUT.D.clear();
    OUT.D.add(thrTable([
      ['D mature individuals', '< 50', '< 250', '< 1,000 (D1)', Nt, lvl(r.nBest, TH.D)],
      ['D2 AOO (km²) or locations', '-', '-', '< 20 or ≤ 5 (typically)', R.aoo.areaKm2 + ' km², ' + R.loc.n + ' locations', ov.D.d2Possible ? 'VU' : '-'],
      ['D2 plausible threat', '-', '-', 'required', r.d2threat ? 'yes' : 'no', r.d2threat ? 'VU' : '-']]));
    OUT.D.add(res('Criterion D: ' + ov.D.code));
    OUT.E.clear();
    OUT.E.add(thrTable([['Probability of extinction', '≥ 50% in ' + perY(10, 3) + ' yr', '≥ 20% in ' + perY(20, 5) + ' yr', '≥ 10% in 100 yr',
      [r.pE3, r.pE5, r.pE100].map(pc).join(' / '), ov.E.category === 'NA' ? '-' : ov.E.category]]));
    OUT.E.add(res('Criterion E: ' + ov.E.code));
    // records
    OUT.recs.clear();
    var per2 = MAS.recordPeriods(R), fl = MAS.recordFlags(R);
    OUT.recs.add(MAS.tableChart([['Records', 'string'], ['N', 'number'], ['EOO km²', 'number'], ['AOO km²', 'number']],
      [['All used', per2.all.n, MAS.round(per2.all.eoo, 1), per2.all.aoo], ['Current (≥ ' + per2.since + ') + undated', per2.current.n, MAS.round(per2.current.eoo, 1), per2.current.aoo],
       ['Current, dated only', per2.currentDated.n, MAS.round(per2.currentDated.eoo, 1), per2.currentDated.aoo], ['Historical (< ' + per2.since + ')', per2.historical.n, MAS.round(per2.historical.eoo, 1), per2.historical.aoo]]
      .map(function (row) { return row.map(function (v) { return typeof v === 'number' && !isFinite(v) ? null : v; }); })));   // empty groups (e.g. no dated record) have no EOO
    OUT.recs.add(rlSmall('Date last recorded: ' + (isFinite(per2.last) ? per2.last : 'unknown') + '; ' + per2.nUndated + ' undated records. EOO and AOO should use ' +
      'current occurrences only (Guidelines 4.9-4.10); the main run uses every record not excluded.'));
    if (per2.nUndated && per2.nUndated === R.recs.length) OUT.recs.add(rlSmall('WARNING: no record has a date - current and historical occurrences cannot be told ' +
      'apart, and records in land converted before ' + R.y0 + ' may be old. Add collection years before relying on EOO, AOO and the decline.', '#7a1f00'));
    OUT.recs.add(MAS.tableChart([['id', 'number'], ['Error', 'string'], ['Flags', 'string'], ['Elevation m', 'number'], ['Admin unit', 'string'], ['Ecoregion', 'string']],
      fl.map(function (f) { return [f.id, f.error ? 'YES' : '', f.flags.join('; '), isFinite(f.rec.elev) ? Math.round(f.rec.elev) : null, (f.rec.adm2 ? f.rec.adm2 + ', ' : '') + (f.rec.adm1 || ''), f.rec.eco || '']; })));
    // coded
    OUT.coded.clear();
    var cc = MAS.countryCoding(R);
    OUT.coded.add(MAS.tableChart([['Country', 'string'], ['Presence', 'string'], ['Origin', 'string'], ['Seasonality', 'string'], ['Records', 'number'], ['Last record', 'number'], ['Basis', 'string']],
      cc.map(function (c) { return [c.country, c.presence + ' ' + MAS.PRESENCE[c.presence], c.origin + ' ' + MAS.ORIGIN[c.origin], c.seasonal + ' ' + MAS.SEASONAL[c.seasonal], c.n, isFinite(c.last) ? c.last : null, c.why]; })));
    var sub = MAS.subCountry(R);
    if (sub.length) OUT.coded.add(MAS.tableChart([['Country', 'string'], ['Sub-country unit (GAUL 1)', 'string'], ['Presence', 'string'], ['Records', 'number']],
      sub.map(function (s) { return [s.country, s.adm1, MAS.PRESENCE[s.presence], s.n]; })));
    var rb = MAS.realmsBiomes(R);
    OUT.coded.add(rlSmall('Biogeographic realm(s): ' + (Object.keys(rb.realm).join(', ') || 'not available') + ' | Elevation limits (records, DEM): ' +
      (R.recElev && isFinite(R.recElev.min) ? Math.round(R.recElev.min) + '-' + Math.round(R.recElev.max) + ' m' : 'not available') +
      ' | System: ' + [r.sysT ? 'Terrestrial' : '', r.sysF ? 'Freshwater' : '', r.sysM ? 'Marine' : ''].filter(String).join(', ') +
      ' | Population trend: ' + MAS.popTrend(R).trend + ' (' + MAS.popTrend(R).qualifier + ')'));
    if (rb.eco.length) OUT.coded.add(MAS.tableChart([['Ecoregion (RESOLVE 2017)', 'string'], ['Biome', 'string'], ['Records', 'number'], ['km² in the range', 'number'], ['%', 'number']],
      rb.eco.map(function (e) { return [e.name, e.biome || '', e.n, isFinite(e.km2) ? MAS.round(e.km2, 1) : null, isFinite(e.pct) ? MAS.round(e.pct, 1) : null]; })));
    OUT.coded.add(MAS.tableChart([['Habitat code', 'string'], ['Habitat (IUCN 3.1)', 'string'], ['Suitability', 'string'], ['Major importance', 'string'], ['Records', 'number'], ['Land-cover classes', 'string'], ['Included', 'string']],
      MAS.habitatCoding(R).map(function (h) { return [h.code, h.name, h.suitability, h.major, h.n, h.classList, h.on ? 'yes' : 'no']; })));
    var th = MAS.threatCoding(R);
    OUT.coded.add(MAS.tableChart([['Threat code', 'string'], ['Threat (IUCN-CMP 3.3)', 'string'], ['Timing', 'string'], ['Scope', 'string'], ['Severity', 'string'], ['Major', 'string'], ['Stresses', 'string'], ['Evidence', 'string']],
      th.map(function (t) { return [t.code, t.name + (t.v4 ? ' [v4.0: ' + t.v4 + ']' : ''), t.timing, t.scope, t.severity, t.major ? 'YES' : '', t.stressNames, t.evidence + (t.on ? '' : ' (not included)')]; })));
    OUT.coded.add(rlSmall('Major threats = ongoing, rapid or very rapid declines, majority or whole of the population (Threats scheme note 1). Scope = share of ' +
      'occupied cells with the driver class; severity = AOH converted to it over the window. IUCN suspended the threat impact scores in 2022-2: scope and ' +
      'severity are optional fields; timing and stresses are recommended.'));
    OUT.coded.add(MAS.tableChart([['Conservation actions in place', 'string'], ['Answer', 'string']], MAS.consInPlace(R)));
    var an = MAS.actionsNeeded(R, ov.category).concat(MAS.researchNeeded(R, ov.category));
    if (an.length) OUT.coded.add(MAS.tableChart([['Code', 'string'], ['Action / research needed', 'string'], ['Reason', 'string'], ['Included', 'string']],
      an.map(function (a) { return [a.code, a.name, a.why, a.on ? 'yes' : 'no']; })));
    // checklist
    OUT.check.clear();
    MAS.checklist(R).forEach(function (c) {
      OUT.check.add(ui.Label(c[0] + '  ' + c[1], {fontSize: '12px', whiteSpace: 'pre-wrap', margin: '1px 8px',
        color: c[0] === '✔' ? '#1f6b2f' : c[0] === '✖' ? '#b30000' : '#8a5a00'}));
    });
    // narratives
    OUT.narr.clear();
    var N = MAS.narratives(R);
    [['Geographic range', N.range], ['Population', N.population], ['Habitats and ecology', N.habitat], ['Threats', N.threats],
     ['Conservation actions', N.conservation], ['Use and trade', N.useTrade], ['Assessment rationale', N.rationale]].forEach(function (x) {
      OUT.narr.add(ui.Label(x[0], {fontSize: '12px', fontWeight: 'bold', margin: '6px 8px 0 8px'}));
      OUT.narr.add(ui.Label(x[1], {fontSize: '12px', whiteSpace: 'pre-wrap', margin: '0 8px'}));
    });
  }
  fill();
  MAS.tabExport(R, 'Red List');
}
