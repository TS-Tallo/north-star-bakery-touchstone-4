# North Star Bakery

[Visit the bakery](https://ts-tallo.github.io/north-star-bakery-touchstone-4/) or [fill your bakery bag](https://ts-tallo.github.io/north-star-bakery-touchstone-4/products.html).

Use the plus and minus buttons on Bakery Menu to estimate the price of
bread and cookies. Choose six singles to see the $2 box discount. You can
accept the suggestion or keep individual cookies. Choose Plan my pickup,
then Prepare my note to create an editable note to show at the counter.
The form checks entries locally without sending an order or taking payment.

The site stores only product quantities in localStorage. Empty bag removes
them. A second tab can update a prefilled list without replacing a
handwritten message.

## Local preview

Serve the project folder over HTTP so the menu and contact pages share
browser storage. With Python 3.9 or later, run the following commands in
the project folder and open http://127.0.0.1:8742/ in a current browser.

```sh
python3 -m unittest discover -s tests -v
python3 -m http.server 8742 --bind 127.0.0.1
```

## Browser checks

With Playwright CLI and Chrome installed, use a fresh test session.
The checks change the pickup list in that session.

```sh
playwright-cli -s=bakery open http://127.0.0.1:8742/ --browser chrome
playwright-cli -s=bakery run-code --filename=tests/browser.js
playwright-cli -s=bakery close
```

The browser checks cover five viewport widths, media playback, quantity
limits, reloads, two open tabs, invalid entries and a valid sample request.
