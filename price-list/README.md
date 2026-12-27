# Price list

Excel workbook for the yearly prices, and the script that converts it to the CSV
the site reads. Requires [uv](https://docs.astral.sh/uv/).

```fish
uv run price-list/price_list.py create 2027
uv run price-list/price_list.py export 2027
```

`create` starts from last year's `src/lib/data/pricing_<year>.csv`. Once the filled-in
workbook is back in this folder (or passed with `--workbook`), `export` writes
`pricing_<year>.csv`. It stops if a treatment name was changed or a price is missing.
Do not use Excel's own "Save as CSV": its separators depend on the computer's language.

The site keeps showing the old prices until the default in
`src/lib/data/reimbursements.server.ts` is changed.
