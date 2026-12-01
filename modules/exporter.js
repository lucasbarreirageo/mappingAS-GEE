/**** mappingAS GEE 2.1 - module "exporter": Word export of the tabs and spatial data
 * Section 29: every tab ends with an "Export this tab" card that writes a Word document (.docx) with the
 * headings, texts, tables and charts of the tab (charts redrawn as SVG images, Word 2016/365 or later) and the
 * settings of the run. The Summary tab exports all tabs at once and lists every spatial layer (vectors and
 * rasters) for download.
 * How it works: the tab is drawn again with MAS.CAPTURE switched on; the helpers that draw headings, notes,
 * cards, charts, tables and download links (layout, utils, charts) record what they draw. Tables computed on the
 * servers are fetched with evaluate. The file is zipped in the browser (deflate, computed in steps so the page
 * stays responsive) and offered as a data link (about 1.4 MB at most).
 * Uses: layout, utils, charts, documents, rasters, downloads, run
 ****/

// ============================================================================
// 29. TAB EXPORTS AND SPATIAL DATA
// ============================================================================

var MAS = null;   // shared namespace, set by define()

exports.define = function (ns) {
  MAS = ns;
  MAS.tabExport = tabExport;
  MAS.spatialPanel = spatialPanel;
  MAS.allTabsExport = allTabsExport;
  MAS.captureTab = captureTab;
  MAS.chartSvg = chartSvg;
  MAS.docxFiles = docxFiles;
  MAS.zipAsync = zipAsync;
  MAS.exportTabs = exportTabs;
};

exports.run = function () {
  MAS.CAPTURE = null;        // list of drawn items while a tab is captured
  MAS.EXPORT_OUT = {};       // output panel of the export card of each tab
  // tabs with an export card and the function that draws each one
  MAS.EXPORT_TABS = [['Time series', MAS.renderTimeSeriesTab], ['Conversion', MAS.renderConversionTab], ['Habitat', MAS.renderHabitatTab],
    ['Threats', MAS.renderThreatsTab], ['Climate', MAS.renderClimateTab], ['Bioclimate model', MAS.renderSdmTab],
    ['Protected areas', MAS.renderPATab], ['Red List', MAS.renderRedListTab], ['Summary', MAS.renderAssessmentTab]];
};

var EXPORT_MAX_B64 = 1900000;   // longest data link (characters) that browsers open reliably
var SERVER_ROWS = 5000;          // rows fetched from each server-side table
var SERVER_WAIT_S = 90;          // seconds to wait for each server-side table before writing the file without it
var DOC_ROWS = 300;              // rows of each table written in Word (complete tables: CSV links of the tab)

// ---- small helpers
function xesc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function utf8(s) { return unescape(encodeURIComponent(s)); }
function later(fn) { ui.util.setTimeout(fn, 0); }
function cleanTitle(s) { return String(s || '').replace(/\s*\((CSV|GeoJSON|KML|SHP|XLSX)[^)]*\)\s*$/i, '').replace(/^[⬇\s]+/, '').replace(/\s+/g, ' ').trim(); }
function cellText(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return isFinite(v) ? (v % 1 === 0 ? String(v) : String(Math.round(v * 1000) / 1000)) : '';
  if (typeof v === 'object') return v.f !== undefined ? String(v.f) : v.v !== undefined ? cellText(v.v) : JSON.stringify(v);
  return String(v);
}
function b64decode(s) {   // base64 -> binary string (no dependence on atob)
  var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', o = [], i, n = 0, bits = 0;
  for (i = 0; i < s.length; i++) {
    var c = A.indexOf(s.charAt(i)); if (c < 0) continue;
    n = (n << 6) | c; bits += 6;
    if (bits >= 8) { bits -= 8; o.push(String.fromCharCode((n >> bits) & 255)); }
  }
  return o.join('');
}
var FALLBACK_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAeAAAAAwBAMAAAA7s7Q9AAAAGFBMVEX19fXs7OzR0dG+vr6np6eLi4twcHBcXFzzRmGMAAAE80lEQVR42u2Z309TVxzAP/e0dQ+TclsgZhtrb/2ZxcmKXfDNAMtYosnSBpBXJwhvi/MH/RvQzGzPAnHJXhAEdHuxOmHhSZPRTp+sVA4NPhhpewtxRlvu3cOlUhQzISZ74J6Xe3PPOd/v9/P9ce695yghtlgLbi1ch9hqAbaBbWAb2Aa2gW1gG9gGtoFtYBvYBraB/wvY1fhaZ9tbp3Wc3oSutvV0WK19o7LeIufdgat7TmpvZVVaeptcYdinKS29nSo4Pr64Ps87IAM4TvHBcXZoa005dk7D0dOJ0nAGarqboE1p6Q2iHOtSndHoKTalc31gJRK7+ubex8jK1Vnb7zAC4Jc12y/9qYGS24xzR17dmQK/B01fuxnx8HKE3XfnNVELSnh4EdyOpwPN1BTGNJ70/fReUtq5cinOMu6q6U5OdmjJsXZh7IwOSdpG2hV3P4jp7C2WwEdjTM8BrTuO/9pZGGwXL1yK75fvYokOLfn7ruiQBGgJXnkc9j6YdHYWB1xhT3IS8f3PZy98fbPt2q7oaE13chJjEf8ivjstwSuyXbzc5taBQhxB3fC2I3L0DI5i7i+EuxhnkeCEninZ2VkYdIW1C4DrtHHp2a7o0N5gLNEuXoxvLMLeWQDfSIih8y5EcjjVJwHEw6kgoAFpHBWKzwrK1SeXm2OPVZEcFw+nvh1oZui8q5Dqk4dUcNYORvAP76Y5NhXENxICU4g8fiik+qRvJATkcc9R6awdjCCSv304ZiW3An4MFUDMAkJClRufDuw4qQHNsccqvksAhb7L4UKqb762P4RIjm8wpVUdIJVNg3lNM+KlbiP+SIPi3jaNvzUxq5ivyvrA7ETQiGPE45lMHsxrpYKsml5YYiGbVj6ffaStiFwUcx631Z3KpoG04ksLd9X0whJGvGp6wfKjM6uYoAIort4mhGRf123Uji7VjI1HVrSSWimFp16g6nY2zarB75rSVtPR2dOs3jBXiw0TWB4Itf6YPfpcAtt+eDAOKCamaoKJqaOwp1m9AdyxfJdHMudxRXmCjg7MKY8CxqoOkIFc3mOoOnlMVImF0Dyxaktdf+uER/Kg/3jCkXzWOB5naUXrymDRFigCahjzprnhGtY/Kj1oHHr+2RujMjEPRuCfmKLw8uLRdcSsN6twEVzWbTqQCsvyvtwBPfeFfN2W/TdQsHjMVDaN/y5k0mTjziNA/rXRhb4zAENyM6t0NlBK1e26tt44qRoOH2b6VegVlNVFtnyWrlKJhj9X9orX6wzvmiXZ9EgjoOsqlYCuWWn81SjMISxgAF8pKQCoXKvVMyGwJm8GuOjUvGEA0+FtBMir5W/5em+dbt53w+QJj+Ua836gKbFqv8PbSF7lkAqZg9UVVHt95v36qtLXQc5vemS5VGOnNAMyc7C6AsgcrFYB534J9+otscu7vJ/iwxWo9nGvfmfCFahxr9Wq1++GvJoJeb7cBLA59k2rJel6lwRI9JR5bnlP1wzILDyd7z48CcDtlk/KYna9S5amFOdPjDHXPsOthkjJOMMwpSyXapi6gSzOnxgDlp9FJOBwRc8y01ArRdR5zpjqSoksyw2RP5hpOJxYbgiPrtVa2HsYEj21Uycr+N+PWjb94be2SsNsraMWIbfY39LLBPbpoX16aG8A2MA2sA1sA9vANrANbAPbwDawDWwDv4+mhLYY8L9mmtzNrqntigAAAABJRU5ErkJggg==';   // shown by programs that cannot read SVG images

