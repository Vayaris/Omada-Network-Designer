import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = process.env.VISUAL_BASE_URL ?? 'https://10.10.99.27/';
const EMAIL = process.env.VISUAL_EMAIL ?? 'admin@local';
const PASSWORD = process.env.VISUAL_PASSWORD ?? 'ChangeMe123!';
const reportDir = path.resolve(process.cwd(), '..', 'visual-report');
const screenshotsDir = path.join(reportDir, 'screenshots');
const exportsDir = path.join(reportDir, 'exports');

async function ensureDir() {
  await fs.rm(screenshotsDir, { recursive: true, force: true });
  await fs.rm(exportsDir, { recursive: true, force: true });
  await fs.mkdir(screenshotsDir, { recursive: true });
  await fs.mkdir(exportsDir, { recursive: true });
}

async function screenshot(page, name) {
  const file = path.join(screenshotsDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function saveDownload(download) {
  const file = path.join(exportsDir, download.suggestedFilename());
  await download.saveAs(file);
  const stat = await fs.stat(file);
  return { file, size: stat.size };
}

async function writeReport(entries, checks, exports) {
  const lines = [
    '# Visual QA Report',
    '',
    `URL: ${BASE_URL}`,
    `Date: ${new Date().toISOString()}`,
    '',
    '## Screenshots',
    '',
    ...entries.map((entry) => `- ${entry.name}: \`${path.relative(reportDir, entry.file)}\``),
    '',
    '## Exports',
    '',
    ...exports.map((entry) => `- ${entry.name}: \`${path.relative(reportDir, entry.file)}\` (${entry.size} bytes)`),
    '',
    '## Checks',
    '',
    ...checks.map((check) => `- ${check.ok ? 'OK' : 'FAIL'}: ${check.label}`),
    '',
    '## Notes',
    '',
    '- Revue humaine requise sur les PNG pour juger l’alignement, la densité, les débordements et le rendu professionnel.',
  ];
  await fs.writeFile(path.join(reportDir, 'report.md'), `${lines.join('\n')}\n`, 'utf8');
}

async function isNodeFullyInsideCanvas(page, text) {
  const canvasBox = await page.locator('.react-flow').boundingBox();
  const nodeBox = await page.locator('.react-flow__node').filter({ hasText: text }).first().boundingBox();
  if (!canvasBox || !nodeBox) return false;
  const margin = 10;
  return (
    nodeBox.x >= canvasBox.x + margin &&
    nodeBox.y >= canvasBox.y + margin &&
    nodeBox.x + nodeBox.width <= canvasBox.x + canvasBox.width - margin &&
    nodeBox.y + nodeBox.height <= canvasBox.y + canvasBox.height - margin
  );
}

async function nodesDoNotOverlap(page, firstText, secondText) {
  const firstBox = await page.locator('.react-flow__node').filter({ hasText: firstText }).first().boundingBox();
  const secondBox = await page.locator('.react-flow__node').filter({ hasText: secondText }).first().boundingBox();
  if (!firstBox || !secondBox) return false;
  return (
    firstBox.x + firstBox.width < secondBox.x ||
    secondBox.x + secondBox.width < firstBox.x ||
    firstBox.y + firstBox.height < secondBox.y ||
    secondBox.y + secondBox.height < firstBox.y
  );
}

async function main() {
  await ensureDir();
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    acceptDownloads: true,
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const screenshots = [];
  const checks = [];
  const exports = [];

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  screenshots.push({ name: '01-login', file: await screenshot(page, '01-login') });

  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('heading', { name: 'Designer réseau Omada' }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  screenshots.push({ name: '02-designer-empty', file: await screenshot(page, '02-designer-empty') });

  checks.push({ label: 'Designer heading visible', ok: await page.getByRole('heading', { name: 'Designer réseau Omada' }).isVisible() });
  checks.push({ label: 'Palette visible', ok: await page.getByText('Palette produits').isVisible() });
  checks.push({ label: 'Canvas React Flow visible', ok: await page.locator('.react-flow').isVisible() });
  checks.push({ label: 'Panneau Calcul PoE visible', ok: await page.getByText('Calcul PoE').isVisible() });
  checks.push({ label: 'Internet affiché comme nuage', ok: await page.locator('svg[aria-label="Internet cloud"]').isVisible().catch(() => false) });
  checks.push({ label: 'Aucun bloc WAN séparé dans une nouvelle topo', ok: (await page.locator('.react-flow__node').filter({ hasText: /^WAN$/ }).count()) === 0 });
  checks.push({ label: 'Bouton Exporter SVG retiré', ok: (await page.getByRole('button', { name: 'Exporter SVG' }).count()) === 0 });

  await page.getByLabel('Famille').click();
  await page.getByRole('option', { name: 'Switches' }).click();
  await page.waitForTimeout(700);
  screenshots.push({ name: '03-switches-palette', file: await screenshot(page, '03-switches-palette') });
  checks.push({ label: 'Référence SG5428XMPP visible dans palette switches', ok: await page.getByText('SG5428XMPP').first().isVisible() });

  await page.getByLabel('Famille').click();
  await page.getByRole('option', { name: 'Tous' }).click();
  await page.waitForTimeout(500);

  for (const reference of ['ER8411', 'SG5428XMPP', 'SG3428X-M2', 'EAP787']) {
    await page.getByLabel('Recherche référence').fill(reference);
    await page.waitForTimeout(500);
    await page.getByText(reference).first().dblclick();
    await page.waitForTimeout(500);
  }
  await page.getByLabel('Recherche référence').fill('');
  await page.waitForTimeout(1200);
  screenshots.push({ name: '04-designer-example', file: await screenshot(page, '04-designer-example') });

  for (const reference of ['ER8411', 'SG5428XMPP', 'SG3428X-M2', 'EAP787']) {
    checks.push({ label: `Noeud ${reference} visible`, ok: await page.getByText(reference).first().isVisible() });
  }
  checks.push({
    label: 'Équipements ajoutés entièrement dans le canvas',
    ok: (await Promise.all(['Internet', 'ER8411', 'SG5428XMPP', 'SG3428X-M2', 'EAP787'].map((text) => isNodeFullyInsideCanvas(page, text)))).every(Boolean),
  });
  checks.push({
    label: 'EAP affiché comme noeud rond custom',
    ok: await page.locator('.react-flow__node-ap').filter({ hasText: 'EAP787' }).isVisible().catch(() => false),
  });

  const [pngDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter PNG transparent' }).click(),
  ]);
  const pngExport = await saveDownload(pngDownload);
  exports.push({ name: 'PNG transparent', ...pngExport });
  checks.push({ label: 'Export PNG transparent déclenche un téléchargement', ok: pngDownload.suggestedFilename().endsWith('.png') });
  checks.push({ label: 'Export PNG transparent non vide', ok: pngExport.size > 20_000 });

  const [jpegDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter JPEG fond blanc' }).click(),
  ]);
  const jpegExport = await saveDownload(jpegDownload);
  exports.push({ name: 'JPEG fond blanc', ...jpegExport });
  checks.push({ label: 'Export JPEG fond blanc déclenche un téléchargement', ok: jpegDownload.suggestedFilename().endsWith('.jpg') });
  checks.push({ label: 'Export JPEG fond blanc non vide', ok: jpegExport.size > 20_000 });

  const [pdfDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Exporter PDF' }).click(),
  ]);
  const pdfExport = await saveDownload(pdfDownload);
  exports.push({ name: 'PDF topologie', ...pdfExport });
  checks.push({ label: 'Export PDF topologie déclenche un téléchargement', ok: pdfDownload.suggestedFilename().endsWith('.pdf') });
  checks.push({ label: 'Export PDF topologie non vide', ok: pdfExport.size > 20_000 });

  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await page.waitForTimeout(500);
  for (const reference of ['ER605', 'SG3428X-M2']) {
    await page.getByLabel('Recherche référence').fill(reference);
    await page.waitForTimeout(500);
    await page.getByText(reference).first().dblclick();
    await page.waitForTimeout(700);
  }
  await page.getByLabel('Recherche référence').fill('');
  await page.waitForTimeout(1200);
  screenshots.push({ name: '05-er605-sg3428xm2-link', file: await screenshot(page, '05-er605-sg3428xm2-link') });
  checks.push({
    label: 'ER605 vers SG3428X-M2 limité automatiquement en Cuivre 1G',
    ok: await page.getByText(/Cuivre 1G.*limité par ER605/).first().isVisible().catch(() => false),
  });

  const lastEdge = page.locator('.react-flow__edge-path').last();
  await lastEdge.click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(700);
  screenshots.push({ name: '06-link-editor', file: await screenshot(page, '06-link-editor') });
  checks.push({
    label: 'Panneau liaison sélectionnée disponible',
    ok: await page.getByLabel('Liaison compatible').isVisible().catch(() => false),
  });
  checks.push({
    label: 'Aucune liaison 10G proposée pour ER605 vers SG3428X-M2',
    ok: !(await page.getByText(/Cuivre 10G|Fibre 10G/).isVisible().catch(() => false)),
  });
  await page.getByLabel('Forcer un type de lien').click();
  await page.getByRole('option', { name: 'Fibre 10G' }).click();
  await page.waitForTimeout(700);
  checks.push({
    label: 'Forçage manuel Fibre 10G possible',
    ok: await page.getByText(/Fibre 10G.*forcé/).first().isVisible().catch(() => false),
  });
  screenshots.push({ name: '07-forced-fiber-link', file: await screenshot(page, '07-forced-fiber-link') });
  checks.push({
    label: 'Bouton suppression liaison visible',
    ok: await page.getByRole('button', { name: 'Supprimer cette liaison' }).isVisible().catch(() => false),
  });

  const edgeCountBeforeDelete = await page.locator('.react-flow__edge-path').count();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(700);
  const edgeCountAfterDelete = await page.locator('.react-flow__edge-path').count();
  checks.push({
    label: 'Touche Suppr supprime la liaison sélectionnée',
    ok: edgeCountAfterDelete === edgeCountBeforeDelete - 1,
  });

  await page.getByRole('button', { name: 'Créer une liaison' }).click();
  await page.locator('.react-flow__node').filter({ hasText: 'ER605' }).click({ force: true });
  await page.waitForTimeout(300);
  await page.locator('.react-flow__node').filter({ hasText: 'SG3428X-M2' }).click({ force: true });
  await page.waitForTimeout(900);
  const edgeCountAfterCreate = await page.locator('.react-flow__edge-path').count();
  screenshots.push({ name: '08-link-delete-create', file: await screenshot(page, '08-link-delete-create') });
  checks.push({
    label: 'Création de liaison par clic source/destination',
    ok: edgeCountAfterCreate === edgeCountBeforeDelete && await page.getByText(/Cuivre 1G.*limité par ER605/).first().isVisible().catch(() => false),
  });

  await page.locator('.react-flow__edge-path').last().click({ force: true }).catch(() => undefined);
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Supprimer cette liaison' }).click();
  await page.waitForTimeout(700);
  const edgeCountAfterButtonDelete = await page.locator('.react-flow__edge-path').count();
  screenshots.push({ name: '09-link-button-delete', file: await screenshot(page, '09-link-button-delete') });
  checks.push({
    label: 'Bouton Supprimer cette liaison supprime le lien sélectionné',
    ok: edgeCountAfterButtonDelete === edgeCountAfterCreate - 1,
  });

  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await page.waitForTimeout(500);
  for (const reference of ['ER8411', 'SG3428X-M2']) {
    await page.getByLabel('Recherche référence').fill(reference);
    await page.waitForTimeout(500);
    await page.getByText(reference).first().dblclick();
    await page.waitForTimeout(700);
  }
  const switchNode = page.locator('.react-flow__node').filter({ hasText: 'SG3428X-M2' });
  const switchBoxBeforeDrag = await switchNode.boundingBox();
  if (switchBoxBeforeDrag) {
    await page.mouse.move(switchBoxBeforeDrag.x + switchBoxBeforeDrag.width / 2, switchBoxBeforeDrag.y + switchBoxBeforeDrag.height / 2);
    await page.mouse.down();
    await page.mouse.move(switchBoxBeforeDrag.x + switchBoxBeforeDrag.width / 2 + 190, switchBoxBeforeDrag.y + switchBoxBeforeDrag.height / 2 - 85, { steps: 12 });
    await page.mouse.up();
  }
  await page.waitForTimeout(800);
  const switchBoxAfterDrag = await switchNode.boundingBox();
  await page.getByLabel('Recherche référence').fill('EAP787');
  await page.waitForTimeout(500);
  await page.getByText('EAP787').first().dblclick();
  await page.waitForTimeout(1000);
  const switchBoxAfterAp = await switchNode.boundingBox();
  const positionKept = Boolean(
    switchBoxAfterDrag &&
      switchBoxAfterAp &&
      Math.abs(switchBoxAfterDrag.x - switchBoxAfterAp.x) < 5 &&
      Math.abs(switchBoxAfterDrag.y - switchBoxAfterAp.y) < 5,
  );
  const apVisibleAfterManualAdd = await isNodeFullyInsideCanvas(page, 'EAP787');
  const apDoesNotOverlapSwitch = await nodesDoNotOverlap(page, 'EAP787', 'SG3428X-M2');
  screenshots.push({ name: '10-manual-position-kept', file: await screenshot(page, '10-manual-position-kept') });
  checks.push({ label: 'Position manuelle du switch conservée après ajout AP', ok: positionKept });
  checks.push({ label: 'AP ajouté visible après position manuelle', ok: apVisibleAfterManualAdd });
  checks.push({ label: 'AP ajouté sans chevaucher le switch manuel', ok: apDoesNotOverlapSwitch });

  await page.locator('.react-flow__node').filter({ hasText: 'EAP787' }).click({ force: true });
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Supprimer cet équipement' }).click();
  await page.waitForTimeout(700);
  checks.push({
    label: 'Suppression produit retire le noeud du plan',
    ok: (await page.locator('.react-flow__node').filter({ hasText: 'EAP787' }).count()) === 0,
  });
  screenshots.push({ name: '11-product-delete', file: await screenshot(page, '11-product-delete') });

  await writeReport(screenshots, checks, exports);
  await browser.close();

  if (checks.some((check) => !check.ok)) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
