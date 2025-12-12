const playwright = require('playwright');

async function captureScreenshots() {
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();

  console.log('Navigation vers la page d\'accueil...');
  await page.goto('https://www.monoutildegestion.fr/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'screenshot-home.png', fullPage: true });
  console.log('✓ Screenshot homepage sauvegardée: screenshot-home.png');

  await browser.close();
}

captureScreenshots().catch(console.error);
