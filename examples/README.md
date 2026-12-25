# Examples

Three Python scripts that read the release, stack it with the original Carp–Manning database, and
add Federal Judicial Center (FJC) data on the judges. They use only the standard library of Python
3.9 or later, so there is nothing to install. Run them from the top folder of this repository. On
Windows, type `python` instead of `python3`.

The scripts never change anything in `data/`. Keep downloads and results outside the repository,
as the commands below do.

## Load the release

```
python3 examples/load_release.py
```

This checks the load against the counts published with the release: 44,275 opinions, each with its
own `cluster_id`, 18,691 district opinions with a direction, and the number of blanks that the
dictionary gives for each column.

To use the loader, save your own script in this folder:

```python
from load_release import has_direction, labels, read_release

casetype = labels("casetype")
for opinion in read_release():
    if has_direction(opinion):
        print(opinion["case_name"], casetype[opinion["casetype"]], opinion["libcon_mechanical"])
```

Each column has the type its [dictionary](../data/district_ai_codes_2013_2019_dictionary.json) entry
gives: flags are `True` or `False`, dates are dates, and ids stay text.

- **Codes** stay codes. `labels("casetype")` gives their meanings from the dictionary:
  `{1: "habeas corpus-US", ...}`.
- **Whole numbers** that release 0.3.1 writes as `9.0`
  ([#4](https://github.com/financeprofessormckee/District-Court-Database/issues/4)) are read as `9`,
  so they match their labels.
- **Missing** means an empty field, which is read as `None`. Nothing else is missing: `none`,
  `neither`, `False` and 0 are real values (codebook p. 4).
- **`cm_statdist` 61** is labeled California but means Colorado, here and in Carp–Manning's own rows
  ([explanation](../README.md#district-code-61-in-release-031)).

## Stack it with Carp–Manning

Download the STATA version from the
[Carp–Manning page](https://www.umassd.edu/cas/polisci/resources/us-district-court-database/). You
don't need Stata.

```
python3 examples/stack_carp_manning.py ../fdcdata_thru-2012_n=110977.dta ../stacked.csv
```

The result has 129,667 rows: all 110,977 from Carp–Manning, and 18,690 of the release's 18,691
district opinions with a direction. The other one, `cluster_id` 8730204, is already in
Carp–Manning.

| Stacked column | Release variable |
|---|---|
| `judge`, `circuit`, `state`, `statdist`, `month`, `casnum`, `apyear`, `appres`, `gender`, `race` | The same name with `cm_` in front |
| `year` | `year` |
| `casetype`, `category` | `ai_casetype`, `ai_category` |
| `libcon` | `libcon_mechanical`, the codebook's primary direction |
| `source`, `cluster_id` | Added by the script: which database the row is from, and the key to the release's other variables |

Three Carp–Manning variables are left out, because nothing in the release means the same:

- **`party`** is the judge's own party. The release's `appointing_party` is the appointing
  president's. To compare Democratic and Republican appointees, work out the president's party from
  `appres` in Carp–Manning's rows and use `appointing_party` in the extension's. That reproduces the
  main README's gaps of 8.5 points for 2005–2012 and 7.5 for the extension.
- **`crtpoint`** and **`numjudge`** are the city where the case was decided and the number of
  judges there. The release has neither.

Two differences remain between the stacked rows:

- **Place.** In Carp–Manning, `circuit`, `state` and `statdist` are where the case was decided. In
  the extension they are the judge's home district, or the docket's court if the judge is not known
  (codebook p. 9).
- **Blanks.** Only the extension's rows have any, and the script counts them. `judge` has the most,
  because Carp–Manning numbered only the district judges it coded. Newer judges, magistrate judges
  and authors who were not identified have no number. In release 0.3.1, `appres` is also blank on 118
  of these opinions although the appointing president is known
  ([#3](https://github.com/financeprofessormckee/District-Court-Database/issues/3)).

## Add FJC data on the judges

Download "Export organized by judge (CSV file)", which is `judges.csv`, from the
[FJC's export page](https://www.fjc.gov/history/judges/biographical-directory-article-iii-federal-judges-export).

```
python3 examples/join_fjc.py ../judges.csv ../joined.csv
```

This adds the judge's name in the FJC file, birth year, ABA rating, commission and senior status
dates, and career. For other columns, change the two lists at the top of the script. With the FJC's
file of 25 December 2026:

| Opinions | Result |
|---|---|
| 37,391 | Matched on `fjc_nid`. Every id in the release was found. |
| 5,104 | No `fjc_nid`: the author was not matched to one judge |
| 1,769 | No `fjc_nid`: a magistrate judge. The FJC file covers Article III judges only. |
| 11 | No `fjc_nid`: a Virgin Islands or Northern Mariana Islands judge, who is not in the FJC file either |

- **Join on the id, not on `judge_name`.** On 392 opinions the name is only a candidate that was not
  accepted (`judge_match_status` is `review`). Those have no `fjc_nid`.
- **On 67 matched opinions the judge was still a magistrate judge.** The FJC's dates, like the
  release's `cm_apyear`, are for a later appointment. `judge_type` is `magistrate` on these rows.
- **Columns ending in `(1)` are about the judge's first appointment.** 35 of the release's 1,092 FJC
  judges have had more than one.
