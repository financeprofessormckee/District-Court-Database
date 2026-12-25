"""Stack the release under the original Carp-Manning database, in the original's variable names.

    python3 examples/stack_carp_manning.py CARP_MANNING_FILE.dta stacked.csv

examples/README.md says where to download the original and why three of its variables are left
out. Needs Python 3.9 or later and no packages. Stata is not needed.
"""
import csv
import hashlib
import struct
import sys
from collections import Counter
from pathlib import Path

sys.dont_write_bytecode = True  # so the next line does not leave a __pycache__ folder behind
from load_release import has_direction, metadata, read_release

# The original's variable: the release's variable in the same coding (codebook section 5).
STACKED = {
    "judge": "cm_judge",
    "circuit": "cm_circuit",
    "state": "cm_state",
    "statdist": "cm_statdist",
    "month": "cm_month",
    "year": "year",
    "libcon": "libcon_mechanical",  # the codebook's primary direction
    "casetype": "ai_casetype",
    "category": "ai_category",
    "casnum": "cm_casnum",
    "apyear": "cm_apyear",
    "appres": "cm_appres",
    "gender": "cm_gender",
    "race": "cm_race",
}
# The original's other variables. Nothing in the release means the same: see examples/README.md.
LEFT_OUT = ["party", "crtpoint", "numjudge"]


def read_original(path):
    """The cases in the original's Stata file, each as {variable: number}."""
    content = Path(path).read_bytes()
    built_from = metadata("manifest")["input_sha256"]["data/raw/carp_manning.dta"]
    if hashlib.sha256(content).hexdigest() != built_from:
        sys.exit(f"{path} is not the Carp-Manning file this release was built from. Use the "
                 "STATA version for n=110977, exactly as downloaded.")

    # Stata format 113 (https://www.stata.com/help.cgi?dta_113): a 109-byte header; the types,
    # names, sort order, formats, label names and labels of the variables; 5 empty bytes; then
    # the values, which are all doubles in this file.
    variables, cases = struct.unpack_from("<hi", content, 4)
    names = [content[start:start + 33].split(b"\0")[0].decode()
             for start in range(109 + variables, 109 + 34 * variables, 33)]
    start = 109 + (1 + 33 + 12 + 33 + 81) * variables + 2 * (variables + 1) + 5
    values = content[start:start + 8 * variables * cases]
    return (dict(zip(names, case)) for case in struct.iter_unpack(f"<{variables}d", values))


def main(original_file, stacked_file):
    original = read_original(original_file)
    rows, blanks = Counter(), Counter()
    seen, repeated = set(), []
    with open(stacked_file, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["source", "cluster_id", *STACKED])

        for case in original:
            writer.writerow(["Carp-Manning", "", *(int(case[name]) for name in STACKED)])
            rows["Carp-Manning"] += 1
            seen.add((int(case["casnum"]), int(case["judge"])))

        # Every case in the original has a direction, so take the opinions that have one.
        for opinion in filter(has_direction, read_release()):
            if (int(opinion["cm_casnum"]), opinion["cm_judge"]) in seen:
                repeated.append(opinion["cluster_id"])  # same citation and judge: the same opinion
                continue
            values = [opinion[name] for name in STACKED.values()]
            writer.writerow(["extension", opinion["cluster_id"], *values])
            rows["extension"] += 1
            blanks.update(name for name, value in zip(STACKED, values) if value is None)

    print(f"{stacked_file}: {sum(rows.values()):,} rows")
    for source, count in rows.items():
        print(f"{count:>9,} {source}")
    print("In both databases, so stacked once: cluster_id", ", ".join(repeated) or "(none)")
    print("Blank in the extension's rows:",
          ", ".join(f"{name} {blanks[name]:,}" for name in STACKED if blanks[name]))
    print("Left out (see examples/README.md):", ", ".join(LEFT_OUT))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
