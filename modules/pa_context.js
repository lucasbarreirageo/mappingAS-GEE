/**** mappingAS GEE 2.4.0 - module pa_context.js
 * Section 26: protected-area context. One or more protected areas (WDPA), each with a ring of 5-100 km around it:
 * land cover and conversion, fire, deforestation and secondary vegetation, fragmentation and climate, inside the
 * area and in its surroundings (ring outside protected areas and ring inside other protected areas). Not a species
 * assessment: it shows the pressure around the areas where a species occurs (e.g. a species known from a single area).
 * Land cover: MapBiomas wherever it maps the country, GLC_FCS30D elsewhere (as in a species run); fire and
 * deforestation: MapBiomas, else the global products (habitat.js).
 * Loaded by the main script (app): define() registers the functions in the shared namespace MAS; run() draws the tab.
 * Shared state created here: PA (selection, settings, results), PA_ZONE
 ****/

var MAS = null;   // shared namespace, set by define()

exports.define = function (ns) {
  MAS = ns;
  MAS.paFilter = paFilter;
  MAS.paProps = paProps;
  MAS.paSearch = paSearch;
  MAS.paAddFeatures = paAddFeatures;
  MAS.paFromSpecies = paFromSpecies;
  MAS.paProduct = paProduct;
  MAS.paRunAll = paRunAll;
  MAS.paParse = paParse;
  MAS.paZoneSummary = paZoneSummary;
  MAS.renderPAContextTab = renderPAContextTab;
};

exports.run = function () {
  // zones inside the ring image: 1 the protected area, 2 ring outside protected areas, 3 ring inside other protected areas
  MAS.PA_ZONE = {1: 'Protected area', 2: 'Ring outside PAs', 3: 'Ring in other PAs'};
  MAS.PA = {id: 0, sel: [], found: [], km: 5, click: false, res: {}, busy: false,
    opts: {lc: true, fire: true, frag: true, clim: true}, mbCache: {}};
  Map.onClick(function (c) { if (MAS.PA.click && !MAS.APP.addMode) paSearch(null, ee.Geometry.Point([c.lon, c.lat])); });
  renderPAContextTab();
};

// ---- selection ------------------------------------------------------------------------------------------------
// WDPA features of one site id (WDPAID / SITE_ID, or the name when the table has no id, as MAS.paId)
function paFilter(pid) {
  return typeof pid === 'number' ? ee.Filter.or(ee.Filter.eq('WDPAID', pid), ee.Filter.eq('SITE_ID', pid)) : ee.Filter.eq('NAME', pid);
}
function paProps(fc) {
  return MAS.fcToDicts(fc.limit(25).map(function (f) {
    return ee.Feature(null, {pid: MAS.paId(f), name: f.get('NAME'), desig: f.get('DESIG_ENG'), iucn: f.get('IUCN_CAT'), iso3: f.get('ISO3'),
      year: f.get('STATUS_YR'), km2: f.get('GIS_AREA'), marine: f.get('MARINE')});
  }));
}
// text: name (any case) or WDPA id; geom: a map click
function paSearch(text, geom) {
  var w = MAS.WDPA_ALL, fc, t = MAS.trim(text || '');
  if (geom) fc = w.filterBounds(geom);
  else if (/^\d+$/.test(t)) fc = w.filter(paFilter(Number(t)));
  else {
    if (t.length < 3) { paMsg('Type at least 3 letters of the name, or the WDPA id.'); return; }
    var cap = t.charAt(0).toUpperCase() + t.slice(1), low = t.toLowerCase(), title = low.replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
    fc = w.filter(ee.Filter.or(ee.Filter.stringContains('NAME', t), ee.Filter.stringContains('NAME', cap), ee.Filter.stringContains('NAME', title),
      ee.Filter.stringContains('NAME', t.toUpperCase()), ee.Filter.stringContains('ORIG_NAME', t), ee.Filter.stringContains('ORIG_NAME', title)));
  }
  paMsg('Searching the WDPA...');
  paProps(fc).evaluate(function (list, err) {
    if (err) { paMsg('WDPA search failed: ' + err); return; }
    MAS.PA.found = list || [];
    paMsg(MAS.PA.found.length ? MAS.PA.found.length + ' protected area(s) found' + (MAS.PA.found.length === 25 ? ' (first 25; refine the name)' : '') + ': tick to add.' :
      'No protected area found' + (geom ? ' at this point.' : ' (the WDPA name may be in the original language).'));
    renderPAContextTab();
  });
}
function paAddFeatures(list) {
  list.forEach(function (p) {
    if (p.pid === null || p.pid === undefined) return;
    if (!MAS.PA.sel.some(function (q) { return q.pid === p.pid; })) MAS.PA.sel.push(p);
  });
}
// protected areas holding records of the species of the current run
function paFromSpecies() {
  var R = MAS.APP.current;
  if (!R || !R.C || !R.C.recIn) { paMsg('Assess a species with protected areas on (section 3 of the left panel) first.'); return; }
  var ids = [];
  R.C.recIn.forEach(function (r) { (r.ids || []).forEach(function (i) { if (ids.indexOf(i) < 0) ids.push(i); }); });
  if (!ids.length) { paMsg('No record of ' + R.cfg.species + ' falls inside a protected area.'); return; }
  paMsg('Reading the ' + ids.length + ' protected area(s) with records of ' + R.cfg.species + '...');
  paProps(MAS.WDPA_ALL.filter(ee.Filter.or.apply(null, ids.map(paFilter)))).evaluate(function (list, err) {
    if (err) { paMsg('Could not read the protected areas: ' + err); return; }
    paAddFeatures(list || []);
    paMsg((list || []).length + ' protected area(s) with records of ' + R.cfg.species + ' added.');
    renderPAContextTab();
  });
}
function paMsg(t) { MAS.PA.msg = t; if (MAS.PA.msgLabel) MAS.PA.msgLabel.setValue(t); }

