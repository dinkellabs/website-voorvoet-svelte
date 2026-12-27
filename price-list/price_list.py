#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["openpyxl>=3.1", "xlsxwriter>=3.2"]
# ///
"""Create the yearly price list workbook and export it to the site's CSV."""

from __future__ import annotations

import argparse
import re
import sys
import zipfile
from pathlib import Path

import xlsxwriter
from openpyxl import load_workbook

FOLDER = Path(__file__).resolve().parent
DATA_DIR = FOLDER.parent / "src" / "lib" / "data"
SHEET = "Prijzen"
CSV_HEADER = "Behandeling,Prijs"
PERCENTAGE_CELL = "$B$8"
ROUNDING_CELL = "$B$9"
HEADER_ROW = 11
FIRST_ROW = HEADER_ROW + 1

EXISTING = "Aanmeetconsult podotherapeutische zolen (bestaande patiënt)"
INSOLES = "Podotherapeutische zolen"
INSOLES_CHILD = "Podotherapeutische zolen kind t/m 12 jaar"
INSOLES_WORK = "Podotherapeutische zolen voor werkschoeisel"
PACKAGES: dict[str, list[str]] = {
    "Telefonisch/per mail bestelde podotherapeutische zolen": ["Consult", INSOLES],
    "Telefonisch/per mail bestelde podotherapeutische zolen werkschoenen": [
        "Consult",
        INSOLES_WORK,
    ],
    "Eerste onderzoek + zolen + controle": ["Onderzoek", INSOLES, "Consult"],
    "Eerste onderzoek + zolen + controle kind t/m 12 jaar": [
        "Onderzoek",
        INSOLES_CHILD,
        "Consult",
    ],
    "Eerste onderzoek + werkschoenzolen + controle": [
        "Onderzoek",
        INSOLES_WORK,
        "Consult",
    ],
    "Eerste onderzoek + orthese vanaf": ["Onderzoek klein", "Orthese klein"],
    "Eerste onderzoek + nagelbeugel / orthonyxie vanaf": [
        "Onderzoek klein",
        "Nagelbeugel / orthonyxie",
    ],
    "Bestaande patiënt + podotherapeutische zolen": [EXISTING, INSOLES],
    "Bestaande patiënt + podotherapeutische zolen kind t/m 12 jaar": [
        EXISTING,
        INSOLES_CHILD,
    ],
    "Bestaande patiënt + podotherapeutische werkschoenzolen": [EXISTING, INSOLES_WORK],
    "Bestaande patiënt + podotherapeutische slippers": [
        EXISTING,
        "Podotherapeutische zolen specifiek",
    ],
}


def csv_path(year: int) -> Path:
    """Return the path of the site's price list for a year."""
    return DATA_DIR / f"pricing_{year}.csv"


def workbook_path(year: int) -> Path:
    """Return the path of the price list workbook for a year."""
    return FOLDER / f"VoorVoet tarieven {year}.xlsx"


def read_csv(path: Path) -> list[tuple[str, float]]:
    """Read treatments and prices, keeping the names exactly as written."""
    prices = []
    for line in path.read_text(encoding="utf-8").splitlines()[1:]:
        name, price = line.rsplit(",", 1)
        prices.append((name, float(price.replace("€", "").strip())))
    return prices


def add_spinner(path: Path) -> None:
    """Turn the placeholder button into a macro-free up/down button."""
    client_data = (
        '<x:ClientData ObjectType="Spin">\\1'
        "<x:PrintObject>False</x:PrintObject><x:Val>0</x:Val><x:Min>0</x:Min>"
        "<x:Max>25</x:Max><x:Inc>1</x:Inc><x:Page>5</x:Page><x:Dx>16</x:Dx>"
        f"<x:FmlaLink>{PERCENTAGE_CELL}</x:FmlaLink></x:ClientData>"
    )
    with zipfile.ZipFile(path) as archive:
        parts = {name: archive.read(name) for name in archive.namelist()}
    name = "xl/drawings/vmlDrawing1.vml"
    vml = parts[name].decode("utf-8")
    vml = re.sub(r"<v:textbox.*?</v:textbox>", "", vml, flags=re.S)
    vml, count = re.subn(
        r'<x:ClientData ObjectType="Button">.*?(<x:Anchor>.*?</x:Anchor>).*?</x:ClientData>',
        client_data,
        vml,
        flags=re.S,
    )
    if count != 1:
        raise ValueError("Placeholder button not found")
    parts[name] = vml.encode("utf-8")
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as archive:
        for part, content in parts.items():
            archive.writestr(part, content)


