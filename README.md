# mappingAS GEE

**Preliminary IUCN Red List assessments in Google Earth Engine**

Version 2.4.0 · JavaScript (Earth Engine Code Editor / Earth Engine Apps) · Earth Engine version of the R package [mappingAS](https://github.com/lucasbarreirageo/mappingAS)

mappingAS GEE turns a table of occurrence records into a documented, preliminary IUCN Red List assessment. It
computes the range parameters of Criterion B, measures habitat loss and fragmentation from annual land-cover
maps, describes fire, deforestation and climate threats, fits a bioclimate model for Criterion A3, checks
protected-area coverage, evaluates criteria A to E with plausible ranges, and writes the IUCN supporting
documents (Word supplementary information, SIS coded tables, point and polygon files with IUCN attributes).
It runs entirely on Google's servers: nothing needs to be installed, and species occurring in several countries
are handled with the land-cover collection of each country.

> The results are **preliminary**. They support, but do not replace, an assessment by experts on the species
> following the IUCN Red List Categories and Criteria, the Guidelines and the Documentation Standards. Every
> code and value must be checked by the assessor before submission to the IUCN Red List (SIS).

---

## Contents

1. [Quick start](#1-quick-start)
2. [Input data](#2-input-data)
3. [Workflow and tabs](#3-workflow-and-tabs)
4. [Methods](#4-methods)
5. [Outputs](#5-outputs)
6. [Datasets](#6-datasets)
7. [Repository structure and architecture](#7-repository-structure-and-architecture)
8. [Development and contributing](#8-development-and-contributing)
9. [Limitations](#9-limitations)
10. [Versions](#10-versions)
11. [How to cite](#11-how-to-cite)
12. [References](#12-references)
13. [License and contact](#13-license-and-contact)

---

## 1. Quick start

**In the Earth Engine Code Editor** (requires an Earth Engine account and a Cloud project registered for Earth Engine):

1. Add the repository to your Code Editor:
   `https://code.earthengine.google.com/?accept_repo=users/paleomapas/mappingAS`
2. Open `users/paleomapas/mappingAS:app.js` and press **Run**.
3. Read the welcome screen, tick *I have read the instructions* and press **Start**, or **Try the example**
   (*Prepusa montana*, Gentianaceae, GBIF records; see *Built-in example* below).

**As an Earth Engine App**: the public App link will be listed here once published. Apps work in any browser
without an Earth Engine account, but cannot create export tasks (all results are delivered as download links).

**Step by step (as shown in the app)**

| Step | What to do |
|---|---|
| 1. Load the records | Panel 1: paste the table or type the asset id; choose the species and check the columns. |
| 2. Choose the data | Panels 2–4d: land cover and years, AOO cell (2 km), protected areas, generation length, species habitat (classes, elevation). |
| 3. Press Assess | Panel 5: the progress list shows each step; large ranges take a few minutes. |
| 4. Check the records | Red List tab, section 9: exclude records with errors or historical records, then press Assess again. |
| 5. Read the evidence | Map, Time series, Conversion, Habitat, Threats, Climate and Protected areas tabs. |
| 6. Decide | Red List tab: generation length, sub-criteria, population data, uncertainty; confirm habitat and threat codes. |
| 7. Export | Summary tab: HTML report and CSV. Red List tab: Word supplementary information, SIS tables, IUCN map files. |

Adding `?intro=0` to the link skips the welcome screen.

---

## 2. Input data

One row per record, with species, longitude and latitude (country is optional), as in `mappingAS::read_occurrences()`.

| Field | Recognised column names (examples) |
|---|---|
| Species | `species`, `scientificName`, `taxon`, `binomial` |
| Longitude | `decimalLongitude`, `longitude`, `lon`, `x` |
| Latitude | `decimalLatitude`, `latitude`, `lat`, `y` |
| Country (optional) | `country`, `countryCode` (ISO2 or ISO3 accepted) |
| Optional fields used in the checks and IUCN files | year, basis of record, catalogue number, collector, collector number |

Three ways to give the data:

* **Paste** a table copied from Excel or a CSV file (header in the first row) or a whole GeoJSON. Nothing is
  uploaded. If the browser removes line breaks, separate records with ` | `.
* **Asset**: upload the CSV in *Assets → NEW → CSV file* and paste the asset id. For a published App, share the
  asset as *Anyone can read*.
* **Built-in example** (*Example* in section 1 of the left panel; module `examples.js`): GBIF preserved specimens of
  three Gentianaceae, records as downloaded, chosen to exercise the land-cover products:

  | Species | Country | Records | Land cover used | GBIF download |
  |---|---|---|---|---|
  | *Prepusa montana* Mart. | Brazil (Chapada Diamantina) | 85 | MapBiomas | GBIF.org (19 December 2026) https://doi.org/10.15468/dl.wqrvff |
  | *Centaurium erythraea* Rafn | Germany | 134 | GLC_FCS30D; MODIS fire, Hansen | GBIF.org (19 December 2026) https://doi.org/10.15468/dl.mud4ud |
  | *Sebaea macrophylla* Gilg | South Africa | 100 | GLC_FCS30D; MODIS fire, Hansen | GBIF.org (19 December 2026) https://doi.org/10.15468/dl.235jqu |

  To use it: choose *Example* in section 1, pick the species and press **Assess** (or *Try the example* on the welcome
  screen, which runs *P. montana*). The records keep their GBIF problems on purpose, to show the record checks:
  19 *P. montana* records at (0, 0) are dropped as invalid, and the 10 records whose coordinates fall outside the
  declared country (GBIF flag *COUNTRY_COORDINATE_MISMATCH*; e.g. swapped or truncated coordinates) are put in
  *Exclude records* when the example is loaded (ids 11, 15, 16, 18, 20, 184, 231, 240, 246, 279; clear the box to
  see their effect). Check the rest in the Red List tab, section 9 (centroids, precision, sea, urban, dates).
  Species names are the accepted names (GBIF *species*); the name on each specimen is in *verbatimScientificName*.
  The downloads hold only records with the GBIF issue *GEODETIC_DATUM_ASSUMED_WGS84*, so they are a subset of
  each species' GBIF records: an example, not an assessment.

Points can also be added by clicking on the map or typing longitude/latitude or UTM coordinates (*Add points* tab).

---

## 3. Workflow and tabs

The tabs follow the order of an assessment: data and range → habitat evidence → threats and climate →
protection → decision → summary.

| Tab | Content |
|---|---|
| **Map** | Records, EOO, AOO cells, locations, subpopulations, land cover, protected areas; layers can be switched on and off. |
| **Add points** | Records added by clicking on the map or typing coordinates. |
| **Time series** | Annual land-cover composition in the EOO and AOO, by country and inside/outside protected areas; trend of natural habitat. |
| **Conversion** | Transitions between land-cover classes (what replaced natural habitat). |
| **Habitat** | Area of habitat (AOH), fragmentation at 30 m (edge distance, patch size, isolation), pixel history (stable habitat, regrowth, accumulated loss, age of vegetation). |
| **Threats** | Burned area and fire frequency (MapBiomas Fire; MODIS/VIIRS elsewhere); deforestation and secondary vegetation (MapBiomas; JRC TMF and Hansen GFC elsewhere). |
| **Climate** | TerraClimate series since 1958, climatic niche exposure, signal-to-noise, ENSO phases, climograph, last 24 months (ERA5-Land), CMIP6 projections. |
| **Bioclimate model** | Species distribution model following Guidelines 12.1.12: variable screening, two techniques, evaluation, projections for Criterion A3. |
| **Protected areas** | Records, EOO and AOO cells in protected areas (WDPA), by IUCN management category; list of protected areas. |
| **PA context** | One or more protected areas and a ring of 5–100 km around each: land cover and conversion, fire, deforestation, fragmentation and climate inside vs around (section 4.6). Not a species assessment. |
| **Red List** | Assessment settings, generation length, criteria A–E with plausible ranges, NT and DD rules, record checks, coded fields, narratives, checklist, documents. |
| **Summary** | Overview of the assessment, HTML report and CSV. |
| **Batch** | Many species in sequence (Quick, Full or Complete), with tables, charts and rasters for all species. |

---

## 4. Methods

### 4.1 Range parameters (Criterion B)

* **AOO**: 2 × 2 km grid (the IUCN reference scale) in a Lambert azimuthal equal-area projection centred on the
  data; the minimum number of occupied cells over 100 shifted grids. AOO is also reported at other cell sizes
  (area–area relationship, Guidelines 4.10). **Upper bound**: AOH within the EOO on the 2 × 2 km grid
  (Guidelines 4.10.8).
* **EOO**: minimum convex polygon with great-circle edges (densified every 20 km). The polygon is used for the
  EOO value only and is not a range map. An alpha hull (α = 2; Burgman & Fox 2003) is given for trends only.
* **Locations**: 10 km grid (minimum over 100 grids). With protected areas, each protected area holding records
  can count as one location, or records inside and outside are gridded separately.
* **Subpopulations**: circular-buffer method, radius = 1/10 of the maximum distance between records (Rivers et al. 2010).
* **Criterion B**: B1/B2 thresholds and sub-criteria (a) number of locations or severe fragmentation,
  (b) continuing decline, inferred only from a significant recent decline of natural habitat (AOH), and
  (c) extreme fluctuations.
* **Current and historical records**: records before a chosen year can be treated as historical; EOO and AOO are
  reported for all, current and historical records.

### 4.2 Area of habitat and Criterion A

* **AOH** (Brooks et al. 2019): land-cover classes suitable for the species within its elevation limits
  (Copernicus GLO-30 DEM); the classes and limits are set by the assessor.
* **Habitat decline** over max(10 years, 3 generations) fitted with observed, exponential and linear models;
  extrapolation is flagged. Population reduction is derived from habitat loss with an assessor-defined response
  (z exponent). Sub-criteria A1–A4 are available.
* **Generation length** calculator following Guidelines 4.4 (direct value, age at first reproduction and
  reproductive lifespan, or seed-bank methods for plants).
* **A3 from the bioclimate model**: relative change in summed suitability (section 4.5), combined with the
  projected habitat trend as successive proportional losses, 1 − (1 − a)(1 − b).

### 4.3 Threats and habitat quality

* **Fire**: annual burned area and frequency in the EOO and AOO (MapBiomas Fire, where available).
* **Deforestation and secondary vegetation**: annual loss and regrowth (MapBiomas, where available).
* **Landslides** (module `landslide.js`, IUCN threat 10.3): share of the AOO and EOO in each susceptibility or hazard
  class, records in the upper classes, expected significant landslides per year (Arup frequency layer) and events of
  the NASA Global Landslide Catalog. The rasters are not in the Earth Engine catalog: download the GeoTIFF, upload it
  as an asset (Assets > NEW > GeoTIFF), share it as "Anyone can read" and set its id in `MAS.LANDSLIDE` (`config.js`;
  defaults in `projects/mappingas/assets/`: `global-landslide-susceptibility-map-2-27-23`, `LS_TH_COG`,
  `LS_RF_Mean_1980-2018_COG`, `LS_RF_Median_1980-2018_COG`, `ls_eq_tiled`). Frequency layers are binned at the ThinkHazard! levels (< 0.0001, 0.0001–0.001, 0.001–0.01,
  > 0.01 per km² per year; Arup 2020).
  Layers without an asset are skipped. Threat 10.3 is proposed when ≥ 10% of the AOO or any record lies in the upper
  classes; susceptibility is not occurrence, so keep it only where the species has lost resilience.
* **Fragmentation** of natural habitat in the AOO at 30 m: distance to edge, patch sizes, isolation of small
  patches, as evidence for *severely fragmented*.
* Threats are coded with the IUCN-CMP Threats Classification 3.3 (with the v4.0 names where they changed),
  including timing, scope, severity and stresses.

### 4.4 Climate

* **Regional climate change (context)**: TerraClimate annual series since 1958 (Tmax, Tmin, precipitation,
  climatic water deficit, PDSI, VPD, AET, hot and dry months), anomalies coloured by ENSO phase (NOAA ONI),
  climograph, last 24 months from ERA5-Land, CMIP6 projections (SSP2-4.5 and SSP5-8.5).
* **Signal-to-noise**: change divided by the standard deviation of detrended annual values (Hawkins & Sutton
  2012); climate flags require |S/N| ≥ 1. Drought uses PDSI ≤ −2 (Palmer 1965).
* **Climatic niche exposure** (Trisos, Merow & Pigot 2020): the realised niche limits are the most extreme annual
  values across the occupied cells in 1958–1990 (maximum Tmax and water deficit, minimum precipitation); a cell
  is exposed when it goes beyond the limit for at least 5 consecutive years. A warning is shown when the niche
  is truncated (fewer than 5 cells or a Tmax span below 1 °C). Exposure is coded as threat 11.3 (thermal) or
  11.2 (drought), with timing and scope.

### 4.5 Bioclimate model (Guidelines 12.1.12)

| Step | Method | Basis |
|---|---|---|
| Records | Duplicates removed; spatial thinning (default: AOO cell size, ≥ 1 km predictor resolution) | Aiello-Lammens et al. 2015 |
| Background | 10,000 random points in the ecoregions of the records within a 200 km buffer | Barbet-Massin et al. 2012; Phillips & Dudík 2008; VanDerWal et al. 2009; Barve et al. 2011 |
| Predictors | 19 WorldClim-type variables computed from monthly climatologies; no elevation or coordinates | Guidelines 12.1.12.2; Hijmans et al. 2005 |
| Variable screening | Univariate AUC, pairwise correlation at the background (\|r\| < 0.7, as *select07*), VIF; ≤ 1 variable per 5 records | Dormann et al. 2013; Guidelines 12.1.12.2 |
| Techniques | Maxent (cloglog, automatic features, regularization 1, clamping) and Random Forest down-sampled to balance presences and background (10 forests × 100 trees, averaged) | Phillips et al. 2006; Phillips & Dudík 2008; Breiman 2001; Valavi et al. 2021, 2022 |
| Evaluation | Spatial block k-fold cross-validation (5 folds, blocks balanced by presences; block size from the autocorrelation range of the predictors), or n−1 jackknife with < 25 presences | Roberts et al. 2017; Valavi et al. 2019; Pearson et al. 2007; Guidelines 12.1.12.3 |
| Metrics | AUC, TSS at the training threshold, maximum TSS, continuous Boyce index; for the jackknife, omission rate and p-value | Allouche et al. 2006; Hirzel et al. 2006; Leroy et al. 2018; Pearson et al. 2007 |
| Thresholds | Lowest presence threshold with < 25 records, otherwise maximum sensitivity + specificity | Pearson et al. 2007; Liu et al. 2013; Guidelines 12.1.12.4 |
| Climate projections | ≥ 2 GCMs × 2 SSPs from NASA NEX-GDDP-CMIP6, each projected separately (no ensemble-mean climate). Delta method: monthly GCM means from every day of every year of each period, computed on the 0.25° GCM grid, change relative to the 1961–1990 run of the same GCM (temperature additive, precipitation ratio bounded 0.1–10), interpolated once (bilinear) to 1 km and added to WorldClim 1.4 | Guidelines 12.1.12.2; Thrasher et al. 2022 |
| Time points | **Present**: 20-year window centred on the assessment year (e.g. 2016–2035); **future**: 20-year window centred on now + max(10 years, 3 generations), both from the same GCM and SSP. WorldClim 1.4 (1960–1990) is the training climate | Guidelines 12.1.12.2 ("a year as close to the assessment year as possible") |
| Exclusions | Current land use (AOH classes); dispersal limited to dispersal distance × (years / age at first reproduction); no and full dispersal reported as sensitivity | Guidelines 12.1.12.4 |
| Red List parameter | Relative change in summed suitability between present and future, **summing only cells at or above the threshold** and weighting by the suitable land-cover fraction; median across technique × GCM × SSP as the best estimate, range as plausible values | Guidelines 12.1.9, 4.5.2 and 12.1.12.4 |

The Word *Supplementary Information for Bioclimate Models* follows the IUCN template and lists all settings,
results and references.

### 4.6 Protected areas

As `summarise_protected()` in mappingAS: records in protected areas, percentage of the EOO protected, AOO cells
touching protected areas, natural and anthropic cover inside them, and the list of protected areas, grouped by
IUCN management category (Ia–III strict, IV–VI sustainable use, not reported). Sources: WDPA polygons, with the
mappingAS, Protected Planet or terrestrial-only filters.

**PA context tab** (module `pa_context.js`): context of one or more protected areas, not a species assessment -
useful when a species is known from one or a few protected areas (number of locations and continuing decline,
Guidelines 4.6 and 4.11).

1. *Choose the areas*: search the WDPA by name (any part, any case) or WDPA id; tick the areas found; or tick
   *Select by clicking on the map*; or press *Areas with records of the current species* after assessing a species
   with protected areas on.
2. *Ring and analyses*: ring width 5–100 km (default 5 km); land cover is always computed; fire and deforestation,
   fragmentation and climate can be switched off (fragmentation is the slowest part on large rings).
3. Press *Analyse the selected areas*. Each area is analysed separately, with three zones: the area, the ring
   outside protected areas and the ring inside other protected areas.

Results per area: natural vegetation (% of natural + converted land) every year, change since the first year and
the trend of the last 10 years; natural vegetation burned in the last 10 years (%/yr); primary vegetation cleared
and secondary regrowth in the last 10 years; share of habitat within 90 m of converted land and of small patches
(first and last year, at 30 m); TerraClimate maximum temperature, precipitation and water deficit since 1958
(trend per decade and last 5 years vs 1991–2020); a yearly CSV. A comparison table lists all areas. Land cover
follows the rule of a species run: MapBiomas wherever it maps the country, GLC_FCS30D beneath it elsewhere; fire
and deforestation use MapBiomas, else the global products. Statistics are computed at a scale that keeps each
area + ring under 4 million pixels (fragmentation at 30 m).

### 4.7 IUCN Red List tab

* Criteria A–E with best estimates and plausible ranges; attitude to uncertainty (Guidelines 3.2); NT and DD
  rules (Guidelines 10.1); the category is the highest met by any criterion.
* **Order of the IUCN summary sheet**: A (A1–A4, then the basis (a)–(e)), B (B1, B2, then (a) severely fragmented
  or locations, (b) continuing decline (i)–(v), (c) extreme fluctuations (i)–(iv)), C (C1, C2 (a)(i), (a)(ii), (b)),
  D (D, D1, D2) and E. Each criterion opens with its definition and thresholds and ends with a table of the
  thresholds against the values of the taxon.
* **Boxes ticked from the evidence**, shown under each box: A2 and basis (c) from the habitat series, A3 when the
  bioclimate model has run, (a) severely fragmented when > 50% of the AOO habitat is in small isolated patches,
  (b)(ii) when occupied cells lost all habitat, (b)(iii) when the decline is observed or inferred (Guidelines 4.6),
  (b)(v) when C2 is ticked. A box changed by the assessor keeps that choice; "Reset the boxes to the evidence"
  undoes it. D2 and the extreme fluctuations are never ticked by the app. Several A sub-criteria can be ticked
  together (e.g. A2c+3c).
* **Record checks**: country centroids, coordinate precision, records at sea or in urban areas, duplicates,
  historical records.
* **Coded fields**: countries and sub-country units (FAO GAUL) with presence, origin and seasonality;
  biogeographic realms, biomes and ecoregions (RESOLVE 2017); elevation limits; habitats (Habitats
  Classification Scheme 3.1); threats and stresses; conservation actions and research needed; use and trade.
* **Narratives**: SIS drafts for range, population, habitat, threats, conservation, use and trade, and the
  rationale.
* **Checklist**: Documentation Standards, section 5.

---

## 5. Outputs

| Output | Where |
|---|---|
| **Word document of a tab** (.docx): texts, tables and charts (SVG images, Word 2016/365 or later) and the settings of the run | "Export this tab" card at the end of each tab |
| **Word document of all tabs** | Summary tab, "Export all tabs" |
| **All spatial layers**: vectors (EOO, AOO cells, location cells, records, subpopulations, protected areas, IUCN map) in GeoJSON/KML/KMZ/SHP/CSV, and every raster as GeoTIFF links or Drive export tasks | Summary tab, "Spatial data (all layers)" |
| HTML report (all tabs, criteria and figures in one file) | Summary tab |
| CSV tables of every tab (series, transitions, habitat, threats, climate, protected areas, records) | Each tab |
| Word supplementary information (IUCN format) | Red List tab |
| SIS coded tables (CSV) | Red List tab |
| Records with the IUCN point attributes (CSV) and EOO, AOO cells and records (GeoJSON) | Red List tab |
| Word Supplementary Information for Bioclimate Models | Bioclimate model tab |
| GeoTIFF rasters (land cover, AOH, habitat and threat layers) | Each tab (download links) |
| Shapefiles and GeoTIFFs as Drive export tasks | Code Editor only |
| Batch tables, charts, reports and rasters for all species | Batch tab |

---

## 6. Datasets

| Data | Earth Engine id / source | Reference |
|---|---|---|
| Land cover (South America) | MapBiomas national collections (Brazil, Bolivia, Colombia, Ecuador, Peru, Venezuela, Paraguay, Argentina, Chile, Uruguay) and MapBiomas Amazonia (RAISG), `projects/mapbiomas-public/...`, `projects/mapbiomas-raisg/...` | Souza et al. 2020; MapBiomas Project |
| Land cover (outside MapBiomas) | GLC_FCS30D 30 m, 1985–2022 (five-year maps before 2000), `projects/sat-io/open-datasets/GLC-FCS30D/annual` and `/five-years-map` | Zhang et al. 2024, ESSD 16: 1353 |
| Land cover (option) | Esri / Impact Observatory 10 m LULC, 2017–, `projects/sat-io/open-datasets/landcover/ESRI_Global-LULC_10m_TS` | Karra et al. 2021 (CC BY 4.0) |
| Fire | MapBiomas Fire collections; elsewhere `MODIS/061/MCD64A1` (500 m, 2001–) and `NASA/VIIRS/002/VNP64A1` for full years MODIS lacks | MapBiomas Project; Giglio et al. 2021 |
| Deforestation and secondary vegetation | MapBiomas collections; elsewhere `projects/JRC/TMF/v1_2025/AnnualChanges` (humid tropics) and `UMD/hansen/global_forest_change_2025_v1_13` (tree cover ≥ 30% in 2000) | MapBiomas Project; Vancutsem et al. 2021; Hansen et al. 2013 |
| Landslide susceptibility (user asset) | NASA Global Landslide Susceptibility, ~1 km, 5 classes (gpm.nasa.gov/landslides) | Stanley & Kirschbaum 2017 |
| Landslide hazard (user asset) | Arup/World Bank Global Landslide Hazard Map, 1 km: ThinkHazard! levels (`L_QUAL`, 1–4), rainfall-triggered (mean and median 1980–2018) and earthquake-triggered annual frequency of significant landslides per km² (datacatalog.worldbank.org, dataset 0037584) | Arup 2020 |
| Landslide events | `projects/sat-io/open-datasets/events/global_landslide_1970-2019` (NASA Global Landslide Catalog) | Kirschbaum et al. 2015 |
| Protected areas | `WCMC/WDPA/current/polygons` | UNEP-WCMC & IUCN, Protected Planet |
| Country boundaries | `USDOS/LSIB_SIMPLE/2017` | US Department of State |
| Sub-national units | `FAO/GAUL/2015/level1`, `level2` | FAO GAUL 2015 |
| Elevation | `COPERNICUS/DEM/GLO30` | Copernicus GLO-30 DEM |
| Ecoregions, biomes, realms | `RESOLVE/ECOREGIONS/2017` | Dinerstein et al. 2017 |
| Climate (monthly, 1958–) | `IDAHO_EPSCOR/TERRACLIMATE` | Abatzoglou et al. 2018 |
| Climate (recent months) | `ECMWF/ERA5_LAND/MONTHLY_AGGR` | Muñoz-Sabater et al. 2021 |
| Climate projections | `NASA/GDDP-CMIP6` (ACCESS-CM2, MPI-ESM1-2-HR, MRI-ESM2-0, IPSL-CM6A-LR, EC-Earth3) | Thrasher et al. 2022 |
| Baseline climatology | `WORLDCLIM/V1/MONTHLY` | Hijmans et al. 2005 |
| ENSO | NOAA CPC Oceanic Niño Index v5 (table in the code) | NOAA Climate Prediction Center |

Each dataset keeps its own license and citation; cite the datasets used in your assessment (they are listed in
the Word documents and the report).

---

## 7. Repository structure and architecture

```
app.js                 main script: loads the modules and starts the app (run this one)
modules/config.js      defaults, legends, land-cover products, IUCN reference tables
modules/examples.js    built-in example (GBIF records of three species)
modules/landslide.js   landslide susceptibility and hazard in the Threats tab (IUCN 10.3)
modules/pa_context.js  PA context tab: protected areas and a 5-100 km ring around them
modules/rangecalc.js   AOO, EOO, locations, subpopulations, Criterion B, trends
modules/utils.js       formatting, palettes, tables, cards, small helpers
modules/layout.js      left panel and tabbed results panel
modules/records.js     reading the occurrence table; points added on the map
modules/run.js         statistics helpers and the step-by-step run of one species
modules/charts.js      charts, tables and MapBiomas-style cards
modules/tabs.js        Map, Time series, Conversion, Protected areas and Summary tabs
modules/downloads.js   CSV/GeoJSON links, map layers, export tasks
modules/batch.js       start-up state and the Batch tab
modules/habitat.js     habitat decline (Criterion A), fragmentation, pixel history, fire, deforestation
modules/climate.js     TerraClimate, ENSO, ERA5-Land, CMIP6 and climatic niche exposure
modules/rasters.js     GeoTIFF and extra vector downloads
modules/report.js      single-file HTML report and batch spatial layers
modules/iucn_calc.js   assessment settings, generation length, criteria A–E, plausible ranges
modules/iucn_coding.js IUCN data from Earth Engine and coded fields, narratives, checklist
modules/redlist.js     Red List tab
modules/sdm.js         bioclimate model (screening, Maxent, Random Forest, evaluation, projections)
modules/documents.js   Word supplementary information, SIS tables, IUCN attributes
modules/exporter.js    Word export of each tab and of all tabs, spatial data panel
modules/welcome.js     welcome screen
```

**How the modules talk to each other.** Every module exports two functions:

* `define(ns)` registers its functions in the shared namespace `MAS`;
* `run()` builds its part of the interface and its state.

`app.js` first calls `define` on every module and then `run`, in the order listed, so any module can call any
function of another one as `MAS.name(...)`, and shared state (for example `MAS.APP.current`, the species being
assessed) is read and written the same way. Functions used only inside a module are called directly. Each
module starts with a header listing its content, the modules it uses and the shared state it creates.

**Tab exports.** While `MAS.CAPTURE` is on, the helpers that draw tab content (`tabHead`, `tabNote`, `card`,
`cardLabel`, `mkChart`, `tableChart`, `dlLink`) also record what they draw. `exporter.js` draws a tab again with
the capture on, turns the records into Word blocks (charts redrawn as SVG), reads the tables that live on the
servers, and zips the document in the browser (deflate, in small steps). The file is offered as a data link (up to
about 1.4 MB); every table also keeps its own CSV link in the tab. A new tab gets its export card with
`MAS.tabExport(R, 'Tab name')` at the end of its drawing function and an entry in `MAS.EXPORT_TABS`.

---

## 8. Development and contributing

**Adding a feature**

1. Create `modules/<name>.js`:

```js
var MAS = null;
exports.define = function (ns) { MAS = ns; MAS.myAnalysis = myAnalysis; };
exports.run = function () { /* widgets or tables created once, if any */ };

function myAnalysis(R) {
  // R = MAS.APP.current: records (R.recs), EOO (R.eooKm2), AOO (R.aoo), settings (R.cfg)...
  return MAS.fmt(R.eooKm2, 0);
}
```

2. Add `require('users/paleomapas/mappingAS-dev:modules/<name>.js')` to the list in `app.js` (before `welcome.js`).

**Code conventions**: ES5 JavaScript (the Code Editor does not accept newer syntax); server-side work with `ee`
objects and asynchronous `evaluate`, never `getInfo`; interface changes deferred with `ui.util.setTimeout`;
each file under the 512 KB limit of the Code Editor.

**Development and publication**

* `users/paleomapas/mappingAS-dev` (private): changes are made and tested here.
* `users/paleomapas/mappingAS` (*Anyone can read*): the public copy used by the App.
* This GitHub repository: version history, issues and releases.

To publish a tested version, copy the files to the public Earth Engine repository and replace `mappingAS-dev`
by `mappingAS` in the `require` lines of `app.js` (the modules contain no paths). The public repository must stay
readable by everyone, otherwise other users and the App cannot load the modules.

**Reporting problems**: open an [issue](https://github.com/lucasbarreirageo/mappingAS-GEE/issues) with the
species (or a sample of the table), the settings, the tab and the message shown.

---

## 9. Limitations

* **Preliminary assessments**: inputs that satellite data cannot give (population size, generation length,
  dispersal, fluctuations, threats not visible from space) must come from the assessor.
* **Records**: results depend on the quality and coverage of the occurrence data; check the records before
  deciding (Red List tab, section 9).
* **Land cover**: MapBiomas is always used where it exists; records outside its countries are covered by GLC_FCS30D
  (beneath MapBiomas, and the period becomes the years both map, ending in 2022). GLC_FCS30D and Esri have no pasture
  class (pasture is grassland, natural) and count plantations as forest or trees, so conversion to them is not seen.
  The global fire product is 500 m (burns smaller than ~21 ha are missed; the fire evidence floor is one pixel), and
  Hansen tree cover loss includes plantation harvest and has no regrowth after 2012. Habitat loss is a proxy for population reduction only under the response chosen by the assessor.
* **Landslides**: the layers are ~1 km and global; susceptibility marks terrain where landslides can happen, not
  where they happened, and steep rock-outcrop habitats score high by nature. The catalog of events is biased towards
  reported, populated places. The class codes in `MAS.LANDSLIDE` must match the uploaded file.
* **Climate**: TerraClimate (~4 km) and GDDP (0.25°) may miss microclimates; niche limits from few cells are
  truncated and flagged.
* **Bioclimate model**: AUC and TSS computed with background points rank models but are not absolute accuracies;
  projections assume niche conservatism and equilibrium with climate; check response curves and maps against
  the biology of the species (Guidelines 12.1.12.3).
* **Computation**: very large ranges or many years can hit Earth Engine time or memory limits; the app retries
  and reports the steps that failed. Apps cannot create export tasks.

---

## 10. Versions

| Version | Changes |
|---|---|
| **2.5.0** | Red List tab in the order of the IUCN summary sheet of the five criteria, each with its definition, thresholds and a table of thresholds against the values of the taxon; every sub-criterion shows the evidence linked to it. Boxes are ticked from the evidence (A2, A3 with the bioclimate model, basis (c), severe fragmentation, (b)(ii), (b)(iii), (b)(v)) and keep any change made by the assessor (button to reset). A1-A4 can be ticked together and the one reaching the highest category leads (e.g. EN A2c+3c); basis (a) is dropped for A3. Since (b)(iii) is now ticked when the decline is inferred, the inferred decline enters the best estimate (in 2.3.0 it only set the highest plausible category); untick it to return to that behaviour. Taxon, system and use moved next to the coded fields. |
| **2.4.0** | Global data outside MapBiomas, which stays the product wherever it exists. Land cover: records in countries without MapBiomas are covered by GLC_FCS30D (30 m, 1985–2022, 35 classes, Zhang et al. 2024) beneath MapBiomas, and the period becomes the years both map; Auto uses MapBiomas whenever a record falls in its countries and GLC_FCS30D alone otherwise (Esri 10 m stays as an option, now to 2025). Fire: MODIS MCD64A1 (VIIRS VNP64A1 for full years MODIS lacks) in countries without MapBiomas Fire; the fire evidence floor becomes one 500 m pixel there. Deforestation and secondary vegetation: JRC Tropical Moist Forests (undisturbed or degraded = primary, regrowth = secondary) and Hansen GFC tree cover loss outside the TMF footprint, recoded to the MapBiomas classes. New habitat, threat and AOH-preset mappings for the GLC_FCS30D classes; references added to the data sources. New built-in example (module `examples.js`): GBIF specimens of *Prepusa montana* (Brazil, MapBiomas), *Centaurium erythraea* (Germany) and *Sebaea macrophylla* (South Africa), with the records flagged by GBIF as outside the declared country proposed for exclusion. New *PA context* tab (module `pa_context.js`): one or more protected areas (WDPA search by name or id, map click, or the areas with records of the current species) and a 5–100 km ring around each, with land cover and conversion, fire, deforestation, fragmentation and climate inside vs around. Landslides in the Threats tab (module `landslide.js`): susceptibility (NASA) and hazard (Arup/World Bank) uploaded as assets, events of the NASA Global Landslide Catalog, and threat 10.3 in the IUCN coding. |
| **2.3.0** | Criterion B under uncertainty (Guidelines 3.2.4). Continuing decline (b) is now also *inferred* from the evidence: primary vegetation cleared (MapBiomas Deforestation and Secondary Vegetation) or converted land grown inside the occupied cells by ≥ 1 ha in the last 10 years (Guidelines 4.6); AOH change, edge increase and fire are shown as supporting evidence. An inferred decline is never ticked by itself: it sets the highest plausible category, which the precautionary attitude adopts (option in the Red List tab, section 6). Locations are also counted from the dominant threat in each occupied cell (converted class ≥ 5%, strict PAs apart, cells closer than the location grid joined; Guidelines 4.11); with the run's count they give a plausible range, unbounded when more than half of the cells have no threat (option a). D2 is flagged as plausible but never ticked (Guidelines 8). Fixes: WDPA ids read from WDPAID, SITE_ID or the name (the one-location-per-PA method counted every record as outside PAs); threats without any occupied cell ≥ 5% and fire below 1 ha are no longer suggested; no "NA%" severity; warnings for undated records and for records in land already converted in the first year; EOO below 100 km² shown with one decimal. |
| **2.2.1** | Word export fixed for the Time series and Summary tabs (error "Widgets can only be added to one panel at a time" when the tab was drawn again during the export). The tables of annual land cover and of transitions by country and protection are built in the browser from the results already loaded, so their CSV links and the Word export no longer wait for a new server computation; a server table that does not answer in 90 s is left out of the Word file and keeps its CSV link in the tab. |
| **2.2.0** | Bioclimate model (Criterion A3): the reduction is measured from the present (window centred on the assessment year) to the future, as the Guidelines require (before: from 1995–2014); only suitability at or above the threshold is summed (Guidelines 12.1.9); GCM changes use every day of every year, computed on the GCM grid and interpolated once (before: two days per month in alternate years); the no-dispersal and limited-dispersal masks start from the cells suitable at present. |
| **2.1.0** | Export card at the end of each tab (Word with texts, tables, charts and settings), Word of all tabs and a spatial data panel with every vector and raster layer (Summary tab). Files built in the browser (Word, HTML report, SIS tables, GeoJSON) now download in the Code Editor (own base64 encoder). Variable screening in steps (no browser freeze). |
| **2.0.0** | Split into modules (`app.js` + `modules/`), same results as the single-file version. Bioclimate model: TSS, continuous Boyce index, jackknife for < 25 records, down-sampled Random Forest, 10,000 background points, maximum sensitivity + specificity threshold, block size from spatial autocorrelation, limited dispersal with no/full dispersal as sensitivity, variable screening (univariate AUC, correlation, VIF). |
| 1.x | Single-file app: range parameters, land cover, habitat, threats, climate and climatic niche exposure, protected areas, Red List tab, IUCN documents, welcome screen, batch mode with tables, charts and rasters for all species. |

---

## 11. How to cite

Barreira, L. (2026). *mappingAS: preliminary IUCN Red List assessments in Google Earth Engine*. Version 2.4.0.
https://github.com/lucasbarreirageo/mappingAS-GEE

Please also cite the R package mappingAS (https://github.com/lucasbarreirageo/mappingAS), the IUCN documents
and the datasets used.

---

## 12. References

**IUCN**

* IUCN (2012). *IUCN Red List Categories and Criteria: Version 3.1*. Second edition. Gland and Cambridge: IUCN.
* IUCN Standards and Petitions Committee (2024). *Guidelines for Using the IUCN Red List Categories and Criteria*. Version 16.
* IUCN (2013). *Documentation standards and consistency checks for IUCN Red List assessments and species accounts*. Version 2.

**Range, habitat and assessments**

* Brooks, T.M. et al. (2019). Measuring terrestrial Area of Habitat (AOH) and its utility for the IUCN Red List. *Trends in Ecology & Evolution* 34: 977–986.
* Burgman, M.A. & Fox, J.C. (2003). Bias in species range estimates from minimum convex polygons: implications for conservation and options for improved planning. *Animal Conservation* 6: 19–28.
* Dauby, G. et al. (2017). ConR: An R package to assist large-scale multispecies preliminary conservation assessments using distribution data. *Ecology and Evolution* 7: 11292–11303.
* Rivers, M.C., Bachman, S.P., Meagher, T.R., Nic Lughadha, E. & Brummitt, N.A. (2010). Subpopulations, locations and fragmentation: applying IUCN red list criteria to herbarium specimen data. *Biodiversity and Conservation* 19: 2071–2085.

**Climate**

* Hawkins, E. & Sutton, R. (2012). Time of emergence of climate signals. *Geophysical Research Letters* 39: L01702.
* Arup (2020). *The Global Landslide Hazard Map: final project report*. The World Bank and GFDRR, Washington, DC.
* Kirschbaum, D., Stanley, T. & Zhou, Y. (2015). Spatial and temporal analysis of a global landslide catalog. *Geomorphology* 249: 4–15.
* Palmer, W.C. (1965). *Meteorological drought*. Research Paper 45. US Weather Bureau, Washington, DC.
* Stanley, T. & Kirschbaum, D.B. (2017). A heuristic approach to global landslide susceptibility mapping. *Natural Hazards* 87: 145–164.
* Trisos, C.H., Merow, C. & Pigot, A.L. (2020). The projected timing of abrupt ecological disruption from climate change. *Nature* 580: 496–501.

**Bioclimate model**

* Aiello-Lammens, M.E. et al. (2015). spThin: an R package for spatial thinning of species occurrence records for use in ecological niche models. *Ecography* 38: 541–545.
* Allouche, O., Tsoar, A. & Kadmon, R. (2006). Assessing the accuracy of species distribution models: prevalence, kappa and the true skill statistic (TSS). *Journal of Applied Ecology* 43: 1223–1232.
* Barbet-Massin, M., Jiguet, F., Albert, C.H. & Thuiller, W. (2012). Selecting pseudo-absences for species distribution models: how, where and how many? *Methods in Ecology and Evolution* 3: 327–338.
* Barve, N. et al. (2011). The crucial role of the accessible area in ecological niche modeling and species distribution modeling. *Ecological Modelling* 222: 1810–1819.
* Breiman, L. (2001). Random forests. *Machine Learning* 45: 5–32.
* Dormann, C.F. et al. (2013). Collinearity: a review of methods to deal with it and a simulation study evaluating their performance. *Ecography* 36: 27–46.
* Hirzel, A.H., Le Lay, G., Helfer, V., Randin, C. & Guisan, A. (2006). Evaluating the ability of habitat suitability models to predict species presences. *Ecological Modelling* 199: 142–152.
* Leroy, B. et al. (2018). Without quality presence–absence data, discrimination metrics such as TSS can be misleading measures of model performance. *Journal of Biogeography* 45: 1994–2002.
* Liu, C., White, M. & Newell, G. (2013). Selecting thresholds for the prediction of species occurrence with presence-only data. *Journal of Biogeography* 40: 778–789.
* Pearson, R.G., Raxworthy, C.J., Nakamura, M. & Peterson, A.T. (2007). Predicting species distributions from small numbers of occurrence records: a test case using cryptic geckos in Madagascar. *Journal of Biogeography* 34: 102–117.
* Phillips, S.J., Anderson, R.P. & Schapire, R.E. (2006). Maximum entropy modeling of species geographic distributions. *Ecological Modelling* 190: 231–259.
* Phillips, S.J. & Dudík, M. (2008). Modeling of species distributions with Maxent: new extensions and a comprehensive evaluation. *Ecography* 31: 161–175.
* Roberts, D.R. et al. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. *Ecography* 40: 913–929.
* Valavi, R., Elith, J., Lahoz-Monfort, J.J. & Guillera-Arroita, G. (2019). blockCV: an R package for generating spatially or environmentally separated folds for k-fold cross-validation of species distribution models. *Methods in Ecology and Evolution* 10: 225–232.
* Valavi, R., Elith, J., Lahoz-Monfort, J.J. & Guillera-Arroita, G. (2021). Modelling species presence-only data with random forests. *Ecography* 44: 1731–1742.
* Valavi, R., Guillera-Arroita, G., Lahoz-Monfort, J.J. & Elith, J. (2022). Predictive performance of presence-only species distribution models: a benchmark study with reproducible code. *Ecological Monographs* 92: e01486.
* VanDerWal, J., Shoo, L.P., Graham, C. & Williams, S.E. (2009). Selecting pseudo-absence data for presence-only distribution modeling: how far should you stray from what you know? *Ecological Modelling* 220: 589–594.

**Datasets**

* Abatzoglou, J.T., Dobrowski, S.Z., Parks, S.A. & Hegewisch, K.C. (2018). TerraClimate, a high-resolution global dataset of monthly climate and climatic water balance from 1958–2015. *Scientific Data* 5: 170191.
* Dinerstein, E. et al. (2017). An ecoregion-based approach to protecting half the terrestrial realm. *BioScience* 67: 534–545.
* Hijmans, R.J., Cameron, S.E., Parra, J.L., Jones, P.G. & Jarvis, A. (2005). Very high resolution interpolated climate surfaces for global land areas. *International Journal of Climatology* 25: 1965–1978.
* Karra, K. et al. (2021). Global land use/land cover with Sentinel 2 and deep learning. *IGARSS 2021*: 4704–4707.
* Muñoz-Sabater, J. et al. (2021). ERA5-Land: a state-of-the-art global reanalysis dataset for land applications. *Earth System Science Data* 13: 4349–4383.
* Souza, C.M. Jr. et al. (2020). Reconstructing three decades of land use and land cover changes in Brazilian biomes with Landsat archive and Earth Engine. *Remote Sensing* 12: 2735.
* Thrasher, B. et al. (2022). NASA Global Daily Downscaled Projections, CMIP6. *Scientific Data* 9: 262.
* UNEP-WCMC & IUCN. *Protected Planet: The World Database on Protected Areas (WDPA)*. Cambridge, UK. www.protectedplanet.net

---

## 13. License and contact

See the [LICENSE](LICENSE) file. The datasets keep their own licenses.

Questions, problems and suggestions: [issues](https://github.com/lucasbarreirageo/mappingAS-GEE/issues).

---

### Resumo em português

O mappingAS GEE faz avaliações preliminares da Lista Vermelha da IUCN no Google Earth Engine a partir de uma
tabela de registros de ocorrência: EOO, AOO, localizações e subpopulações (Critério B), perda e fragmentação de
habitat com MapBiomas ou Esri (Critério A), fogo, desmatamento, clima e exposição do nicho climático, modelo
bioclimático para o Critério A3, áreas protegidas, critérios A–E com faixas plausíveis e os documentos de apoio da
IUCN (Word, tabelas do SIS, arquivos espaciais). Funciona no navegador, sem instalar nada, para espécies de um ou
vários países. Os resultados são preliminares e precisam ser revisados por especialistas na espécie.
