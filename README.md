# Spending report

Drop in bank statements, get what you spent per month, per year, by category and by place.
Made for Capital One cards and 360 accounts (PDF statements or CSV downloads). Other banks' PDF, CSV and QFX files often work too.

Files are read inside the page. Nothing is uploaded and nothing is saved.

## Use it without installing anything

Download this repository and double-click `index.html`. It works offline.

## What counts as spending

- Purchases, fees and interest count. Refunds are subtracted.
- Paying your card from checking does not count when that card's statements are loaded, because its purchases are already in the total. Without them, the payment itself counts.
- Moves between your own accounts, investing, deposits and cash back do not count.
- The same purchase in two files counts once.
- Anything can be switched with "Leave out" or "Count it".

Every PDF is checked against the balances printed on it. If the numbers don't add up, the app says so and by how much.

## Files

- `index.html`: the page
- `parse.js`: reads the files and decides what counts
- `vendor/pdfjs.js`: [PDF.js](https://mozilla.github.io/pdf.js/) 6.5.438 (Apache 2.0), bundled with its worker into one script
- `test/`: run with `node --test`