// ---- land-cover product of one area: MapBiomas where it maps the country, GLC_FCS30D beneath it elsewhere --------
function paProduct(P, cb) {
  var keys = [], out = [];
  P.allCountries.forEach(function (c) { var k = MAS.sourceKeyFor(c); if (k !== null && keys.indexOf(k) < 0) keys.push(k); });
  var missing = P.allCountries.filter(function (c) { return MAS.sourceKeyFor(c) === null; });
  var found = {};
  (function next(i) {
    if (i < keys.length) {
      var k = keys[i];
      if (MAS.PA.mbCache.hasOwnProperty(k)) { if (MAS.PA.mbCache[k]) found[k] = MAS.PA.mbCache[k]; next(i + 1); return; }
      MAS.resolveMB(k, function (s) { MAS.PA.mbCache[k] = s; if (s) found[k] = s; next(i + 1); }, function () {});
      return;
    }
    var nat = keys.filter(function (k2) { return k2 !== 'amazon' && found[k2]; }).map(function (k2) { return found[k2]; });
    out = (found.amazon ? [found.amazon] : []).concat(nat);   // national collections on top
    if (!missing.length && out.length) { cb(out, 'MapBiomas'); return; }
    MAS.resolveGLC(function (g) {
      if (!g) { cb(out, out.length ? 'MapBiomas (no data in ' + missing.join(', ') + ')' : null); return; }
      if (!out.length) { cb([g], 'GLC_FCS30D'); return; }
      var gf = {}; for (var q in g) if (g.hasOwnProperty(q)) gf[q] = g[q];
      gf.gapFill = true;
      cb([gf].concat(out), 'MapBiomas + GLC_FCS30D (' + missing.join(', ') + ')');
    });
  })(0);
}

