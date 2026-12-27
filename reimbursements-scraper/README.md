# Reimbursements scraper

Scrapes the yearly overview of podiatry reimbursements per insurer from the
[NVvP](https://www.podotherapie.nl) and writes it to
`src/lib/data/reimbursements_<year>.json`. Requires [uv](https://docs.astral.sh/uv/).

```fish
uv run reimbursements-scraper/scrape_reimbursements.py 2027 --compare 2026
```

`--compare` prints what changed since an earlier year. Review those changes before
committing: running the script overwrites any manual corrections in the data file.

The site keeps showing the old year until the default in
`src/lib/data/reimbursements.server.ts` is changed. The price list
(`pricing_<year>.csv`) is maintained by hand.
