"""Add the Federal Judicial Center's data on the judge to each opinion in the release.

    python3 examples/join_fjc.py judges.csv joined.csv

examples/README.md says where to download judges.csv. The result has one row per opinion, in the
release's order. Needs Python 3.9 or later and no packages.
"""
import csv
import sys

sys.dont_write_bytecode = True  # so the next line does not leave a __pycache__ folder behind
from load_release import read_release

# The columns to write. Change either list to get others.
FROM_RELEASE = ["cluster_id", "date_decided", "judge_name", "judge_type", "fjc_nid"]
FROM_FJC = ["First Name", "Last Name", "Birth Year", "ABA Rating (1)", "Commission Date (1)",
            "Senior Status Date (1)", "Professional Career"]


def main(fjc_file, joined_file):
    with open(fjc_file, newline="", encoding="utf-8-sig") as file:
        judges = {judge["nid"]: judge for judge in csv.DictReader(file)}  # one row per judge

    opinions = with_id = matched = 0
    with open(joined_file, "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(FROM_RELEASE + FROM_FJC)
        for opinion in read_release():
            judge = judges.get(opinion["fjc_nid"])
            writer.writerow([opinion[name] for name in FROM_RELEASE]
                            + [judge[name] if judge else None for name in FROM_FJC])
            opinions += 1
            with_id += opinion["fjc_nid"] is not None
            matched += judge is not None

    print(f"{joined_file}: {opinions:,} rows, one per opinion")
    print(f"{matched:>8,} matched a judge in {fjc_file}")
    print(f"{with_id - matched:>8,} have an fjc_nid that is not in {fjc_file}")
    print(f"{opinions - with_id:>8,} have no fjc_nid, so their FJC columns are blank")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(*sys.argv[1:])