// ---- analysis -------------------------------------------------------------------------------------------------
function paStale(P) { return P.id !== MAS.PA.id; }
// requests in parallel (4 at a time, one retry with a larger tileScale); the tab is redrawn as results arrive
function paJobs(P, jobs, onEach, done) {
  var next = 0, active = 0, ended = 0, N = jobs.length, t0 = Date.now(), live = {};
  if (!N) { done(); return; }
  function say() {
    var run = Object.keys(live).map(function (k) { return live[k]; });
    paMsg(P.name + ': ' + ended + ' of ' + N + ' requests done, ' + Math.round((Date.now() - t0) / 1000) + ' s' + (run.length ? '; running: ' + run.join(', ') : '') +
      (P.failed.length ? '; ' + P.failed.length + ' failed' : ''));
  }
  function launch(i, retry) {
    active++; live[i] = jobs[i].key + (retry ? ' (retry)' : ''); say();
    jobs[i].make(retry ? 16 : 8).evaluate(function (res, err) {
      active--; delete live[i];
      if (paStale(P)) return;
      if (err || res === null || res === undefined) {
        if (!retry) { launch(i, true); return; }
        P.failed.push(jobs[i].key + ': ' + err);
      } else {
        try { onEach(jobs[i], res); } catch (e) { P.failed.push(jobs[i].key + ': ' + (e && e.message ? e.message : e)); }
      }
      ended++;
      say();
      if (ended === N) { done(); return; }
      if (ended % 6 === 0) MAS.uiLater(renderPAContextTab);
      fill();
    });
  }
  function fill() { while (active < 4 && next < N) launch(next++, false); }
  fill();
}
function paRunAll() {
  if (!MAS.PA.sel.length) { paMsg('Add at least one protected area.'); return; }
  MAS.PA.id++;
  MAS.PA.res = {};
  var run = MAS.PA.id, list = MAS.PA.sel.slice();
  paMsg('Analysing ' + list.length + ' protected area(s), ring of ' + MAS.PA.km + ' km - progress shows here; results appear below when each area is done.');
  (function next(i) {
    if (run !== MAS.PA.id) return;
    if (i >= list.length) { paMsg('Done: ' + list.length + ' protected area(s), ring of ' + MAS.PA.km + ' km.'); MAS.uiLater(renderPAContextTab); return; }
    paRunOne(list[i], function () { MAS.uiLater(renderPAContextTab); next(i + 1); });
  })(0);
}
function paRunOne(sel, done) {
  var km = MAS.PA.km, o = MAS.PA.opts;
  var P = {id: MAS.PA.id, pid: sel.pid, name: sel.name, sel: sel, km: km, failed: [], warnings: [], lc: {}, fire: {}, def: {}, frag: {}, clim: {1: {}, 2: {}},
    cfg: {isoM: 1000, patchHa: 10}};
  MAS.PA.res[sel.pid] = P;
  var feats = MAS.WDPA_ALL.filter(paFilter(sel.pid));
  // geometry computed once on the server and reused as GeoJSON: requests do not redo union, buffer and difference
  var ucS = ee.Feature(feats.union(100).first()).geometry().simplify(50), bufS = ucS.buffer(km * 1000, 100), ringS = bufS.difference(ucS, 100);
  P.uc = ucS; P.buf = bufS; P.ring = ringS;
  paMsg(sel.name + ': reading the area and its countries...');
  ee.Dictionary({ucG: ucS, bufG: bufS, ringG: ringS, uc: P.uc.area(100), ring: P.ring.area(100), cn: MAS.lsib.filterBounds(P.buf).aggregate_array('country_na').distinct(),
    other: MAS.WDPA_ALL.filterBounds(P.ring).filter(paFilter(sel.pid).not()).size(),
    tc: ee.ImageCollection(MAS.TC_ID).aggregate_max('system:time_start')}).evaluate(function (d, err) {
    if (paStale(P)) return;
    if (err || !d) { P.failed.push('geometry: ' + err); done(); return; }
    P.ucKm2 = d.uc / 1e6; P.ringKm2 = d.ring / 1e6; P.nOther = d.other;
    P.uc = ee.Geometry(d.ucG); P.buf = ee.Geometry(d.bufG); P.ring = ee.Geometry(d.ringG);
    var te = new Date(d.tc); P.tcLast = te.getUTCMonth() === 11 ? te.getUTCFullYear() : te.getUTCFullYear() - 1;
    P.allCountries = []; P.cidx = {}; P.lsibRawFor = {};
    d.cn.forEach(function (n, i) { var c = MAS.normCountry(n); P.lsibRawFor[c] = n; P.allCountries.push(c); P.cidx[c] = i + 1; });
    var lsibIdx = {};
    P.allCountries.forEach(function (c) { lsibIdx[P.lsibRawFor[c]] = P.cidx[c]; });
    P.lsibSel = MAS.lsib.filter(ee.Filter.inList('country_na', Object.keys(lsibIdx))).map(function (f) {
      return f.set('cidx', ee.Dictionary(lsibIdx).get(f.get('country_na')));
    });
    P.scale = MAS.autoScale(P.ucKm2 + P.ringKm2, MAS.CHART_MAX_PIXELS, 30);
    // years per request: about 20 million pixel-years each (2 to 10 years)
    P.step = Math.max(2, Math.min(10, Math.floor(2e7 / ((P.ucKm2 + P.ringKm2) * 1e6 / (P.scale * P.scale)))));
    var bufFC = ee.FeatureCollection([ee.Feature(P.buf)]);
    P.zone = ee.Image(0).paint(bufFC, 2).paint(MAS.WDPA_ALL.filterBounds(P.buf), 3).paint(ee.FeatureCollection([ee.Feature(P.uc)]), 1)
      .updateMask(ee.Image(0).paint(bufFC, 1)).rename('zone');
    paProduct(P, function (order, label) {
      if (paStale(P)) return;
      if (!order || !order.length) { P.failed.push('no land-cover product for ' + P.allCountries.join(', ')); done(); return; }
      P.order = order; P.productLabel = label;
      P.years = MAS.periodYears(order, {}).years;
      P.y0 = P.years[0]; P.y1 = P.years[P.years.length - 1];
      var jobs = [];
      for (var i = 0; i < P.years.length; i += P.step) {
        (function (ys) {
          jobs.push({key: 'land cover ' + ys.join(','), kind: 'lc', years: ys, make: function (ts) {
            return ee.List(ys.map(function (y) { return MAS.areaByCode(P.zone.multiply(1000).add(MAS.lulcImage(P, y)), P.buf, P.scale, ts); }));
          }});
        })(P.years.slice(i, i + P.step));
      }
      var more = function () {
        if (o.frag) [P.y0, P.y1].forEach(function (y) {
          jobs.push({key: 'fragmentation ' + y, kind: 'frag', year: y, make: function (ts) {
            return MAS.areaByCode(P.zone.multiply(1000).add(MAS.fragImage(P, y)), P.buf, Math.max(30, P.scale), ts);
          }});
        });
        if (o.clim) paClimateJobs(P, jobs);
        paJobs(P, jobs, function (job, res) { paParse(P, job, res); }, done);
      };
      if (!o.fire) { more(); return; }
      MAS.thematicFor(P, MAS.FIRE_SOURCES, 'fire', MAS.FIRE_PREFIX, function (fs) {
        MAS.thematicFor(P, MAS.DEF_SOURCES, 'def', MAS.DEF_PREFIX, function (ds) {
          if (paStale(P)) return;
          P.fireSrc = fs; P.defSrc = ds;
          var inRange = function (srcs) {
            var u = [];
            srcs.forEach(function (s) { u = MAS.uniq(u.concat(s.years)); });
            return u.filter(function (y) { return y >= P.y0 && y <= P.y1; }).sort(function (a, b) { return a - b; });
          };
          P.fireYears = inRange(fs); P.defYears = inRange(ds);
          for (var j = 0; j < P.fireYears.length; j += P.step) {
            (function (ys) {
              jobs.push({key: 'fire ' + ys.join(','), kind: 'fire', years: ys, make: function (ts) {
                return ee.List(ys.map(function (y) {   // burned area by zone and land-cover group of the nearest earlier land-cover year
                  var g = MAS.groupImage(MAS.lulcImage(P, lcYear(P, y))).unmask(4);
                  return MAS.areaByCode(P.zone.multiply(10).add(g).updateMask(MAS.fireImage(fs, y)), P.buf, P.scale, ts);
                }));
              }});
            })(P.fireYears.slice(j, j + P.step));
          }
          for (var k = 0; k < P.defYears.length; k += P.step) {
            (function (ys) {
              jobs.push({key: 'deforestation ' + ys.join(','), kind: 'def', years: ys, make: function (ts) {
                return ee.List(ys.map(function (y) { return MAS.areaByCode(P.zone.multiply(10).add(MAS.defImage(ds, y)), P.buf, P.scale, ts); }));
              }});
            })(P.defYears.slice(k, k + P.step));
          }
          more();
        });
      });
    });
  });
}
function lcYear(P, y) { var c = P.years.filter(function (x) { return x <= y; }); return c.length ? c[c.length - 1] : P.y0; }
// TerraClimate: annual mean Tmax, total precipitation and climatic water deficit, inside and around the area
function paClimateJobs(P, jobs) {
  var last = P.tcLast, ys = [];
  for (var y = 1958; y <= last; y++) ys.push(y);
  var tc = ee.ImageCollection(MAS.TC_ID);
  var img = function (yy) {
    var c = tc.filterDate(yy + '-01-01', (yy + 1) + '-01-01');
    return ee.Image.cat([c.select('tmmx').mean().multiply(0.1).rename('a' + yy + '_tmx'), c.select('pr').sum().rename('a' + yy + '_pr'),
      c.select('def').sum().multiply(0.1).rename('a' + yy + '_def')]);
  };
  [[1, P.uc], [2, P.ring]].forEach(function (z) {
    for (var i = 0; i < ys.length; i += 35) {
      (function (yy) {
        jobs.push({key: 'climate ' + MAS.PA_ZONE[z[0]] + ' ' + yy[0], kind: 'clim', zone: z[0], years: yy, make: function (ts) {
          var im = ee.Image.cat(yy.map(img));   // area mean; the centroid pixel when the area is smaller than a TerraClimate cell
          return ee.Dictionary({m: im.reduceRegion({reducer: ee.Reducer.mean(), geometry: z[1], scale: MAS.TC_SCALE, maxPixels: 1e13, tileScale: ts}),
            c: im.reduceRegion({reducer: ee.Reducer.first(), geometry: z[1].centroid(100), scale: MAS.TC_SCALE})});
        }});
      })(ys.slice(i, i + 35));
    }
  });
}
function paParse(P, job, res) {
  if (job.kind === 'lc' || job.kind === 'fire' || job.kind === 'def') {
    var div = job.kind === 'lc' ? 1000 : 10;
    job.years.forEach(function (y, k) {
      var s = MAS.parseSimple(res[k]), o = {1: {}, 2: {}, 3: {}};
      Object.keys(s).forEach(function (c) { var z = Math.floor(Number(c) / div); if (o[z]) o[z][Number(c) % div] = s[c]; });
      P[job.kind][y] = o;
    });
  } else if (job.kind === 'frag') {
    var f = MAS.parseSimple(res), fo = {1: {}, 2: {}, 3: {}};
    Object.keys(f).forEach(function (c) { var z = Math.floor(Number(c) / 1000); if (fo[z]) fo[z][Number(c) % 1000] = f[c]; });
    P.frag[job.year] = fo;
  } else if (job.kind === 'clim') {
    job.years.forEach(function (y) {
      var g = function (k) { var a = res.m && res.m['a' + y + '_' + k], b = res.c && res.c['a' + y + '_' + k]; return a !== null && a !== undefined ? a : (b === null || b === undefined ? NaN : b); };
      var v = {tmx: g('tmx'), pr: g('pr'), def: g('def')};
      if (isFinite(v.tmx) || isFinite(v.pr)) P.clim[job.zone][y] = v;
    });
  }
}

