# U.S. District Court Database, 2013–2019 Extension

The Carp–Manning U.S. District Court Database records the issue area and ideological
direction of federal trial-court decisions published in the *Federal Supplement*, but its
hand coding stops in 2012. This repository extends it through 2019. It covers all 44,275
*Federal Supplement* opinions in CourtListener decided from 2013 through 2019, coded with the
Carp–Manning case types and liberal/conservative direction.

The codes were produced by a language model working from the Carp–Manning codebook, following
the approach of Sapiro-Gheiler and Kastellec (2026) for the Courts of Appeals. The model
extracts facts from each opinion: the parties, the outcome, which party prevailed, and the case
type. Direction is then computed from those facts with the codebook's own rules, not asked of
the model directly.

Current release: **0.3.2** (see [CHANGELOG.md](CHANGELOG.md)).

## Paper

Eric McKee, Anne Macy, and Wei Zhang. "Extending the U.S. District Court Database Past 2012
with a Validated Language-Model Coder." Working paper.

[SSRN link](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7682401): The paper describes how the data were built and validated. Please
cite it if you use the data; [CITATION.cff](CITATION.cff) has the details, and GitHub's
"Cite this repository" button reads from it.

## What's in the data

One row per CourtListener opinion cluster (`cluster_id`, unique), 66 variables.

| | records |
|---|---|
| All opinions in the file | 44,275 |
| District-court opinions (`in_district_analysis`) | 43,090 |
| District opinions the coder judged codable | 23,027 |
| District opinions with a direction (`libcon_mechanical`) | 18,691 |

The 1,185 non-district records are Court of International Trade, Judicial Panel on
Multidistrict Litigation, and a few other courts whose opinions appear in the *Federal
Supplement*. They are kept in the file and flagged, not dropped.

Variables fall into four groups:

- **Case identifiers**: CourtListener cluster and docket ids, case name, court, decision date,
  reporter volume and page, and CourtListener's nature-of-suit code.
- **Coding**: the codability judgment and its stated reason, case type (the 31 Carp–Manning
  types) and broad category, disposition, the parties, the focal party for the case type, who
  prevailed, and the model's short written reasoning.
- **Direction**: `libcon_mechanical` (1 liberal, 0 conservative) and the stricter
  `libcon_super_mechanical`, both computed from the coded facts.
- **Judges**: the authoring judge matched to CourtListener and Federal Judicial Center
  identifiers, appointing president and party, and judge attributes in Carp–Manning's own
  coding (`cm_*`), so the extension can be stacked with the original database.

The full opinion text is not included; every row links back to CourtListener by `cluster_id`.

The [codebook](docs/district_court_extension_codebook.pdf) defines every variable, value label,
and missing-value rule. Read it before analysis, especially the sections on codability and on
judge matching.

### District code 61

Group by numeric `cm_statdist`. For this extension, read 61 as **District of Colorado**.
The Stata file, dictionary and codebook (p. 31) retain the original Carp–Manning Stata
label "California Dist of CA" for both 55 and 61. All 600 rows with 61 have
`cm_state=6` (Colorado) and `cm_circuit=10`. The [court lookup](data/district_ai_codes_2013_2019_dictionary.json)
maps 61 to `cod` (District of Colorado, codebook p. 25). Of these rows, 599 have
`court_id=cod` and one has no docket court. The geography fields use the judge's
district first and the docket court as a fallback (p. 9). Keep those fields distinct.

### Why it ends in 2019

The last decision is dated 2019-09-09. That is a limit of the source, not of the coding:
CourtListener has not yet attached *F. Supp. 3d* citations to most opinions from late 2019
onward, so they cannot be identified as published *Federal Supplement* decisions.

## How accurate are the codes?

The coder was scored against 1,500 hand-coded Carp–Manning opinions, drawn as a stratified
random sample and weighted back to the database's composition. Agreement was:

| | agreement |
|---|---|
| Case type (31 categories) | 79.5% |
| Category (criminal, civil rights and liberties, economic) | 92.5% |
| Direction (liberal/conservative) | 93.2% |

As a check on substance, Democratic appointees in the extension decide liberally 7.5 points
more often than Republican appointees. In Carp–Manning's last eight years (2005–2012) the gap
is 8.5 points.