// ---- ZIP with deflated entries; CRC-32 and compression computed in steps
var CRC_T = null;
function crcTable() {
  if (CRC_T) return CRC_T;
  CRC_T = [];
  for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T.push(c >>> 0); }
  return CRC_T;
}
function u16(n) { return String.fromCharCode(n & 255, (n >>> 8) & 255); }
function u32(n) { return u16(n & 0xffff) + u16((n >>> 16) & 0xffff); }
// files: [{name, data}] with data as binary strings (bytes 0-255); each file is deflated; cb(zip binary string)
function zipAsync(files, cb, prog) {
  var fi = 0, comp = [];
  (function next() {
    if (fi >= files.length) { cb(assemble()); return; }
    deflateAsync(files[fi].data, function (z, crc) {
      comp.push({z: z, crc: crc}); fi++;
      if (prog) prog(fi, files.length);
      later(next);
    });
  })();
  function assemble() {
    var loc = [], cen = [], off = 0;
    files.forEach(function (f, i) {
      var z = comp[i].z, crc = comp[i].crc;
      var hd = u32(0x04034b50) + u16(20) + u16(0) + u16(8) + u16(0) + u16(0x21) + u32(crc) + u32(z.length) + u32(f.data.length) + u16(f.name.length) + u16(0) + f.name;
      cen.push(u32(0x02014b50) + u16(20) + u16(20) + u16(0) + u16(8) + u16(0) + u16(0x21) + u32(crc) + u32(z.length) + u32(f.data.length) +
        u16(f.name.length) + u16(0) + u16(0) + u16(0) + u16(0) + u32(0) + u32(off) + f.name);
      loc.push(hd, z); off += hd.length + z.length;
    });
    var cd = cen.join('');
    return loc.join('') + cd + u32(0x06054b50) + u16(0) + u16(0) + u16(files.length) + u16(files.length) + u32(cd.length) + u32(off) + u16(0);
  }
}

// ---- DEFLATE (fixed Huffman codes, greedy LZ77 with a 3-byte hash): XML shrinks 5-10 times, so the files stay
// under the size limit of data links. Input and output are binary strings; work is split in steps.
var DF = null;
function dfTables() {
  if (DF) return DF;
  var rev = function (c, n) { var r = 0; for (var i = 0; i < n; i++) { r = (r << 1) | (c & 1); c >>= 1; } return r; };
  var lit = [], i, j;
  for (i = 0; i < 288; i++) {
    var c, n;
    if (i < 144) { c = 0x30 + i; n = 8; } else if (i < 256) { c = 0x190 + i - 144; n = 9; } else if (i < 280) { c = i - 256; n = 7; } else { c = 0xC0 + i - 280; n = 8; }
    lit.push([rev(c, n), n]);
  }
  var lb = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  var le = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  var db = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  var de = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  var len = [];   // length 3..258 -> [symbol, extra bits, extra value]
  for (i = 0; i < lb.length; i++) for (j = lb[i]; j < (i + 1 < lb.length ? lb[i + 1] : 259); j++) len[j] = [257 + i, le[i], j - lb[i]];
  len[258] = [285, 0, 0];
  var dist = [];   // distance code (reversed 5 bits) per code index
  for (i = 0; i < 30; i++) dist.push(rev(i, 5));
  DF = {lit: lit, len: len, db: db, de: de, dist: dist};
  return DF;
}
function distCode(d) { var b = DF.db, lo = 0, hi = 29; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (b[m] <= d) lo = m; else hi = m - 1; } return lo; }
// compresses s; calls back with the raw deflate stream; also returns the CRC-32 of s
function deflateAsync(s, cb) {
  var T = dfTables(), C = crcTable(), out = [], bb = 0, bc = 0, head = [], i = 0, crc = -1, n = s.length, STEP = 30000, ci = 0;
  var put = function (v, nb) { bb |= v << bc; bc += nb; while (bc >= 8) { out.push(String.fromCharCode(bb & 255)); bb >>>= 8; bc -= 8; } };
  put(1, 1); put(1, 2);   // final block, fixed Huffman codes
  (function step() {
    var end = Math.min(n, i + STEP), k;
    for (k = ci; k < Math.min(n, end); k++) crc = C[(crc ^ s.charCodeAt(k)) & 255] ^ (crc >>> 8);
    ci = k;
    while (i < end) {
      var best = 0, bd = 0;
      if (i + 2 < n) {
        var h = ((s.charCodeAt(i) << 10) ^ (s.charCodeAt(i + 1) << 5) ^ s.charCodeAt(i + 2)) & 0xffff, p = head[h];
        head[h] = i;
        if (p !== undefined && i - p <= 32768) {
          var mx = Math.min(258, n - i), L = 0;
          while (L < mx && s.charCodeAt(p + L) === s.charCodeAt(i + L)) L++;
          if (L >= 3) { best = L; bd = i - p; }
        }
      }
      if (best) {
        var lc = T.len[best], lt = T.lit[lc[0]];
        put(lt[0], lt[1]); if (lc[1]) put(lc[2], lc[1]);
        var dc = distCode(bd); put(T.dist[dc], 5); if (T.de[dc]) put(bd - T.db[dc], T.de[dc]);
        for (var q = i + 1; q < i + best && q + 2 < n; q++) head[((s.charCodeAt(q) << 10) ^ (s.charCodeAt(q + 1) << 5) ^ s.charCodeAt(q + 2)) & 0xffff] = q;
        i += best;
      } else { var t = T.lit[s.charCodeAt(i)]; put(t[0], t[1]); i++; }
    }
    if (i < n) { later(step); return; }
    var e = T.lit[256]; put(e[0], e[1]);
    if (bc > 0) out.push(String.fromCharCode(bb & 255));
    cb(out.join(''), (crc ^ -1) >>> 0);
  })();
}