// ---- summaries ------------------------------------------------------------------------------------------------
function groupSums(byCode) {
  var g = {natural: 0, anthropic: 0, water: 0, other: 0, not_observed: 0};
  Object.keys(byCode || {}).forEach(function (c) { var k = MAS.legOf(Number(c)).group; g[k] = (g[k] || 0) + byCode[c]; });
  g.land = g.natural + g.anthropic;
  g.natPct = g.land > 0 ? 100 * g.natural / g.land : NaN;
  return g;
}
function merged(o, zs) {   // zones added code by code
  var m = {};
  zs.forEach(function (z) { Object.keys((o && o[z]) || {}).forEach(function (c) { m[c] = (m[c] || 0) + o[z][c]; }); });
  return m;
}
// zs: [1] protected area, [2, 3] whole ring, [2] ring outside protected areas
function paZoneSummary(P, zs) {
  var ys = Object.keys(P.lc).map(Number).sort(function (a, b) { return a - b; });
  if (!ys.length) return null;
  var nat = ys.map(function (y) { return groupSums(merged(P.lc[y], zs)).natPct; });
  var a = groupSums(merged(P.lc[ys[0]], zs)), b = groupSums(merged(P.lc[ys[ys.length - 1]], zs));
  var last = ys.filter(function (y) { return y > ys[ys.length - 1] - MAS.TREND_SPAN; }), lastV = last.map(function (y) { return nat[ys.indexOf(y)]; });
  var fit = MAS.ols(last, lastV);
  var out = {years: ys, nat: nat, first: a, last: b, dNatPP: b.natPct - a.natPct, dNatKm2: b.natural - a.natural, trend: fit};
  var F = Object.keys(P.fire).map(Number).filter(function (y) { return y > P.y1 - 10; });
  if (F.length) {
    var burned = 0;
    F.forEach(function (y) { burned += merged(P.fire[y], zs)[1] || 0; });
    out.fireNat10 = burned; out.firePctYr = b.natural > 0 ? 100 * burned / F.length / b.natural : NaN; out.fireYears = F;
  }
  var D = Object.keys(P.def).map(Number).sort(function (x, y) { return x - y; }), D10 = D.filter(function (y) { return y > P.y1 - 10; });
  if (D10.length) {
    var s4 = 0, s5 = 0, d0 = merged(P.def[D10[0]], zs);
    D10.forEach(function (y) { var m = merged(P.def[y], zs); s4 += m[4] || 0; s5 += m[5] || 0; });
    out.defPrim10 = s4; out.regrow10 = s5; out.defPct = (d0[2] || 0) + (d0[4] || 0) > 0 ? 100 * s4 / ((d0[2] || 0) + (d0[4] || 0)) : NaN;
  }
  [P.y0, P.y1].forEach(function (y, i) {
    var f = P.frag[y] ? merged(P.frag[y], zs) : null;
    if (f) out['frag' + i] = MAS.fragSummary({H: {frag: (function () { var h = {}; h[y] = f; return h; })()}, cfg: P.cfg}, y);
  });
  return out;
}
function climTrend(P, z, k) {
  var ys = Object.keys(P.clim[z]).map(Number).sort(function (a, b) { return a - b; });
  var fit = MAS.ols(ys, ys.map(function (y) { return P.clim[z][y][k]; }));
  var base = ys.filter(function (y) { return y >= 1991 && y <= 2020; }), rec = ys.slice(-5);
  var mean = function (a) { return MAS.meanOf(a.map(function (y) { return P.clim[z][y][k]; })); };
  return {fit: fit, base: mean(base), recent: mean(rec), y0: ys[0], y1: ys[ys.length - 1]};
}

