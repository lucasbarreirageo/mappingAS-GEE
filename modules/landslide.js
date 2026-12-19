/**** mappingAS GEE 2.4.0 - module landslide.js
 * Section 27: landslides in the Threats tab (IUCN threat 10.3 Avalanches/landslides). Share of the AOO and EOO in each
 * susceptibility or hazard class, records in the upper classes, expected landslides per year (frequency layers) and
 * events of the NASA Global Landslide Catalog. The rasters are not in the Earth Engine catalog: upload each GeoTIFF as
 * an asset ("Anyone can read") under the id set in MAS.LANDSLIDE (config.js); layers without an asset are skipped.
 * Loaded by the main script (app): define() registers the functions in the shared namespace MAS.
 * Shared state created here: R.LS (per run)
 ****/

var MAS = null;   // shared namespace, set by define()

exports.define = function (ns) {
  MAS = ns;
  MAS.runLandslide = runLandslide;
  MAS.landslideCard = landslideCard;
  MAS.lsBest = lsBest;
  MAS.lsLines = lsLines;
  MAS.lsLegend = lsLegend;
  MAS.lsShares = lsShares;
};

exports.run = function () {};

// legend of a layer: its classes, or frequency bins (annual landslides per km²)
function lsLegend(l) {
  if (l.type === 'class') return l.classes;
  var b = MAS.LANDSLIDE_FREQ_BINS, n = MAS.LANDSLIDE_FREQ_NAMES, o = {0: n[0] + ' (< ' + b[0] + ')'};
  b.forEach(function (e, k) { o[k + 1] = n[k + 1] + ' (' + (k + 1 < b.length ? e + '-' + b[k + 1] : '> ' + e) + ')'; });
  return o;
}
function lsHigh(l) { return l.type === 'class' ? l.high : MAS.LANDSLIDE_FREQ_HIGH; }
function lsHighName(l) {
  var leg = lsLegend(l), ks = Object.keys(leg).map(Number).filter(function (k) { return k >= lsHigh(l); });
  return ks.map(function (k) { return leg[k]; }).join(' or ') + (l.type === 'freq' ? ' landslides/km²/yr' : '');
}
function lsBins(img, edges, first) {
  var c = ee.Image(first);
  edges.forEach(function (e, k) { c = c.where(img.gte(e * 0.9999), first + k + 1); });   // float32: 0.0001 is stored as 0.0000999...
  return c.updateMask(img.mask()).toInt();
}
function lsRaw(l) {
  var img = ee.Image(l.id).select(0);
  (l.nodata || []).forEach(function (v) { img = img.updateMask(img.neq(v)); });
  return img;
}
function lsImage(l) {
  var img = lsRaw(l);
  if (l.type === 'freq') return lsBins(img, MAS.LANDSLIDE_FREQ_BINS, 0);
  return l.breaks ? lsBins(img, l.breaks, 1) : img.round().toInt();
}
function lsScale(R, s) { return s === 'AOO' ? 250 : Math.max(500, R.scaleC || 500); }   // layers are ~1 km
function lsStats(R, l, scopes, ts) {
  var cl = lsImage(l), o = {};
  scopes.forEach(function (s) {
    var g = s === 'AOO' ? R.cellsGeom : R.eooGeom, sc = lsScale(R, s);
    o[s] = MAS.areaByCode(cl, g, sc, ts);
    if (l.type === 'freq') o[s + 'n'] = ee.Image.pixelArea().divide(1e6).multiply(lsRaw(l)).rename('n')
      .reduceRegion({reducer: ee.Reducer.sum(), geometry: g, scale: sc, maxPixels: 1e13, tileScale: ts}).get('n');
  });
  o.recs = cl.rename('c').reduceRegions({collection: R.recsInFC, reducer: ee.Reducer.first(), scale: 250})
    .filter(ee.Filter.notNull(['first'])).aggregate_histogram('first');
  return ee.Dictionary(o);
}
function runLandslide(R, done) {
  if (!R.cfg.doThreats || MAS.stale(R)) { done(); return; }
  var scopes = R.eooGeom ? ['AOO', 'EOO'] : ['AOO'];
  R.LS = {layers: [], missing: [], failed: [], events: null, scopes: scopes};
  var jobs = MAS.LANDSLIDE.filter(function (l) { return l.id; }).map(function (l) {
    return {key: l.key, l: l, make: function (ts) { return lsStats(R, l, scopes, ts); }};
  });
  jobs.push({key: 'events', make: function () {
    var fc = ee.FeatureCollection(MAS.LANDSLIDE_EVENTS), o = {};
    scopes.forEach(function (s) { o[s] = fc.filterBounds(s === 'AOO' ? R.cellsGeom : R.eooGeom).size(); });
    return ee.Dictionary(o);
  }});
  MAS.runJobs(R, jobs, function (job, res) {
    if (!res) return;
    if (!job.l) { R.LS.events = res; return; }
    var r = {l: job.l, recs: {}};
    Object.keys(res.recs || {}).forEach(function (k) { var c = Math.round(Number(k)); r.recs[c] = (r.recs[c] || 0) + res.recs[k]; });
    scopes.forEach(function (s) { r[s] = MAS.parseSimple(res[s]); if (job.l.type === 'freq') r[s + 'n'] = res[s + 'n']; });
    R.LS.layers.push(r);
  }, function (failed) {
    failed.forEach(function (f) {
      var key = f.split(': ')[0], l = MAS.LANDSLIDE.filter(function (x) { return x.key === key; })[0];
      if (l) (/not found|does not exist|access/i.test(f) ? R.LS.missing : R.LS.failed).push(l);
    });
    R.LS.done = true;
    MAS.renderOne(R, 'Threats', MAS.renderThreatsTab);
    done();
  });
}
// share of the area in the legend classes and in the upper classes; values outside the legend kept apart
function lsShares(r, s) {
  var leg = lsLegend(r.l), o = r[s] || {}, tot = 0, hi = 0, other = 0;
  Object.keys(o).forEach(function (k) {
    if (leg[k] === undefined) { other += o[k]; return; }
    tot += o[k]; if (Number(k) >= lsHigh(r.l)) hi += o[k];
  });
  var n = 0, nHi = 0;
  Object.keys(r.recs).forEach(function (k) { if (leg[k] === undefined) return; n += r.recs[k]; if (Number(k) >= lsHigh(r.l)) nHi += r.recs[k]; });
  return {tot: tot, hi: hi, pctHi: tot ? 100 * hi / tot : NaN, other: other, rec: n, recHi: nHi};
}
// first class layer with data: the basis of threat 10.3 (config order = preference)
function lsBest(R) {
  if (!R.LS || !R.LS.done) return null;
  var r = MAS.LANDSLIDE.map(function (l) { return R.LS.layers.filter(function (x) { return x.l === l && x.l.type === 'class'; })[0]; })
    .filter(function (x) { return x && lsShares(x, 'AOO').tot > 0; })[0];
  if (!r) return null;
  var a = lsShares(r, 'AOO');
  return {label: r.l.label, hiName: lsHighName(r.l), pct: a.pctHi, rec: a.rec, recHi: a.recHi,
    evScope: R.LS.scopes[R.LS.scopes.length - 1], events: R.LS.events ? R.LS.events[R.LS.scopes[R.LS.scopes.length - 1]] : NaN};
}
function lsLines(R) {
  var b = lsBest(R);
  return b ? ['AOO landslide susceptibility: ' + MAS.fmt(b.pct, 0) + '% in ' + b.hiName + ' classes; ' + b.recHi + ' of ' + b.rec +
    ' records there (' + b.label + ')'] : [];
}
function lsPalette(n) { return ['1a9850', '91cf60', 'd9ef8b', 'fee08b', 'fc8d59', 'd73027'].slice(6 - Math.min(n, 6)); }
function landslideCard(R) {
  var k = MAS.card('Landslides • susceptibility and hazard (IUCN threat 10.3)');
  if (!R.LS || !R.LS.done) { k.add(MAS.cardLabel('Landslide layers load after fire and deforestation...')); return k; }
  var LS = R.LS, rows = [], H = [['Layer', 'string'], ['Extent', 'string'], ['Class', 'string'], ['km2', 'number'], ['Percent', 'number']];
  LS.layers.forEach(function (r) {
    if (!LS.scopes.some(function (s) { var a = lsShares(r, s); return a.tot + a.other > 0; })) {
      k.add(MAS.cardLabel(r.l.label + ': no values in the range (the layer is masked here, e.g. negligible hazard or outside 60°S-72°N).'));
      return;
    }
    var leg = lsLegend(r.l), codes = Object.keys(leg).map(Number).sort(function (a, b) { return a - b; });
    k.add(MAS.cardLabel(r.l.label + (r.l.type === 'freq' ? ' - annual frequency of significant landslides per km²' : '') +
      '. AOO at 250 m, EOO at ' + lsScale(R, 'EOO') + ' m (source grid ~1 km).'));
    k.add(MAS.mkChart(MAS.dataTable([['Class', 'string']].concat(LS.scopes.map(function (s) { return ['% of the ' + s, 'number']; })),
      codes.map(function (c) { return [leg[c]].concat(LS.scopes.map(function (s) { var t = lsShares(r, s).tot; return t ? 100 * (r[s][c] || 0) / t : 0; })); })),
      'ColumnChart', MAS.themed({title: r.l.label, colors: ['#8c510a', '#d8b365'], vAxis: {title: '%'}, legend: {position: 'bottom'}})));
    LS.scopes.forEach(function (s) {
      var a = lsShares(r, s);
      k.add(MAS.cardLabel(s + ': ' + MAS.fmt(a.pctHi, 1) + '% (' + MAS.fmtHa(a.hi) + ') in ' + lsHighName(r.l) +
        (r.l.type === 'freq' ? '; expected significant landslides: ' + MAS.fmt(r[s + 'n'], 2) + ' per year' : '') +
        (a.other > 0 ? '. Values outside the legend: ' + MAS.fmtHa(a.other) + ' (no data, or another coding - check the classes in MAS.LANDSLIDE, config.js)' : '') + '.'));
      codes.forEach(function (c) { rows.push([r.l.label, s, leg[c], MAS.round(r[s][c] || 0, 3), MAS.round(a.tot ? 100 * (r[s][c] || 0) / a.tot : 0, 2)]); });
    });
    var a0 = lsShares(r, 'AOO');
    k.add(MAS.cardLabel('Records: ' + a0.recHi + ' of ' + a0.rec + ' accepted records in ' + lsHighName(r.l) + '.'));
    codes.forEach(function (c) { rows.push([r.l.label, 'records', leg[c], r.recs[c] || 0, a0.rec ? MAS.round(100 * (r.recs[c] || 0) / a0.rec, 2) : 0]); });
  });
  if (LS.events) k.add(MAS.cardLabel('NASA Global Landslide Catalog (reported rainfall-triggered events 1970-2019, biased towards populated places): ' +
    LS.scopes.map(function (s) { return LS.events[s] + ' in the ' + s; }).join(', ') + '.'));
  LS.missing.forEach(function (l) { k.add(MAS.cardLabel('Not found: ' + l.id + ' (' + l.label + ').')); });
  LS.failed.forEach(function (l) { k.add(MAS.cardLabel('Request failed: ' + l.label + '.')); });
  if (!LS.layers.length) k.add(MAS.cardLabel('No landslide raster available. Download the GeoTIFF (NASA susceptibility: gpm.nasa.gov/landslides/projects.html; ' +
    'Arup/World Bank hazard: datacatalog.worldbank.org, dataset 0037584), upload it in the Code Editor (Assets > NEW > GeoTIFF) under the asset id set in ' +
    'MAS.LANDSLIDE (config.js) and share it as "Anyone can read".'));
  else {
    k.add(MAS.cardLabel('Susceptibility shows where terrain favours landslides (slope, geology, faults, roads, forest loss) at ~1 km, not where they happened; ' +
      'cliff and rock-outcrop species sit in high classes by nature. Geological events are part of natural disturbance regimes: code 10.3 when the species ' +
      'has lost resilience (few, small or isolated subpopulations, other threats), and consider it as the plausible threat that defines locations only with ' +
      'local evidence of events.'));
    k.add(ui.Button({label: 'Show landslide layers on the map (EOO)', onClick: function () {
      LS.layers.forEach(function (r) {
        var img = lsRaw(r.l), codes = Object.keys(lsLegend(r.l)).map(Number);
        if (r.l.breaks) img = lsImage(r.l);
        Map.addLayer(r.l.type === 'class' ? img.clip(R.eooGeom || R.cellsGeom) : img.log10().clip(R.eooGeom || R.cellsGeom),
          r.l.type === 'class' ? {min: Math.min.apply(null, codes), max: Math.max.apply(null, codes), palette: lsPalette(codes.length)} :
            {min: -5, max: -1, palette: lsPalette(6)}, r.l.label + (r.l.type === 'freq' ? ' (log10)' : ''));
      });
    }}));
    MAS.dlLink(k, 'Landslide classes (CSV)', MAS.rowsFC(H, rows), 'csv', MAS.safeName(R.cfg.species) + '_landslides', MAS.colsOf(H));
  }
  return k;
}