// ---- Word document: blocks = [{k: 'title'|'h1'|'h2'|'h3'|'p'|'small', text} | {k: 'table', title, header, rows, note} | {k: 'img', svg, title, w, h}]
var W_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
function wRun(t, o) {
  o = o || {};
  var pr = (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + (o.sz ? '<w:sz w:val="' + o.sz + '"/>' : '');
  return String(t).split('\n').map(function (line, i) {
    return (i ? '<w:r><w:br/></w:r>' : '') + '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + xesc(line) + '</w:t></w:r>';
  }).join('');
}
function wPara(t, style, o) { return '<w:p>' + (style ? '<w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' : '') + wRun(t, o) + '</w:p>'; }
function wTable(header, rows) {
  var cell = function (v, head) {
    return '<w:tc><w:tcPr>' + (head ? '<w:shd w:val="clear" w:color="auto" w:fill="E8F0E8"/>' : '') + '</w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>' +
      wRun(cellText(v), {b: head, sz: 16}) + '</w:p></w:tc>';
  };
  var bd = '<w:top w:val="single" w:sz="4" w:color="BFBFBF"/><w:left w:val="single" w:sz="4" w:color="BFBFBF"/><w:bottom w:val="single" w:sz="4" w:color="BFBFBF"/>' +
    '<w:right w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideH w:val="single" w:sz="4" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:color="BFBFBF"/>';
  return '<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>' + bd + '</w:tblBorders><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr>' +
    '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + header.map(function (h) { return cell(h, true); }).join('') + '</w:tr>' +
    rows.map(function (r) { return '<w:tr>' + header.map(function (h, j) { return cell(r[j], false); }).join('') + '</w:tr>'; }).join('') + '</w:tbl>';
}
function wImage(n, cx, cy) {   // SVG picture with a PNG fallback (Word 2016+ shows the SVG)
  return '<w:p><w:pPr><w:keepNext/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
    '<wp:docPr id="' + n + '" name="Chart ' + n + '"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
    '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + n + '" name="chart' + n + '.svg"/><pic:cNvPicPr/></pic:nvPicPr>' +
    '<pic:blipFill><a:blip r:embed="rIdP"><a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="rIdS' + n + '"/></a:ext></a:extLst></a:blip>' +
    '<a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
    '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
}
function docxFiles(blocks) {
  var body = [], imgs = [], nT = 0, nF = 0, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  blocks.forEach(function (b) {
    if (b.k === 'title') body.push(wPara(b.text, 'Title'));
    else if (b.k === 'h1') body.push(wPara(b.text, 'Heading1'));
    else if (b.k === 'h2') body.push(wPara(b.text, 'Heading2'));
    else if (b.k === 'h3') body.push(wPara(b.text, 'Heading3'));
    else if (b.k === 'small') body.push(wPara(b.text, null, {color: '595959', sz: 16}));
    else if (b.k === 'p') body.push(wPara(b.text));
    else if (b.k === 'table') {
      nT++;
      body.push(wPara('Table ' + nT + '. ' + b.title, 'Caption'));
      body.push(wTable(b.header, b.rows.slice(0, DOC_ROWS)));
      if (b.rows.length > DOC_ROWS || b.note) body.push(wPara((b.rows.length > DOC_ROWS ? 'First ' + DOC_ROWS + ' of ' + b.rows.length + ' rows; the complete table is the CSV link of the tab. ' : '') + (b.note || ''), null, {color: '595959', sz: 16}));
    } else if (b.k === 'img') {
      nF++; imgs.push(b.svg);
      var cx = 5760720, cy = Math.round(cx * b.h / b.w);   // 16 cm wide
      body.push(wImage(nF, cx, cy));
      body.push('<w:p><w:pPr><w:pStyle w:val="Caption"/><w:keepNext w:val="0"/><w:spacing w:before="40" w:after="200"/></w:pPr>' + wRun('Figure ' + nF + '. ' + b.title) + '</w:p>');
    }
  });
  var styles = X + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="20"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
    ['Title:36:1F5F3A', 'Heading1:30:1F5F3A', 'Heading2:24:2E7D4F', 'Heading3:21:333333'].map(function (s) {
      var p = s.split(':');
      return '<w:style w:type="paragraph" w:styleId="' + p[0] + '"><w:name w:val="' + (p[0] === 'Title' ? 'Title' : p[0].replace('Heading', 'heading ')) + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>' +
        '<w:pPr><w:keepNext/><w:spacing w:before="' + (p[0] === 'Heading3' ? 160 : 240) + '" w:after="80"/>' + (p[0] === 'Title' ? '' : '<w:outlineLvl w:val="' + (Number(p[0].slice(-1)) - 1) + '"/>') + '</w:pPr>' +
        '<w:rPr><w:b/><w:color w:val="' + p[2] + '"/><w:sz w:val="' + p[1] + '"/></w:rPr></w:style>';
    }).join('') +
    '<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="120" w:after="60"/></w:pPr><w:rPr><w:b/><w:sz w:val="18"/></w:rPr></w:style></w:styles>';
  var rels = ['<Relationship Id="rIdSt" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '<Relationship Id="rIdP" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/fallback.png"/>'];
  imgs.forEach(function (s, i) { rels.push('<Relationship Id="rIdS' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/chart' + (i + 1) + '.svg"/>'); });
  var files = [
    {name: '[Content_Types].xml', data: X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="svg" ContentType="image/svg+xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
    {name: '_rels/.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name: 'word/document.xml', data: X + '<w:document ' + W_NS + '><w:body>' + body.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>'},
    {name: 'word/styles.xml', data: styles},
    {name: 'word/_rels/document.xml.rels', data: X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>'}
  ];
  files.forEach(function (f) { f.data = utf8(f.data); });
  files.push({name: 'word/media/fallback.png', data: b64decode(FALLBACK_PNG)});
  imgs.forEach(function (s, i) { files.push({name: 'word/media/chart' + (i + 1) + '.svg', data: utf8(s)}); });
  return files;
}

// ---- charts as SVG (from the data table and options given to ui.Chart)
var PALETTE = ['#3366cc', '#dc3912', '#ff9900', '#109618', '#990099', '#0099c6', '#dd4477', '#66aa00', '#b82e2e', '#316395'];
function niceTicks(lo, hi, n) {
  if (hi === lo) { hi = lo + 1; lo = lo - (lo === 0 ? 0 : 1); }
  var raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / mag;
  var st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag, a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, t = [];
  for (var v = a; v <= b + st / 2; v += st) t.push(Math.abs(v) < st / 1e6 ? 0 : v);
  return {lo: a, hi: b, ticks: t, step: st};
}
function tickLabel(v, st) { return MAS.fmt(v, st < 0.01 ? 3 : st < 0.1 ? 2 : st < 1 ? 1 : 0); }
function svgText(x, y, t, o) {
  o = o || {};
  return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" font-family="Arial, Helvetica, sans-serif" font-size="' + (o.size || 11) + '" fill="' + (o.color || '#333') + '"' +
    (o.anchor ? ' text-anchor="' + o.anchor + '"' : '') + (o.bold ? ' font-weight="bold"' : '') + (o.rot ? ' transform="rotate(' + o.rot + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"' : '') + '>' + xesc(t) + '</text>';
}
// item: {type, dt: {cols, rows}, opts}; returns {svg, w, h, title} or null
function chartSvg(item) {
  var dt = item.dt, o = item.opts || {}, type = item.type;
  if (!dt || !dt.cols || dt.cols.length < 2 || !dt.rows || !dt.rows.length) return null;
  var val = function (c) { return c && typeof c === 'object' ? c.v : c; };
  var cats = dt.rows.map(function (r) { return cellText(val(r.c[0])); }), series = [];
  dt.cols.forEach(function (c, j) {
    if (j === 0) return;
    var role = c.role || (c.p && c.p.role);
    if (role === 'style' && series.length) { series[series.length - 1].pc = dt.rows.map(function (r) { var v = val(r.c[j]); return v ? String(v).replace(/^color:\s*/, '') : null; }); return; }
    if (role || c.type !== 'number') return;
    var k = series.length, so = (o.series && o.series[k]) || {};
    series.push({name: c.label, vals: dt.rows.map(function (r) { var v = val(r.c[j]); return typeof v === 'number' && isFinite(v) ? v : null; }),
      color: so.color || (o.colors && o.colors[k]) || PALETTE[k % PALETTE.length], axis: so.targetAxisIndex || 0, dash: !!so.lineDashStyle,
      kind: type === 'ComboChart' ? (so.type || o.seriesType || 'bars') : type === 'LineChart' ? 'line' : type === 'AreaChart' ? 'area' : 'bars'});
  });
  if (!series.length) return null;
  var title = o.title || item.title || '', W = 900, H = 430, g = [];
  if (type === 'PieChart') return pieSvg(cats, series[0], o, title);
  var horiz = type === 'BarChart', stacked = !!o.isStacked, n = cats.length;
  // legend rows at the bottom
  var leg = series.length > 1 || o.legend !== 'none' ? series : [], legRows = [], cur = [], wl = 0;
  leg.forEach(function (s) { var w = 26 + Math.min(40, String(s.name).length) * 6.2; if (wl + w > W - 40 && cur.length) { legRows.push(cur); cur = []; wl = 0; } cur.push(s); wl += w; });
  if (cur.length) legRows.push(cur);
  var L = 70, Rm = series.some(function (s) { return s.axis === 1; }) ? 70 : 20, T = 14, B = 52 + legRows.length * 18;   // the title goes in the caption
  if (horiz) L = Math.min(260, 20 + Math.max.apply(null, cats.map(function (c) { return Math.min(40, c.length); })) * 6.2);
  var pw = W - L - Rm, ph = H - T - B;
  // value ranges per axis
  var rng = [[Infinity, -Infinity], [Infinity, -Infinity]];
  if (stacked) {
    for (var i = 0; i < n; i++) { var pos = 0, neg = 0; series.forEach(function (s) { var v = s.vals[i]; if (v > 0) pos += v; else if (v < 0) neg += v; }); rng[0][0] = Math.min(rng[0][0], neg); rng[0][1] = Math.max(rng[0][1], pos); }
  } else series.forEach(function (s) { s.vals.forEach(function (v) { if (v !== null) { rng[s.axis][0] = Math.min(rng[s.axis][0], v); rng[s.axis][1] = Math.max(rng[s.axis][1], v); } }); });
  var ax = rng.map(function (r, k) {
    if (!isFinite(r[0])) return null;
    var lo = r[0], hi = r[1];
    if (series.some(function (s) { return s.axis === k && (s.kind === 'bars' || s.kind === 'area'); }) || stacked) { lo = Math.min(lo, 0); hi = Math.max(hi, 0); }
    return niceTicks(lo, hi, 5);
  });
  if (!ax[0]) ax[0] = ax[1];
  var band = (horiz ? ph : pw) / n;
  var P = function (i) { return (horiz ? T : L) + band * (i + 0.5); };   // category centre
  var V = function (v, k) { var a = ax[k] || ax[0], f = (v - a.lo) / (a.hi - a.lo); return horiz ? L + pw * f : T + ph * (1 - f); };
  // grid and value axes
  ax.forEach(function (a, k) {
    if (!a || (k === 1 && !series.some(function (s) { return s.axis === 1; }))) return;
    a.ticks.forEach(function (t) {
      var p = V(t, k);
      if (k === 0) g.push(horiz ? '<line x1="' + p.toFixed(1) + '" x2="' + p.toFixed(1) + '" y1="' + T + '" y2="' + (T + ph) + '" stroke="' + (t === 0 ? '#888' : '#e3e3e3') + '"/>' :
        '<line x1="' + L + '" x2="' + (L + pw) + '" y1="' + p.toFixed(1) + '" y2="' + p.toFixed(1) + '" stroke="' + (t === 0 ? '#888' : '#e3e3e3') + '"/>');
      g.push(horiz ? svgText(p, T + ph + 16, tickLabel(t, a.step), {anchor: 'middle'}) :
        svgText(k === 0 ? L - 6 : L + pw + 6, p + 4, tickLabel(t, a.step), {anchor: k === 0 ? 'end' : 'start'}));
    });
  });
  var vt = (o.vAxis && o.vAxis.title) || (o.vAxes && o.vAxes[0] && o.vAxes[0].title), vt2 = o.vAxes && o.vAxes[1] && o.vAxes[1].title, ht = o.hAxis && o.hAxis.title;
  if (vt && !horiz) g.push(svgText(16, T + ph / 2, vt, {anchor: 'middle', rot: -90}));
  if (vt2 && !horiz) g.push(svgText(W - 10, T + ph / 2, vt2, {anchor: 'middle', rot: 90}));
  if (ht) g.push(svgText(horiz ? L + pw / 2 : L + pw / 2, T + ph + (horiz ? 34 : 38), ht, {anchor: 'middle'}));
  if (horiz && vt) g.push(svgText(L + pw / 2, T + ph + 34, vt, {anchor: 'middle'}));
  // category labels
  var every = Math.max(1, Math.ceil(n / (horiz ? ph / 14 : pw / 48)));
  cats.forEach(function (c, i) {
    if (i % every) return;
    g.push(horiz ? svgText(L - 6, P(i) + 4, c.length > 40 ? c.substring(0, 39) + '…' : c, {anchor: 'end'}) : svgText(P(i), T + ph + 16, c.length > 14 ? c.substring(0, 13) + '…' : c, {anchor: 'middle'}));
  });
  // marks: bars, then areas, then lines
  var bars = series.filter(function (s) { return s.kind === 'bars'; }), nb = stacked ? 1 : bars.length, bw = band * 0.75 / Math.max(1, nb);
  var acc = [], accN = [];
  for (var c0 = 0; c0 < n; c0++) { acc.push(0); accN.push(0); }
  bars.forEach(function (s, j) {
    s.vals.forEach(function (v, i) {
      if (v === null) return;
      var a0 = stacked ? (v >= 0 ? acc[i] : accN[i]) : 0, a1 = a0 + v;
      if (stacked) { if (v >= 0) acc[i] = a1; else accN[i] = a1; }
      var p0 = V(a0, s.axis), p1 = V(a1, s.axis), off = P(i) - band * 0.375 + (stacked ? 0 : j * bw), col = s.pc && s.pc[i] ? s.pc[i] : s.color;
      g.push(horiz ? '<rect x="' + Math.min(p0, p1).toFixed(1) + '" y="' + off.toFixed(1) + '" width="' + Math.abs(p1 - p0).toFixed(1) + '" height="' + (stacked ? band * 0.75 : bw).toFixed(1) + '" fill="' + col + '"/>' :
        '<rect x="' + off.toFixed(1) + '" y="' + Math.min(p0, p1).toFixed(1) + '" width="' + (stacked ? band * 0.75 : bw).toFixed(1) + '" height="' + Math.abs(p1 - p0).toFixed(1) + '" fill="' + col + '"/>');
    });
  });
  var base = []; for (var c1 = 0; c1 < n; c1++) base.push(0);
  series.filter(function (s) { return s.kind === 'area'; }).forEach(function (s) {
    var top = [], bot = [];
    s.vals.forEach(function (v, i) { var b0 = stacked ? base[i] : 0, b1 = b0 + (v || 0); top.push(P(i).toFixed(1) + ',' + V(b1, s.axis).toFixed(1)); bot.unshift(P(i).toFixed(1) + ',' + V(b0, s.axis).toFixed(1)); if (stacked) base[i] = b1; });
    g.push('<polygon points="' + top.concat(bot).join(' ') + '" fill="' + s.color + '" fill-opacity="' + (stacked ? 0.85 : 0.35) + '" stroke="' + s.color + '"/>');
  });
  series.filter(function (s) { return s.kind === 'line'; }).forEach(function (s) {
    var seg = [], segs = [];
    s.vals.forEach(function (v, i) { if (v === null) { if (seg.length) segs.push(seg); seg = []; } else seg.push(P(i).toFixed(1) + ',' + V(v, s.axis).toFixed(1)); });
    if (seg.length) segs.push(seg);
    segs.forEach(function (sg) { g.push('<polyline fill="none" stroke="' + s.color + '" stroke-width="2"' + (s.dash ? ' stroke-dasharray="6 4"' : '') + ' points="' + sg.join(' ') + '"/>'); });
    if (n <= 60) s.vals.forEach(function (v, i) { if (v !== null) g.push('<circle cx="' + P(i).toFixed(1) + '" cy="' + V(v, s.axis).toFixed(1) + '" r="2.6" fill="' + (s.pc && s.pc[i] ? s.pc[i] : s.color) + '"/>'); });
  });
  g.push('<rect x="' + L + '" y="' + T + '" width="' + pw + '" height="' + ph + '" fill="none" stroke="#bbb"/>');
  legRows.forEach(function (row, r) {
    var x = 40, y = H - legRows.length * 18 + r * 18 + 2;
    row.forEach(function (s) {
      g.push('<rect x="' + x + '" y="' + (y - 9) + '" width="14" height="10" fill="' + s.color + '"/>');
      g.push(svgText(x + 19, y, String(s.name).substring(0, 40), {size: 11}));
      x += 26 + Math.min(40, String(s.name).length) * 6.2;
    });
  });
  return {svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' + g.join('') + '</svg>',
    w: W, h: H, title: title};
}
function pieSvg(cats, s, o, title) {
  var W = 900, H = 430, cx = 230, cy = 230, r1 = 170, r0 = o.pieHole ? r1 * o.pieHole : 0, tot = 0, a = -Math.PI / 2, g = [], items = [];
  s.vals.forEach(function (v, i) { if (v > 0) { tot += v; items.push([v, (o.colors && o.colors[i]) || (o.slices && o.slices[i] && o.slices[i].color) || PALETTE[i % PALETTE.length], cats[i]]); } });
  if (!(tot > 0)) return null;

  var pt = function (r, t) { return (cx + r * Math.cos(t)).toFixed(2) + ' ' + (cy + r * Math.sin(t)).toFixed(2); };
  items.forEach(function (it, i) {
    var da = 2 * Math.PI * it[0] / tot, a2 = a + Math.min(da, 2 * Math.PI - 1e-4), big = da > Math.PI ? 1 : 0;
    g.push('<path d="M ' + pt(r1, a) + ' A ' + r1 + ' ' + r1 + ' 0 ' + big + ' 1 ' + pt(r1, a2) + (r0 ? ' L ' + pt(r0, a2) + ' A ' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + pt(r0, a) : ' L ' + cx + ' ' + cy) +
      ' Z" fill="' + it[1] + '" stroke="#fff" stroke-width="1"/>');
    a += da;
    if (i < 22) { var y = 60 + i * 16; g.push('<rect x="450" y="' + (y - 9) + '" width="12" height="10" fill="' + it[1] + '"/>'); g.push(svgText(468, y, String(it[2]).substring(0, 50) + ' - ' + MAS.fmt(100 * it[0] / tot, 1) + '%')); }
  });
  return {svg: '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><rect width="' + W + '" height="' + H + '" fill="#ffffff"/>' + g.join('') + '</svg>',
    w: W, h: H, title: title};
}

// ---- capture: draw a tab again with MAS.CAPTURE on and keep what the drawing helpers record
function captureTab(R, tab) {
  var fn = null;
  MAS.EXPORT_TABS.forEach(function (t) { if (t[0] === tab) fn = t[1]; });
  if (!fn) return [];
  var C = MAS.CAPTURE = [];
  try { fn(R); } catch (e) { C.push({k: 'p', text: 'Part of the tab could not be exported: ' + e.message}); }
  MAS.CAPTURE = null;
  return C;
}
function skipText(t) { return !t || /^(preparing|⬇|Preparing|Loading|Computing)/.test(t) || /expand icon|Click the expand/.test(t) || t.length < 2; }
// turns the captured items of one tab into Word blocks; tables computed on the servers become placeholders filled later
function digest(R, tab, C, D) {
  var last = tab, seen = {};
  var fresh = function (h, rows) {   // the same table is often drawn and also offered as a download: write it once
    var k = h.join('|') + '#' + rows.length + '#' + (rows[0] ? rows[0].map(cellText).join('|') : '');
    if (seen[k] || !rows.length) return false;
    seen[k] = 1; return true;
  };
  D.blocks.push({k: D.multi ? 'h1' : 'title', text: D.multi ? tab : R.cfg.species + ' - ' + tab});
  if (!D.multi) D.blocks.push({k: 'small', text: MAS.APP_VERSION + ', ' + new Date().toISOString().substring(0, 10) + '.'});
  C.forEach(function (it) {
    if (it.k === 'h') { last = it.text; D.blocks.push({k: 'h2', text: it.text}); }
    else if (it.k === 'card') { last = it.text; D.blocks.push({k: 'h3', text: it.text}); }
    else if (it.k === 'p') { if (!skipText(it.text)) D.blocks.push({k: it.small ? 'small' : 'p', text: it.text}); }
    else if (it.k === 'chart') {
      var head = [], idx = [];
      it.dt.cols.forEach(function (c, j) { if (!c.role && !(c.p && c.p.role)) { head.push(c.label); idx.push(j); } });
      fresh(head, it.dt.rows.map(function (r) { return idx.map(function (j) { var c = r.c[j]; return c && typeof c === 'object' ? c.v : c; }); }));
      var cs = null;
      try { cs = chartSvg(it); } catch (e) { cs = null; }
      if (cs) D.blocks.push({k: 'img', svg: cs.svg, w: cs.w, h: cs.h, title: (it.opts && it.opts.title) || last});
    } else if (it.k === 'table') {
      if (fresh(it.header, it.rows)) D.blocks.push({k: 'table', title: last, header: it.header, rows: it.rows});
    } else if (it.k === 'dl') {
      var title = cleanTitle(it.label) || last;
      if (it.rows) {
        var hd = it.rows.H.map(function (h) { return h[0]; });
        if (fresh(hd, it.rows.rows)) D.blocks.push({k: 'table', title: title, header: hd, rows: it.rows.rows});
      } else if (it.fc) {
        var s = {name: title, tab: tab, fc: it.fc, cols: it.cols};
        D.server.push(s);
        D.blocks.push({k: 'srv', s: s});
      }
    }
  });
}
// species, date and every setting of the run (end of the document)
function settingsRows(R) {
  var rows = [['Species', R.cfg.species], ['Generated', new Date().toISOString().substring(0, 16).replace('T', ' ') + ' UTC'], ['App', MAS.APP_VERSION]];
  Object.keys(R.cfg).sort().forEach(function (k) {
    var v = R.cfg[k];
    if (v === null || v === undefined || typeof v === 'function') return;
    if (typeof v === 'object') { if (v instanceof Array && v.length < 40 && v.every(function (x) { return typeof x !== 'object'; })) v = v.join(', '); else return; }
    rows.push([k, v]);
  });
  return rows;
}
// reads the server tables one by one (first SERVER_ROWS rows)
function fetchServer(D, msg, done) {
  var i = 0;
  (function next() {
    if (i >= D.server.length) { done(); return; }
    var s = D.server[i++], over = false;
    msg('Reading table ' + i + ' of ' + D.server.length + ' from the servers: ' + s.name + '...');
    // a table that does not answer in SERVER_WAIT_S is left out (its CSV link stays in the tab), so the file is still written
    var t = ui.util.setTimeout(function () { if (over) return; over = true; s.err = 'no answer in ' + SERVER_WAIT_S + ' s; use its CSV link'; next(); }, SERVER_WAIT_S * 1000);
    MAS.fcToDicts(s.fc.limit(SERVER_ROWS)).evaluate(function (list, err) {
      if (over) return;
      over = true; ui.util.clearTimeout(t);
      if (err || !list) { s.err = String(err); next(); return; }
      s.header = s.cols || (list[0] ? Object.keys(list[0]).filter(function (k) { return k.indexOf('system:') !== 0; }) : []);
      s.rows = list.map(function (d) { return s.header.map(function (c) { return d[c]; }); });
      next();
    });
  })();
}
// binary string -> download link (data URL with a type the browser downloads)
function binLink(out, name, bin, mime, note) {
  var b = MAS.b64encode(bin);
  if (b.length > EXPORT_MAX_B64) {
    out.add(ui.Label(name + ' has ' + MAS.fmt(bin.length / 1048576, 1) + ' MB: too large for a direct link. Export the tabs one by one.', {color: '#b30000', fontSize: '12px', whiteSpace: 'pre-wrap'}));
    return;
  }
  var l = ui.Label('⬇ ' + name + ' (' + MAS.fmt(bin.length / 1024, 0) + ' KB)', {color: '#1a5fb4', fontSize: '13px', fontWeight: 'bold'});
  l.setUrl('data:' + mime + ';base64,' + b);
  out.add(l);
  out.add(ui.Label((note ? note + ' ' : '') + 'If the browser saves it as "download", rename it to ' + name + '.', MAS.S.small));
}
// Word document of one or several tabs; messages go to the export card of outTab (drawn again during the capture)
function exportTabs(R, tabs, outTab) {
  var D = {blocks: [], server: [], multi: tabs.length > 1};
  var lab = null;
  var box = function () { return MAS.EXPORT_OUT[outTab]; };
  // a new label for every message: the export card is drawn again when its tab is captured or refreshed, and a
  // widget cannot be moved from the old card to the new one ("Widgets can only be added to one panel at a time")
  var msg = function (t) { lab = ui.Label(t, {fontSize: '12px', whiteSpace: 'pre-wrap'}); var o = box(); if (o) { o.clear(); o.add(lab); } };
  var name = MAS.safeName(R.cfg.species) + '_' + (D.multi ? 'all_tabs' : MAS.safeName(tabs[0]).toLowerCase()) + '.docx', ti = 0;
  (function capture() {   // one tab per browser turn
    if (MAS.stale(R)) return;
    if (ti < tabs.length) {
      digest(R, tabs[ti], captureTab(R, tabs[ti]), D);
      ti++;
      msg('Collecting the tabs: ' + ti + ' of ' + tabs.length + '...');
      later(capture);
      return;
    }
    fetchServer(D, msg, function () {
      var blocks = [];
      if (D.multi) blocks.push({k: 'title', text: R.cfg.species + ' - mappingAS GEE'}, {k: 'small', text: 'All tabs. ' + MAS.APP_VERSION + ', ' + new Date().toISOString().substring(0, 10) + '.'});
      D.blocks.forEach(function (b) {
        if (b.k !== 'srv') { blocks.push(b); return; }
        var s = b.s;
        if (s.rows && s.rows.length) blocks.push({k: 'table', title: s.name, header: s.header, rows: s.rows, note: s.rows.length >= SERVER_ROWS ? 'Table cut at ' + SERVER_ROWS + ' rows; the complete table is the CSV link of the tab.' : ''});
        else blocks.push({k: 'small', text: 'Table "' + s.name + '": ' + (s.err ? 'not read (' + s.err + ')' : 'no rows') + '.'});
      });
      blocks.push({k: D.multi ? 'h1' : 'h2', text: 'Settings'}, {k: 'table', title: 'Species, date and settings of the run', header: ['Setting', 'Value'], rows: settingsRows(R)});
      msg('Writing the Word file...');
      later(function () {
        var files = docxFiles(blocks);
        msg('Packing the file...');
        zipAsync(files, function (zip) {
          var o = box(); if (!o) return;
          o.clear();
          binLink(o, name, zip, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Charts are SVG images (Word 2016/365 or later, LibreOffice).');
        }, function (i, n) { if (lab) lab.setValue('Packing the file: ' + i + ' of ' + n + ' parts...'); });
      });
    });
  })();
}
// ---- export card at the end of a tab
function tabExport(R, tab) {
  var keep = MAS.CAPTURE; MAS.CAPTURE = null;
  var k = MAS.card('Export this tab'), out = ui.Panel();
  MAS.EXPORT_OUT[tab] = out;
  k.add(MAS.cardLabel('Word document with the texts, tables and charts of the tab and the settings of the run (charts as SVG images: Word 2016/365 or later, LibreOffice). ' +
    'Each table can also be downloaded as CSV from its link in the tab.'));
  k.add(ui.Button({label: 'Word (.docx)', onClick: function () { exportTabs(R, [tab], tab); }}));
  k.add(out);
  MAS.TABS[tab].add(k);
  MAS.CAPTURE = keep;
}
// ---- Summary tab: all tabs and all spatial layers
function allTabsExport(R) {
  var keep = MAS.CAPTURE; MAS.CAPTURE = null;
  var tabs = MAS.EXPORT_TABS.map(function (t) { return t[0]; }), k = MAS.card('Export all tabs'), out = ui.Panel();
  MAS.EXPORT_OUT.Summary = out;
  k.add(MAS.cardLabel('One Word document with the texts, tables and charts of all tabs (' + tabs.join(', ') + ') and the settings of the run.'));
  k.add(ui.Button({label: 'Word - all tabs (.docx)', onClick: function () { exportTabs(R, tabs, 'Summary'); }}));
  k.add(out);
  MAS.TABS.Summary.add(k);
  MAS.TABS.Summary.add(spatialPanel(R));
  MAS.CAPTURE = keep;
}
// ---- every spatial layer in one place
function vectorLayers(R) {
  var L = [];
  if (R.hullsFC) L.push(['EOO, total and national', R.hullsFC, 'EOO']);
  if (R.cellsFC) L.push(['AOO cells', R.cellsFC, 'AOO_cells']);
  if (R.loc && R.loc.cells && R.loc.cells.length) L.push(['Location cells', MAS.locCellsFC(R), 'location_cells']);
  if (R.recsFC) L.push(['Records', R.recsFC.select(['id', 'collector', 'number', 'country_declared', 'country_coord', 'country', 'mismatch', 'excluded', 'source']), 'records']);
  var sp = MAS.subpopFC(R);
  if (sp) L.push(['Subpopulations (circles of ' + MAS.fmt(R.subpop.radiusKm, 1) + ' km merged)', sp, 'subpopulations']);
  if (R.wdpaFC) L.push(['Protected areas intersecting the ' + (R.eooGeom ? 'EOO' : 'AOO') + ' (simplified 50 m)', MAS.paPolygonsFC(R), 'protected_areas']);
  return L;
}
function spatialPanel(R) {
  var k = MAS.card('Spatial data (all layers)'), pre = MAS.safeName(R.cfg.species);
  // vectors
  k.add(ui.Label('Vectors', {fontWeight: 'bold', fontSize: '13px', backgroundColor: MAS.TC().bg}));
  var fmtSel = ui.Select({items: ['GeoJSON', 'KML', 'KMZ', 'SHP', 'CSV'], value: 'GeoJSON', style: {width: '110px'}}), vOut = ui.Panel(), iOut = ui.Panel();
  k.add(MAS.cardRow([fmtSel, ui.Button({label: 'Links for all vector layers', onClick: function () {
    vOut.clear();
    var f = fmtSel.getValue().toLowerCase();
    vectorLayers(R).forEach(function (v) { MAS.dlLink(vOut, v[0] + ' (' + fmtSel.getValue() + ')', v[1], f, pre + '_' + v[2]); });
  }}), ui.Button({label: 'EOO, AOO and records with IUCN attributes (GeoJSON)', onClick: function () {
    try { MAS.fileLink(iOut, pre + '_IUCN_map.geojson', MAS.iucnGeoJSON(R), 'application/geo+json'); } catch (e) { iOut.clear(); iOut.add(ui.Label('Not available: ' + e.message, {color: '#b30000', fontSize: '12px'})); }
  }})]));
  k.add(vOut); k.add(iOut);
  // rasters
  k.add(ui.Label('Rasters (GeoTIFF)', {fontWeight: 'bold', fontSize: '13px', backgroundColor: MAS.TC().bg}));
  var prods = MAS.rasterProducts(R), checks = prods.map(function (p) { return ui.Checkbox({label: p[1], value: true, style: {backgroundColor: MAS.TC().bg, fontSize: '12px'}}); });
  checks.forEach(function (c) { k.add(c); });
  var yrs = MAS.uniq((R.years || []).concat(R.tsYears || [])).filter(function (y) { return y >= R.y0 && y <= R.y1; }).sort(function (a, b) { return a - b; }).map(String);
  var yearSel = ui.Select({items: yrs.length ? yrs : [String(R.year)], value: String(R.year), style: {width: '90px'}});
  var exts = (R.eooGeom ? ['EOO'] : []).concat(['AOO cells']), extSel = ui.Select({items: exts, value: exts[0], style: {width: '110px'}}), rOut = ui.Panel();
  var picked = function () { return prods.filter(function (p, i) { return checks[i].getValue(); }); };
  k.add(MAS.cardRow([ui.Label('Year', MAS.S.small), yearSel, ui.Label('Extent', MAS.S.small), extSel]));
  k.add(MAS.cardRow([ui.Button({label: 'GeoTIFF links for the selected layers', onClick: function () {
    rOut.clear();
    var list = picked(), i = 0;
    (function next() {
      if (i >= list.length) return;
      var p = list[i++], row = ui.Label(p[1] + ': preparing...', {fontSize: '12px', whiteSpace: 'pre-wrap'});
      rOut.add(row);
      var q;
      try { q = MAS.rasterJob(R, p[0], Number(yearSel.getValue()), extSel.getValue()); } catch (e) { row.setValue(p[1] + ': not available (' + e.message + ').'); row.style().set('color', '#8a6d00'); later(next); return; }
      var sc = MAS.downloadScale(q.spec, q.b);
      if (q.key === 'frag' && sc > 30) { row.setValue(p[1] + ': needs 30 m, use the Drive export.'); row.style().set('color', '#8a6d00'); later(next); return; }
      q.img.getDownloadURL({name: q.name, scale: sc, crs: 'EPSG:4326', region: ee.Geometry.Rectangle(q.b.box, null, false), format: 'GEO_TIFF'}, function (url, err) {
        if (err || !url) { row.setValue(p[1] + ': failed (' + err + ').'); row.style().set('color', '#b30000'); }
        else { row.setValue('⬇ ' + q.name + '.tif - ' + MAS.fmt(sc, 0) + ' m, ' + q.spec.nb + ' band(s), no data = ' + q.spec.nodata); row.setUrl(url); row.style().set('color', '#1a5fb4'); }
        next();
      });
    })();
  }}), ui.Button({label: 'Export the selected layers to Drive (native resolution)', onClick: function () {
    rOut.clear();
    var made = 0;
    picked().forEach(function (p) {
      try {
        var q = MAS.rasterJob(R, p[0], Number(yearSel.getValue()), extSel.getValue());
        Export.image.toDrive({image: q.img, description: q.name, folder: MAS.EXPORT_FOLDER, fileNamePrefix: q.name, region: ee.Geometry.Rectangle(q.b.box, null, false),
          scale: q.spec.native, crs: 'EPSG:4326', maxPixels: 1e13, fileFormat: 'GeoTIFF'});
        made++;
      } catch (e) { rOut.add(ui.Label(p[1] + ': ' + e.message, {fontSize: '12px', color: '#8a6d00'})); }
    });
    rOut.add(ui.Label(made ? made + ' export task(s) created: open the Tasks tab (top right) and press Run.' : 'Export tasks only work in the Code Editor (not in a published App).', {fontSize: '12px', whiteSpace: 'pre-wrap'}));
  }})]));
  k.add(MAS.cardLabel('Direct links are GeoTIFF in EPSG:4326, coarsened when needed to stay under 32 MB per file; the Drive export keeps the native resolution. ' +
    'Products of the whole period ignore the year. Climate and habitat products are available after their steps finish.'));
  k.add(rOut);
  return k;
}