def create(year: int, path: Path) -> None:
    """Create the workbook for a year from the previous year's prices.

    Parameters
    ----------
    year : int
        Year of the new price list.
    path : Path
        Workbook to write; an existing file is never overwritten.
    """
    if path.exists():
        raise FileExistsError(f"{path} already exists")
    prices = read_csv(csv_path(year - 1))
    rows = {name.strip(): FIRST_ROW + i for i, (name, _) in enumerate(prices)}
    old = {name.strip(): price for name, price in prices}
    for package, parts in PACKAGES.items():
        if round(sum(old[part] for part in parts) - old[package], 2):
            raise ValueError(f"{package} is no longer the sum of {parts}")

    book = xlsxwriter.Workbook(path)
    sheet = book.add_worksheet(SHEET)

    def style(**options: object) -> xlsxwriter.format.Format:
        return book.add_format(
            {"font_name": "Arial", "font_size": 11, "valign": "vcenter", **options}
        )

    euro = '"€" #,##0.00'
    editable = {
        "bg_color": "#FFF2CC",
        "font_color": "#0000FF",
        "locked": False,
        "border": 1,
        "border_color": "#D9B84A",
    }
    line = {"bottom": 1, "bottom_color": "#D9D9D9"}
    text = style()
    bold, title = style(bold=True), style(bold=True, font_size=16)
    header = style(bold=True, bg_color="#1F4E5F", font_color="#FFFFFF", text_wrap=True)
    header_right = style(
        bold=True,
        bg_color="#1F4E5F",
        font_color="#FFFFFF",
        text_wrap=True,
        align="right",
    )
    name_style = style(**line)
    old_style = style(num_format=euro, font_color="#7F7F7F", **line)
    calculated = style(num_format=euro, **line)
    override = style(num_format=euro, **editable)
    final = style(num_format=euro, bold=True, bg_color="#E2EFDA", **line)
    difference = style(
        num_format='+"€" #,##0.00;-"€" #,##0.00;"-"', align="right", **line
    )
    note = style(font_color="#7F7F7F", italic=True, **line)

    sheet.set_column("A:A", 68)
    sheet.set_column("B:F", 15)
    sheet.set_column("G:G", 62)
    sheet.hide_gridlines(2)
    sheet.set_row(0, 26)
    sheet.write("A1", f"VoorVoet - tarieven {year}", title)
    instructions = [
        "Alleen de gele vakjes kun je invullen; de rest rekent vanzelf mee.",
        "1. Kies de verhoging met de knop (hele procenten), of typ een getal, bijvoorbeeld 3,5.",
        '2. Wil je een andere prijs? Typ die bij "Zelf aanpassen". Leeg maken = weer de berekende prijs.',
        f'3. De groene kolom "Prijs {year}" komt op de website. Sla het bestand op en stuur het terug.',
    ]
    for row, instruction in enumerate(instructions, start=2):
        sheet.write(row, 0, instruction, text)
    sheet.write("A8", "Verhoging in procenten", bold)
    sheet.write_number("B8", 0, style(num_format='0.0#"%"', bold=True, **editable))
    sheet.set_row(7, 30)
    sheet.write("A9", "Afronden op", bold)
    sheet.write_number("B9", 0.5, override)
    sheet.data_validation(
        "B8",
        {
            "validate": "custom",
            "value": "=AND(ISNUMBER(B8),OR(B8=0,AND(B8>=0.1,B8<=25)))",
            "ignore_blank": False,
            "error_title": "Verhoging",
            "error_message": "Typ een getal van 0 tot 25 zonder %-teken, bijvoorbeeld 3 of 3,5.",
        },
    )
    sheet.data_validation(
        "B9",
        {
            "validate": "list",
            "source": "=$I$1:$I$5",
            "error_title": "Afronden",
            "error_message": "Kies een waarde uit de lijst.",
        },
    )
    for row, step in enumerate([0.01, 0.05, 0.5, 1, 2.5]):
        sheet.write_number(row, 8, step)
    sheet.set_column("I:I", None, None, {"hidden": True})

    headers = [
        "Behandeling",
        f"Prijs {year - 1}",
        f"Berekend {year}",
        "Zelf aanpassen",
        f"Prijs {year}",
        "Verschil",
        "Opbouw",
    ]
    sheet.set_row(HEADER_ROW - 1, 32)
    for column, label in enumerate(headers):
        sheet.write(
            HEADER_ROW - 1, column, label, header_right if 0 < column < 6 else header
        )

    for name, price in prices:
        row = rows[name.strip()]
        parts = PACKAGES.get(name.strip())
        if parts:
            formula = "=" + "+".join(f"E{rows[part]}" for part in parts)
        else:
            formula = (
                f"=IF({PERCENTAGE_CELL}=0,B{row},"
                f"ROUND(B{row}*(1+{PERCENTAGE_CELL}/100)/{ROUNDING_CELL},0)*{ROUNDING_CELL})"
            )
        sheet.set_row(row - 1, 19)
        sheet.write_string(row - 1, 0, name, name_style)
        sheet.write_number(row - 1, 1, price, old_style)
        sheet.write_formula(row - 1, 2, formula, calculated, price)
        sheet.write_blank(row - 1, 3, None, override)
        sheet.write_formula(row - 1, 4, f'=IF(D{row}="",C{row},D{row})', final, price)
        sheet.write_formula(row - 1, 5, f"=E{row}-B{row}", difference, 0)
        sheet.write_string(row - 1, 6, " + ".join(parts) if parts else "", note)
    last = FIRST_ROW + len(prices) - 1
    sheet.data_validation(
        f"D{FIRST_ROW}:D{last}",
        {
            "validate": "decimal",
            "criteria": ">",
            "value": 0,
            "error_title": "Prijs",
            "error_message": "Typ alleen een bedrag, bijvoorbeeld 107,50.",
        },
    )
    sheet.insert_button(
        "C8", {"macro": "x", "width": 28, "height": 36, "x_offset": 6, "y_offset": 2}
    )
    sheet.protect("", {"format_columns": True})
    sheet.freeze_panes(HEADER_ROW, 1)
    sheet.set_landscape()
    sheet.set_paper(9)
    sheet.fit_to_pages(1, 0)
    sheet.activate()
    sheet.set_selection("B8")
    book.close()
    add_spinner(path)


