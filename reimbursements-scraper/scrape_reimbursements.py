#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["beautifulsoup4>=4.14"]
# ///
"""Scrape the yearly NVvP overview of podiatry reimbursements per insurer."""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup, Tag

Row = dict[str, str]

URL_TEMPLATE = "https://www.podotherapie.nl/vergoedingen{year}"
DATA_DIR = Path(__file__).resolve().parent.parent / "src" / "lib" / "data"
HEADER_ROW: Row = {
    "verzekeraar": "Verzekeraar",
    "pakket": "Pakket",
    "vergoeding": "Vergoeding",
}


def data_file(year: int, directory: Path = DATA_DIR) -> Path:
    """Return the path of the reimbursements file for a year."""
    return directory / f"reimbursements_{year}.json"


def fetch_page(year: int) -> BeautifulSoup:
    """Download the NVvP page and verify that it covers the requested year."""
    url = URL_TEMPLATE.format(year=year)
    request = Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=30) as response:
        soup = BeautifulSoup(response.read(), "html.parser")
    title = soup.title.get_text(strip=True) if soup.title else ""
    if str(year) not in title:
        raise ValueError(f"{url} does not cover {year}; page title is {title!r}")
    return soup


def cell_text(element: Tag) -> str:
    """Return the text of an element with its line breaks preserved."""
    for line_break in element.find_all("br"):
        line_break.replace_with("\n")
    lines = (re.sub(r"[ \t\r]+", " ", line).strip() for line in element.text.split("\n"))
    return "\n".join(line for line in lines if line)


def parse_table(insurer: str, table: Tag) -> list[Row]:
    """Convert an insurer table to rows, adding its footnotes to every row.

    Parameters
    ----------
    insurer : str
        Name of the insurer.
    table : Tag
        Table with a package and a reimbursement column.

    Returns
    -------
    list[Row]
        One row per package.
    """
    packages: list[tuple[str, str]] = []
    footnotes: list[str] = []
    for table_row in table.find_all("tr"):
        cells = [cell_text(cell) for cell in table_row.find_all("td")]
        if len(cells) != 2:
            raise ValueError(f"{insurer}: expected 2 cells, got {cells}")
        package, reimbursement = cells
        if package.startswith("*"):
            footnotes.append(f"\n{package}: {reimbursement}")
        else:
            packages.append((package, reimbursement))
    return [
        {
            "verzekeraar": insurer,
            "pakket": package,
            "vergoeding": reimbursement + "".join(footnotes),
        }
        for package, reimbursement in packages
    ]


def parse_page(soup: BeautifulSoup) -> list[Row]:
    """Extract the reimbursement rows of all insurers on the page."""
    rows: list[Row] = []
    for article in soup.find_all("article", class_="Article--collapsible"):
        button = article.find("button")
        if button is None:
            raise ValueError(f"Article {article.get('id')} has no insurer name")
        insurer = button.text.strip()
        tables = article.find_all("table")
        if tables:
            for table in tables:
                rows.extend(parse_table(insurer, table))
            continue
        paragraph = article.find("p")
        if paragraph is None:
            raise ValueError(f"{insurer}: found neither a table nor a text")
        rows.append(
            {
                "verzekeraar": insurer,
                "pakket": "-",
                "vergoeding": cell_text(paragraph),
            }
        )
    if not rows:
        raise ValueError("No insurers found; the page layout may have changed")
    empty = [row for row in rows if not all(row.values())]
    if empty:
        raise ValueError(f"Rows with empty fields: {empty}")
    return rows


def compare(old_rows: list[Row], new_rows: list[Row]) -> None:
    """Print the added, removed and changed packages between two years."""

    def index(rows: list[Row]) -> dict[tuple[str, str], str]:
        return {
            (row["verzekeraar"].strip(), " ".join(row["pakket"].split())): " ".join(
                row["vergoeding"].split()
            )
            for row in rows
            if row != HEADER_ROW
        }

    old, new = index(old_rows), index(new_rows)
    for insurer, package in sorted(old.keys() | new.keys()):
        key = (insurer, package)
        if old.get(key) == new.get(key):
            continue
        print(f"\n{insurer} | {package}")
        print(f"  - {old.get(key, '(not present)')}")
        print(f"  + {new.get(key, '(not present)')}")


def main() -> int:
    """Scrape one year, write the data file and optionally compare it."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("year", type=int, help="year to scrape, e.g. 2027")
    parser.add_argument(
        "--output-dir", type=Path, default=DATA_DIR, help="default: src/lib/data"
    )
    parser.add_argument(
        "--compare", type=int, metavar="YEAR", help="show changes since this year"
    )
    args = parser.parse_args()

    rows = parse_page(fetch_page(args.year))
    output = data_file(args.year, args.output_dir)
    content = json.dumps([HEADER_ROW, *rows], indent=4) + "\n"
    output.write_text(content, encoding="utf-8")
    insurers = len({row["verzekeraar"] for row in rows})
    print(f"Saved {len(rows)} packages from {insurers} insurers to {output}")

    if args.compare:
        previous = json.loads(data_file(args.compare).read_text(encoding="utf-8"))
        compare(previous, rows)
    return 0


if __name__ == "__main__":
    sys.exit(main())
