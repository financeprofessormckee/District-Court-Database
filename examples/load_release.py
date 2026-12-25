"""Read the release with the types and missing values its dictionary and codebook define.

    python3 examples/load_release.py

Run by itself, it checks the load against the counts published with the release. To use it in a
script of your own, import from it: examples/README.md shows how. Needs Python 3.9 or later and
no packages.
"""
import csv
import json
import sys
from collections import Counter
from datetime import date, datetime
from pathlib import Path

RELEASE = Path(__file__).resolve().parent.parent / "data" / "district_ai_codes_2013_2019"


def metadata(name):
    """The release's own "dictionary" or "manifest"."""
    with open(f"{RELEASE}_{name}.json", encoding="utf-8") as file:
        return json.load(file)


DICTIONARY = {variable["name"]: variable for variable in metadata("dictionary")["variables"]}

# How to read each kind of variable in the dictionary. A value that does not fit stops the script.
READ = {
    "identifier": str,  # ids are names, not amounts, and some docket_id values are not numbers
    "text": str,
    "enum": str,
    "boolean": {"False": False, "True": True}.__getitem__,
    "integer": lambda text: int(text.removesuffix(".0")),  # release 0.3.1 writes some 9s as 9.0
    "number": float,
    "date": date.fromisoformat,
    "timestamp": datetime.fromisoformat,
}


def read_release():
    """Yield each opinion as {variable: value}, in file order.

    An empty field is None. Nothing else is: "none", "neither", False and 0 are real values.
    """
    read = {name: READ[variable["kind"]] for name, variable in DICTIONARY.items()}
    with open(f"{RELEASE}.csv", encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            yield {name: read[name](text) if text else None for name, text in row.items()}


def labels(name):
    """What the codes of a variable mean, as {code: label}. Empty if its values need no label."""
    variable = DICTIONARY[name]
    if variable["kind"] == "integer":
        return {int(code): label for code, label in variable["value_labels"].items()}
    return variable["enum_labels"]


def has_direction(opinion):
    """The main README's quick-start selection. A direction of 0 is conservative, not missing."""
    return (opinion["in_district_analysis"] and opinion["codable"]
            and opinion["libcon_mechanical"] is not None)


def main():
    opinions = directional = 0
    clusters, blanks = set(), Counter()
    for opinion in read_release():
        opinions += 1
        directional += has_direction(opinion)
        clusters.add(opinion["cluster_id"])
        blanks.update(name for name, value in opinion.items() if value is None)
    same_blanks = sum(blanks[name] == variable["missing_count"]
                      for name, variable in DICTIONARY.items())

    published = metadata("manifest")["counts_and_checks"]
    checks = [
        ("opinions", opinions, published["records"]),
        ("different cluster_id values", len(clusters), published["unique_cluster_ids"]),
        ("district opinions with a direction", directional, published["directions_district"]),
        ("columns with as many blanks as the dictionary says", same_blanks, published["columns"]),
    ]
    for what, found, expected in checks:
        print(f"{found:>7,} {what}" + (f" (should be {expected:,})" if found != expected else ""))
    if any(found != expected for _, found, expected in checks):
        sys.exit("This does not match the published release.")
    print("This matches the published release.")


if __name__ == "__main__":
    main()