// ---- tab ------------------------------------------------------------------------------------------------------
function renderPAContextTab() {
  var T = 'PA context', A = MAS.PA;
  if (!MAS.TABS || !MAS.TABS[T]) return;
  MAS.TABS[T].clear();
  MAS.tabHead(T, 'Protected-area context - each area and a ring around it');
  MAS.tabNote(T, 'Not a species assessment: it compares each protected area with its surroundings (ring of ' + A.km + ' km, split into the part outside ' +
    'protected areas and the part inside other protected areas). Use it to judge the pressure around the areas where a species lives, e.g. a ' +
    'species known from a single area (number of locations and continuing decline, Guidelines 4.6 and 4.11). Land cover: MapBiomas where it ' +
    'exists, GLC_FCS30D elsewhere; fire and deforestation: MapBiomas, else MODIS/VIIRS, JRC TMF and Hansen GFC.');
  // selection
  var sk = MAS.card('1. Choose the protected areas');
  var box = ui.Textbox({placeholder: 'name (any part, e.g. Itatiaia) or WDPA id', style: {stretch: 'horizontal'}});
  sk.add(MAS.cardRow([box, ui.Button({label: 'Search WDPA', onClick: function () { paSearch(box.getValue()); }}),
    ui.Button({label: 'Areas with records of the current species', onClick: paFromSpecies})]));
  sk.add(ui.Checkbox({label: 'Select by clicking on the map (turns off "Add points")', value: A.click, onChange: function (v) {
    A.click = v;
    if (v && MAS.addChk) { MAS.addChk.setValue(false); MAS.APP.addMode = false; }
    Map.style().set('cursor', v ? 'crosshair' : 'hand');
  }}));
  A.msgLabel = MAS.cardLabel(A.msg || 'Search by name or id, tick the areas found, or click on the map.');
  sk.add(A.msgLabel);
  A.found.forEach(function (p) {
    var on = A.sel.some(function (q) { return q.pid === p.pid; });
    sk.add(ui.Checkbox({label: p.name + ' - ' + (p.desig || '') + (p.iucn ? ', IUCN ' + p.iucn : '') + (p.iso3 ? ', ' + p.iso3 : '') +
      (isFinite(p.km2) ? ', ' + MAS.fmt(p.km2, 0) + ' km²' : '') + ' (WDPA ' + p.pid + ')', value: on, onChange: function (v) {
        if (v) paAddFeatures([p]); else A.sel = A.sel.filter(function (q) { return q.pid !== p.pid; });
        renderPAContextTab();
      }}));
  });
  if (A.sel.length) {
    sk.add(MAS.cardLabel('Selected (' + A.sel.length + '):', {fontWeight: 'bold'}));
    A.sel.forEach(function (p) {
      sk.add(MAS.cardRow([ui.Label(p.name + ' (WDPA ' + p.pid + ')', {fontSize: '12px'}),
        ui.Button({label: 'remove', onClick: function () { A.sel = A.sel.filter(function (q) { return q.pid !== p.pid; }); delete A.res[p.pid]; renderPAContextTab(); }})]));
    });
  }
  MAS.tabAdd(T, sk);
  // settings
  var st = MAS.card('2. Ring and analyses');
  st.add(MAS.cardRow([ui.Label('Ring width (km):', {fontSize: '12px'}), ui.Slider({min: 5, max: 100, step: 5, value: A.km, style: {width: '220px'},
    onChange: function (v) { A.km = v; }})]));
  st.add(MAS.cardRow([
    ui.Checkbox({label: 'Land cover and conversion', value: true, disabled: true}),
    ui.Checkbox({label: 'Fire and deforestation', value: A.opts.fire, onChange: function (v) { A.opts.fire = v; }}),
    ui.Checkbox({label: 'Fragmentation', value: A.opts.frag, onChange: function (v) { A.opts.frag = v; }}),
    ui.Checkbox({label: 'Climate (TerraClimate)', value: A.opts.clim, onChange: function (v) { A.opts.clim = v; }})]));
  st.add(MAS.cardLabel('Large rings take longer (a 100 km ring around a small area covers > 30,000 km²); fragmentation is the slowest part.'));
  st.add(ui.Button({label: 'Analyse the selected areas', onClick: paRunAll}));
  MAS.tabAdd(T, st);
  paMapLayers();
  // results
  var done = A.sel.filter(function (p) { return A.res[p.pid] && A.res[p.pid].lc && Object.keys(A.res[p.pid].lc).length; });
  A.sel.forEach(function (p) {   // analysed but without land cover: say why instead of showing nothing
    var P = A.res[p.pid];
    if (P && P.failed.length && done.indexOf(p) < 0) {
      var fk = MAS.card(p.name + ' - WDPA ' + p.pid + ': not analysed');
      fk.add(MAS.cardLabel(P.failed.join('\n'), {color: '#b30000'}));
      MAS.tabAdd(T, fk);
    }
  });
  if (!done.length) return;
  var H = [['Protected area', 'string'], ['Area km²', 'number'], ['Natural % (PA)', 'number'], ['Natural % (ring)', 'number'],
    ['Change PA (pp)', 'number'], ['Change ring (pp)', 'number'], ['Burned natural %/yr (ring)', 'number'], ['Primary cleared 10 yr (ring, ha)', 'number']];
  var rows = done.map(function (p) {
    var P = A.res[p.pid], a = paZoneSummary(P, [1]), b = paZoneSummary(P, [2, 3]);
    return [p.name + ' (' + P.y0 + '-' + P.y1 + ')', MAS.round(P.ucKm2, 1), MAS.round(a.last.natPct, 1), MAS.round(b.last.natPct, 1), MAS.round(a.dNatPP, 2),
      MAS.round(b.dNatPP, 2), isFinite(b.firePctYr) ? MAS.round(b.firePctYr, 3) : null, isFinite(b.defPrim10) ? MAS.round(b.defPrim10 * MAS.HA, 0) : null];
  });
  MAS.tabHead(T, 'Comparison (ring of ' + A.km + ' km)');
  MAS.tabAdd(T, MAS.tableChart(H, rows));
  done.forEach(function (p) { MAS.tabAdd(T, paCard(A.res[p.pid])); });
}
function paMapLayers() {
  var A = MAS.PA;
  if (A.layer) { Map.layers().remove(A.layer); A.layer = null; }
  if (!A.sel.length) return;
  var fc = MAS.WDPA_ALL.filter(ee.Filter.or.apply(null, A.sel.map(function (p) { return paFilter(p.pid); })));
  var img = ee.Image().byte().paint(fc.map(function (f) { return f.buffer(A.km * 1000, 500); }), 1, 1).paint(fc, 2, 2);
  A.layer = ui.Map.Layer(img, {min: 1, max: 2, palette: ['ff8c00', '00796b']}, 'Protected areas (context) and ' + A.km + ' km ring');
  Map.layers().add(A.layer);
}
function paCard(P) {
  var p = P.sel, k = MAS.card(p.name + ' - WDPA ' + p.pid);
  k.add(MAS.cardLabel((p.desig || '') + (p.iucn ? ' · IUCN ' + p.iucn : '') + (p.iso3 ? ' · ' + p.iso3 : '') + (isFinite(p.year) && p.year > 0 ? ' · since ' + p.year : '') +
    '\nArea ' + MAS.fmtKm2(P.ucKm2) + '; ring of ' + P.km + ' km ' + MAS.fmtKm2(P.ringKm2) + ' (' + P.nOther + ' other protected area(s) in it). Land cover: ' +
    P.productLabel + ', ' + P.y0 + '-' + P.y1 + ' at ' + P.scale + ' m.' + (P.failed.length ? '\nNot computed: ' + P.failed.join('; ') : '')));
  var R = MAS.APP.current;
  if (R && R.C && R.C.recIn) {
    var inIt = R.C.recIn.filter(function (r) { return (r.ids || []).indexOf(P.pid) >= 0; });
    if (inIt.length) k.add(MAS.cardLabel(R.cfg.species + ': ' + inIt.length + ' of ' + R.recs.length + ' records in this area' +
      (inIt.length === R.recs.length ? ' - all its records: the pressure in the ring is the context of its only protected location.' : '.'), {fontWeight: 'bold'}));
  }
  var Z = [[1, MAS.PA_ZONE[1]], [[2, 3], 'Whole ring'], [2, MAS.PA_ZONE[2]]].map(function (z) { return {zs: [].concat(z[0]), name: z[1], s: paZoneSummary(P, [].concat(z[0]))}; });
  var ys = Z[0].s.years;
  k.add(MAS.mkChart(MAS.dataTable([['Year', 'string']].concat(Z.map(function (z) { return [z.name, 'number']; })),
    ys.map(function (y, i) { return [String(y)].concat(Z.map(function (z) { return isFinite(z.s.nat[i]) ? MAS.round(z.s.nat[i], 2) : null; })); })),
    'LineChart', MAS.themed({title: 'Natural vegetation (% of natural + converted land)', colors: ['#00796b', '#ff8c00', '#d7191c'],
      vAxis: {title: '%'}, hAxis: {slantedText: true, slantedTextAngle: 90, showTextEvery: ys.length > 20 ? 5 : 1}, legend: {position: 'bottom'}, height: 280})));
  var lines = Z.map(function (z) {
    var s = z.s;
    return z.name + ': natural ' + MAS.fmt(s.first.natPct, 1) + '% (' + P.y0 + ') -> ' + MAS.fmt(s.last.natPct, 1) + '% (' + P.y1 + '), ' + MAS.signed(s.dNatPP, 2, 'pp') +
      ' (' + MAS.signed(s.dNatKm2 * MAS.HA, 0, 'ha') + ')' + (s.trend ? '; last ' + MAS.TREND_SPAN + ' years ' + MAS.signed(s.trend.slope, 3, 'pp/yr') + ' (' + MAS.pText(s.trend.p) + ')' : '') +
      (isFinite(s.firePctYr) ? '; burned natural ' + MAS.fmtHa(s.fireNat10) + ' in 10 years (' + MAS.fmt(s.firePctYr, 3) + '%/yr)' : '') +
      (isFinite(s.defPrim10) ? '; primary cleared ' + MAS.fmtHa(s.defPrim10) + ' in 10 years (' + MAS.fmt(s.defPct, 2) + '%), regrowth ' + MAS.fmtHa(s.regrow10) : '') +
      (s.frag0 && s.frag1 && s.frag0.total && s.frag1.total ? '; habitat ≤ 90 m from converted land ' + MAS.fmt(s.frag0.edge90Pct, 1) + '% -> ' + MAS.fmt(s.frag1.edge90Pct, 1) +
        '%, small patches ' + MAS.fmt(s.frag1.smallPct, 1) + '%' : '');
  });
  k.add(MAS.cardLabel(lines.join('\n')));
  if (P.fireYears && P.fireYears.length) {
    var fy = Object.keys(P.fire).map(Number).sort(function (a, b) { return a - b; });
    k.add(MAS.mkChart(MAS.dataTable([['Year', 'string'], ['PA', 'number'], ['Ring outside PAs', 'number'], ['Ring in other PAs', 'number']],
      fy.map(function (y) { var f = P.fire[y]; return [String(y), (f[1][1] || 0) * MAS.HA, (f[2][1] || 0) * MAS.HA, (f[3][1] || 0) * MAS.HA]; })),
      'ColumnChart', MAS.themed({title: 'Natural vegetation burned (ha) - ' + MAS.thematicNames(P.fireSrc), isStacked: false, colors: ['#00796b', '#d7191c', '#fdae61'],
        vAxis: {title: 'ha', format: 'short'}, hAxis: {slantedText: true, slantedTextAngle: 90, showTextEvery: fy.length > 20 ? 5 : 1}, legend: {position: 'bottom'}, height: 260})));
  }
  var clim = [1, 2].filter(function (z) { return Object.keys(P.clim[z]).length; });
  if (clim.length) {
    var cy = Object.keys(P.clim[clim[0]]).map(Number).sort(function (a, b) { return a - b; });
    [['tmx', 'Mean maximum temperature (°C)', 2], ['pr', 'Precipitation (mm/yr)', 0], ['def', 'Climatic water deficit (mm/yr)', 0]].forEach(function (v) {
      var val = function (o) { return o && isFinite(o[v[0]]) ? MAS.round(o[v[0]], v[2]) : null; };
      k.add(MAS.mkChart(MAS.dataTable([['Year', 'string'], ['PA', 'number'], ['Ring', 'number']],
        cy.map(function (y) { return [String(y), val(P.clim[1][y]), val(P.clim[2][y])]; })),
        'LineChart', MAS.themed({title: v[1] + ' - TerraClimate', colors: ['#00796b', '#ff8c00'], vAxis: {title: v[1]},
          hAxis: {slantedText: true, slantedTextAngle: 90, showTextEvery: 10}, legend: {position: 'bottom'}, height: 240})));
    });
    k.add(MAS.cardLabel(clim.map(function (z) {
      return (z === 1 ? 'PA' : 'Ring') + ': ' + ['tmx', 'pr', 'def'].map(function (v) {
        var t = climTrend(P, z, v), u = v === 'tmx' ? '°C' : 'mm';
        return {tmx: 'Tmax', pr: 'precipitation', def: 'water deficit'}[v] + ' ' + (t.fit ? MAS.signed(10 * t.fit.slope, v === 'tmx' ? 2 : 0, u + '/decade') + ' (' + MAS.pText(t.fit.p) + ')' : '-') +
          ', last 5 years ' + MAS.signed(t.recent - t.base, v === 'tmx' ? 2 : 0, u) + ' vs 1991-2020';
      }).join('; ');
    }).join('\n') + '\nTerraClimate cells are ~4.6 km: an area smaller than a cell takes the value of the cell at its centroid.'));
  }
  // download
  var HD = [['zone', 'string'], ['year', 'number'], ['natural_km2', 'number'], ['anthropic_km2', 'number'], ['water_km2', 'number'], ['other_km2', 'number'],
    ['natural_burned_km2', 'number'], ['primary_cleared_km2', 'number'], ['regrowth_km2', 'number']];
  var rr = [];
  ys.forEach(function (y) {
    [1, 2, 3].forEach(function (z) {
      var g = groupSums(P.lc[y][z]), f = P.fire[y] ? P.fire[y][z] : null, d = P.def[y] ? P.def[y][z] : null;
      rr.push([MAS.PA_ZONE[z], y, MAS.round(g.natural, 4), MAS.round(g.anthropic, 4), MAS.round(g.water, 4), MAS.round(g.other, 4),
        f ? MAS.round(f[1] || 0, 4) : null, d ? MAS.round(d[4] || 0, 4) : null, d ? MAS.round(d[5] || 0, 4) : null]);
    });
  });
  var dl = ui.Panel();
  k.add(dl);
  MAS.dlLink(dl, 'Download the yearly table (CSV)', MAS.rowsFC(HD, rr), 'csv', MAS.safeName(p.name) + '_ring' + P.km + 'km', MAS.colsOf(HD));
  return k;
}