def export(year: int, workbook: Path, output: Path) -> None:
    """Write the final prices of a workbook to the site's CSV format.

    Parameters
    ----------
    year : int
        Year of the price list.
    workbook : Path
        Workbook as saved by Excel.
    output : Path
        CSV file to write.
    """
    sheet = load_workbook(workbook, data_only=True)[SHEET]
    if sheet.cell(HEADER_ROW, 5).value != f"Prijs {year}":
        raise ValueError(f"{workbook} is not a price list for {year}")
    previous = read_csv(csv_path(year - 1))
    lines = [CSV_HEADER]
    for row, (name, old_price) in enumerate(previous, start=FIRST_ROW):
        found, price = sheet.cell(row, 1).value, sheet.cell(row, 5).value
        if found != name:
            raise ValueError(f"Row {row}: expected {name!r}, found {found!r}")
        if not isinstance(price, (int, float)) or price <= 0:
            raise ValueError(f"Row {row}: invalid price {price!r} for {name}")
        lines.append(f"{name},€ {price:.2f}")
        print(f"{name.strip():<70} {old_price:>8.2f} -> {price:>8.2f}")
    extra = sheet.cell(FIRST_ROW + len(previous), 1).value
    if extra is not None:
        raise ValueError(f"Unexpected extra treatment {extra!r}")
    output.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Saved {len(previous)} prices to {output}")


def main() -> int:
    """Run the create or export command."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["create", "export"])
    parser.add_argument("year", type=int, help="year of the new price list")
    parser.add_argument("--workbook", type=Path, help="default: this folder")
    parser.add_argument("--output", type=Path, help="CSV; default: src/lib/data")
    args = parser.parse_args()
    workbook = args.workbook or workbook_path(args.year)
    if args.command == "create":
        create(args.year, workbook)
        print(f"Created {workbook}")
    else:
        export(args.year, workbook, args.output or csv_path(args.year))
    return 0


if __name__ == "__main__":
    sys.exit(main())
