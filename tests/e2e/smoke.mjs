  if ((currentLanguage === "en" ? "en" : "fa") !== profile.language) await page.click("#language");
  const actualLanguage = await page.evaluate(() => document.documentElement.lang || "fa");
  assert.equal(actualLanguage === "en" ? "en" : "fa", profile.language, `language profile ${profile.name} must be applied`);
  if (profile.viewport.width < 600) {
    await page.click("#menuBtn");
    const drawerBounds = await page.locator("#side").boundingBox();
    assert.ok(drawerBounds && drawerBounds.x >= 0 && drawerBounds.x + drawerBounds.width <= profile.viewport.width + 1, `mobile drawer must remain fully inside ${profile.name}: ${JSON.stringify(drawerBounds)}`);
    const dismissX = profile.language === "fa" ? 6 : profile.viewport.width - 6;
    await page.mouse.click(dismissX, Math.round(profile.viewport.height / 2));
    assert.equal(await page.locator("#side").evaluate(el => el.classList.contains("open")), false, `mobile drawer must close from scrim in ${profile.name}`);
  }
  for (const pageId of visualPages) {