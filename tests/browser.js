// Playwright CLI run-code script. Start on the local site's home page.
async page => {
  const base = new URL('.', page.url()).href;
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  const assert = (condition, reason) => {
    if (!condition) throw new Error(reason);
  };
  const get = selector => page.locator(selector);
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const total = async value => assert(await get('#total').textContent() === '$' + value, 'Expected $' + value);

  await page.goto(base + 'products.html');
  if (await get('#clear-list').isEnabled()) await click('Empty bag');
  for (const width of [320, 390, 768, 832, 1280]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 940 });
    for (const file of ['index.html', 'about.html', 'products.html', 'contact.html']) {
      await page.goto(base + file);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), file + ' overflow at ' + width);
      assert(await page.evaluate(() => [...document.images].every(img => img.naturalWidth)), file + ' image missing');
      if (file === 'about.html') {
        await get('summary').click();
        assert(await get('details p').isVisible(), 'Transcript missing');
        await get('audio').evaluate(audio => audio.play());
        await get('audio').evaluate(audio => audio.pause());
      }
    }
    await click('Prepare my note');
    await click('Review my note');
    assert(await get('[aria-invalid=true]').count() === 4, 'Expected four empty field errors');
    assert(await get('.form-body').evaluate(el => el.scrollWidth <= el.clientWidth), 'Form overflow');
    await click('Cancel');
    assert(!await get('dialog').isVisible(), 'Cancel failed');
  }
  await page.goto(base + 'products.html');
  await total(0);
  const addCookie = () => click('Add one Brown butter cookie');
  for (let n = 0; n < 5; n++) await addCookie();
  assert(!await get('#box-tip').isVisible(), 'Offer before six');
  await addCookie();
  await total(18);
  await click('Box up six & save $2');
  await total(16);
  await click('Undo');
  await total(18);
  await addCookie();
  await click('Box up six & save $2');
  await total(19);
  await page.reload();
  await total(19);
  const amounts = await get('#choices .stepper span').allTextContents();
  assert(amounts.join() === '0,1,1', 'Extra cookie lost');
  await click('Empty bag');
  for (let n = 0; n < 12; n++) await addCookie();
  await total(36);
  await click('Box up 12 & save $4');
  await total(32);
  await click('Undo');
  await total(36);
  assert(await get('button[aria-label="Add one Brown butter cookie"]').isDisabled(), 'Limit exceeded');
  await click('Remove one Brown butter cookie');
  await total(33);
  await click('Empty bag');
  await page.reload();
  await total(0);
  await click('Add one Signature Loaf');
  await click('Add one Signature Loaf');
  await click('Add one Box of six cookies');
  await total(32);
  await page.reload();
  await total(32);
  await get('#planner a').click();
  await click('Prepare my note');
  const expected = '2 × Signature Loaf\n1 × Box of six cookies';
  assert(await get('#items').inputValue() === expected, 'List missing');
  assert(await get('#kind').inputValue() === 'Preorder', 'Type missing');
  await get('#email').fill('alex@');
  await get('#name').fill('  ');
  await click('Review my note');
  assert(await get('[aria-invalid=true]').count() === 2, 'Expected name and email errors');
  assert(await get('#name').evaluate(el => el === document.activeElement), 'Focus missing');
  await get('#name').fill('Alex Baker');
  await get('#email').fill('alex@example.com');
  assert(await get('#items').inputValue() === expected, 'Correction lost list');
  await click('Review my note');
  assert(await get('#result').isVisible() && !await get('dialog').isVisible(), 'Valid sample failed');
  assert((await get('#summary').innerText()).includes(expected), 'Note missing items');
  await click('Edit my note');
  await get('#kind').selectOption('General question');
  assert(await get('#items').inputValue() === '', 'Preorder left in question');
  await get('#items').fill('When do you bake bread?');
  await page.keyboard.press('Escape');
  await click('Prepare my note');
  assert(await get('#items').inputValue() === 'When do you bake bread?', 'Question lost');
  await click('Cancel');
  await page.reload();
  await click('Prepare my note');
  assert(await get('#items').inputValue() === expected, 'Reload lost list');
  assert(await get('#email').inputValue() === '', 'Email persisted');
  await click('Cancel');
  await get('#saved-list a').click();
  const otherTab = await page.context().newPage();
  await otherTab.goto(base + 'contact.html');
  await click('Remove one Signature Loaf');
  const otherItems = otherTab.locator('#items');
  await otherTab.waitForFunction(() => document.querySelector('#items').value.startsWith('1 ×'));
  await otherTab.getByRole('button', { name: 'Prepare my note' }).click();
  await otherItems.fill('Please slice the loaf.');
  await click('Empty bag');
  await otherTab.locator('#saved-list').waitFor({ state: 'hidden' });
  assert(await otherItems.inputValue() === 'Please slice the loaf.', 'Cross-tab change lost a draft');
  await otherTab.close();
  await page.reload();
  await total(0);
  assert(errors.length === 0, errors.join('\n'));
  return 'Passed layout, media, quantities, storage, validation, cancellation and correction checks.';
}