One caution:

1. **About 47% of opinions are coded uncodable**, compared with roughly 9% in the validation
   sample. That is expected: Carp–Manning itself never entered cases without a clear winner or
   a liberal–conservative dimension, so every validation case was codable by construction. The
   `codable_reason` field says why each case was set aside.

## Known issues in 0.3.2

These will be corrected in release 0.4.0. The 0.3.2 data files are unchanged.

- **Northern Illinois coded as Central Illinois** ([#8](https://github.com/financeprofessormckee/District-Court-Database/issues/8)). 163 of the 347 rows with
  `court_id=illinoised` have `cm_statdist` 133, more than half of the 304 rows with that code. These
  are the rows with no linked judge. The judge named in the opinion puts 125 of them in Northern
  Illinois (131). The other 38 are still being checked: 35 are by Magistrate Judge Jeffrey Cole, and
  three (8344020, 8344240, 8344329) name no judge at the start. Three rows with `court_id=californiad`
  (8726772, 8726773, 8726774) are coded to Washington, D.C. (88, 55 and 551), but their judges sat in
  Central California (`cm_circuit` 9, `cm_state` 5, `cm_statdist` 54).
- **22 opinions appear to be in the file twice** ([#9](https://github.com/financeprofessormckee/District-Court-Database/issues/9)). CourtListener holds them under two cluster ids.
  The texts of each pair overlap heavily but are rarely identical, and we have not yet compared every
  pair by hand. The example below drops the second copies. In the last five pairs the two copies carry
  different citations, so `volume`, `page` and `cm_casnum` look wrong on one of them.
- **`focal_party` and `focal_is_movant` disagree on 1,256 rows** ([#10](https://github.com/financeprofessormckee/District-Court-Database/issues/10)): 1,226 are
  `opposing` with `True` and 30 are `moving` with `False`. `libcon_super_mechanical` is computed
  from `focal_is_movant`, so leave these rows out when you use it. `libcon_mechanical` is not affected.
- **Smaller mismatches** ([#11](https://github.com/financeprofessormckee/District-Court-Database/issues/11)):
  - `text_chars_sent` is larger than `text_chars_original` on 44,176 rows, although the codebook
    says it excludes the prompt.
  - The 392 rows with `judge_match_status=review` still carry some judge attributes (`cm_appres` on
    111, `cm_apyear` on 375, `cm_gender` on 392, `cm_race` on 375). The match was not accepted, so
    ignore them.
  - Four opinions by magistrate judges (8722803, 8723244, 8725432, 8726449) have the `cm_appres` of the
    president who later made the author a district judge.
  - Twelve rows cited to *F. Supp. 2d* look like *F. Supp. 3d*: 2658346, 2659417, 2659796, 2659838,
    2670576, 2819190, 7304950, 7305003, 7305006, 7305007, 7305543 and 7314799.
  - The codebook's examples (p. 33) read from `data/final/`. The files are in `data/`.

This Python code applies the first three to the `x` loaded in the quick start. It treats all 163
Illinois rows as Northern Illinois:

```python
second_copies = """8660906 8660939 8660960 8660968 8660970 8660971 8660976 8660984 8660987 8660989
8660992 8661002 8661005 8661014 8661017 4244685 9367414 8660899 8660901 8660910 8661008
8661010""".split()
x = x[~x.cluster_id.isin(second_copies)].copy()

x.loc[(x.court_id == "illinoised") & (x.cm_statdist == "133"), "cm_statdist"] = "131"
x.loc[x.court_id == "californiad", ["cm_circuit", "cm_state", "cm_statdist"]] = ["9", "5", "54"]

conflict = (((x.focal_party == "opposing") & (x.focal_is_movant == "True"))
            | ((x.focal_party == "moving") & (x.focal_is_movant == "False")))
x.loc[conflict, "libcon_super_mechanical"] = ""
```

## Quick start

All three examples select district opinions that pass the codability gate and have a direction.
In the CSV, true/false flags are the strings `True` and `False`; in the Stata file they are
labeled 1/0.

**Python**

```python
import pandas as pd

x = pd.read_csv("data/district_ai_codes_2013_2019.csv", dtype=str, keep_default_na=False)
assert len(x) == 44275 and x.cluster_id.is_unique

d = x.loc[(x.in_district_analysis == "True")
          & (x.codable == "True")
          & (x.libcon_mechanical != "")].copy()
assert len(d) == 18691
d["direction"] = pd.to_numeric(d.libcon_mechanical)
print(d.direction.mean())
```

**R**

```r
x <- read.csv("data/district_ai_codes_2013_2019.csv",
              colClasses = "character", na.strings = NULL, check.names = FALSE)
stopifnot(nrow(x) == 44275L, !anyDuplicated(x$cluster_id))

d <- subset(x, in_district_analysis == "True" & codable == "True" & libcon_mechanical != "")
stopifnot(nrow(d) == 18691L)
mean(as.numeric(d$libcon_mechanical))
```

**Stata (14 or later)**

```stata
use "data/district_ai_codes_2013_2019.dta", clear
isid cluster_id
keep if in_district_analysis == 1 & codable == 1 & !missing(libcon_mechanical)
assert _N == 18691
summarize libcon_mechanical
```

## Files

| Path | Contents |
|---|---|
| `data/district_ai_codes_2013_2019.csv` | The database, CSV (UTF-8) |
| `data/district_ai_codes_2013_2019.dta` | The same data in Stata format, with value labels |
| `data/district_ai_codes_2013_2019_dictionary.json` | Machine-readable variable dictionary and code mappings |
| `data/district_ai_codes_2013_2019_manifest.json` | Release version, row counts, and checksums |
| `data/SHA256SUMS.txt` | SHA-256 checksums for the two data files |
| `docs/district_court_extension_codebook.pdf` | Codebook |
| `prompts/` | The exact model instructions used to code every opinion |
| `examples/` | Python scripts that load the data, stack it with Carp–Manning, and add FJC data on the judges ([how to run them](examples/README.md)) |

The CSV and Stata files hold the same values. The codebook documents the few places where their
representations differ, such as dates and labeled categories.

### Verify the data

From the repository root, run `(cd data && sha256sum -c SHA256SUMS.txt)` with GNU
Coreutils. Hash files as distributed. The CSV and dictionary use LF line endings.
Git attributes enforce LF on fresh checkouts. If an older checkout has CRLF files,
verify a fresh checkout before editing the data.

The manifest's `artifact_sha256` entries under `data/final/` refer to the files in
`data/`. The CSV hash in `source_csv_sha256` and `input_sha256` is for the
0.3.1 CSV that this release was built from, in the build folder's CRLF copy.

## How the coding was done

Each opinion went through two model calls, using OpenAI's GPT-5.6 Luna with prompt version v1.
The first call decides whether the case is codable and extracts the case type, parties,
posture, and outcome. The second call is given the case type and identifies the codebook's
focal party and whether that party prevailed. Direction then follows mechanically: a win for
the focal party is liberal, a loss is conservative. The prompts were frozen before production
and are published in [`prompts/`](prompts/) unchanged.

The model saw only the opinion and its caption metadata, nothing published after the decision.

## Sources

- **Opinions, dockets, and judge records:** CourtListener, Free Law Project,
  <https://www.courtlistener.com/>.
- **Codebook and comparison data:** Robert A. Carp and Kenneth L. Manning, U.S. District Court
  Database, <http://districtcourtdatabase.org>.
- **Judge identifiers:** Federal Judicial Center, Biographical Directory of Article III Federal
  Judges.
- **Method:** Eitan Sapiro-Gheiler and Jonathan P. Kastellec, "Appealing to
  Large-Language-Model-as-Judge: A Comprehensive Machine-Coded Database for the U.S. Courts of
  Appeals," working paper, 2026.

If you use the data, please also cite Carp and Manning. The extension follows their codebook
and is meant to be used alongside their database.

## License

The data and documentation (`data/`, `docs/`) are released under the
[Creative Commons Attribution 4.0 International license](LICENSE-DATA.md). The prompts and any
code are under the [MIT license](LICENSE).

## Contact

Questions, corrections, and reports of miscoded cases are welcome. Open an issue, or write to
Eric McKee (emckee@wtamu.edu), Paul and Virginia Engler College of Business, West Texas A&M
University.
