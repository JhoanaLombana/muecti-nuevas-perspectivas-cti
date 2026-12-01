const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('http://127.0.0.1:8765', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => DATA.unidades.filter(u => u.modulo === 4).length === 8);
  assert.equal(await page.locator('#selModulo option').count(), 4);
  assert.equal(await page.evaluate(() => DATA.unidades.filter(u => u.modulo === 3).length), 4);
  assert.equal(await page.evaluate(() => DATA.unidades.filter(u => !u.modulo).length), 6);
  const records = await page.evaluate(() => DATA.unidades.map((u, index) => ({ index, number: u.numero, module: u.modulo || 2 })));
  const checked = [];
  for (const record of records.filter(r => r.module === 4 || r.number === 1 || r.number === 8)) {
    await page.selectOption('#selModulo', String(record.module));
    await page.selectOption('#selUnidad', String(record.index));
    await page.waitForFunction(number => {
      const audio = document.getElementById('mainAudio');
      return audio.dataset.unidadLectura === String(number) && audio.readyState >= 1 && Number.isFinite(audio.duration);
    }, record.number, { timeout: 120000 });
    console.log('Checking reading ' + record.number);
    const result = await page.evaluate(async () => {
      const audio = document.getElementById('mainAudio');
      const u = DATA.unidades[unidadActualIdx];
      const pdf = await fetch(u.archivo_pdf);
      if (!pdf.ok) throw new Error('Missing PDF ' + u.archivo_pdf);
      const sample = await pdf.arrayBuffer();
      if (new TextDecoder().decode(sample.slice(0, 5)) !== '%PDF-') throw new Error('Invalid PDF');
      const script = await fetch(u.archivo_guion);
      if (!script.ok || !(await script.text()).length) throw new Error('Missing transcript');
      for (const ratio of [0.05, 0.5, 0.9]) {
        const p = u.parrafos[Math.floor((u.parrafos.length - 1) * ratio)];
        irAParrafo(p.indice, false);
        const expected = obtenerTiempoEfectivoParrafo(u, p.indice);
        const deadline = Date.now() + 12000;
        while ((audio.seeking || Math.abs(audio.currentTime - expected) > 1) && Date.now() < deadline) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
        if (audio.seeking || Math.abs(audio.currentTime - expected) > 1) {
          throw new Error(`Reading ${u.numero}, paragraph ${p.indice}: seek at ${audio.currentTime}, expected ${expected}, duration ${audio.duration}`);
        }
      }
      const beforePlayback = audio.currentTime;
      await audio.play();
      await new Promise(resolve => setTimeout(resolve, 500));
      if (audio.currentTime <= beforePlayback) throw new Error('Playback did not advance for reading ' + u.numero);
      audio.pause();
      guardarProgresoLectura(true);
      return { number: u.numero, duration: audio.duration, paragraphs: u.parrafos.length, saved: progresoLectura.posiciones[u.numero] };
    });
    assert.ok(result.duration > 1);
    checked.push(result);
  }
  const last = checked.at(-1);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(number => {
    const audio = document.getElementById('mainAudio');
    return audio.dataset.unidadLectura === String(number) && audio.readyState >= 1 && !restauracionLecturaPendiente;
  }, last.number, { timeout: 120000 });
  assert.ok(Math.abs(await page.evaluate(() => document.getElementById('mainAudio').currentTime) - last.saved) < 1);
  await page.selectOption('#selModulo', '4');
  assert.equal(await page.locator('#selUnidad option').count(), 8);
  await page.evaluate(() => { renderBiblioteca(); prepararColaCaminata(); renderEvaluacionesUnidad(); renderCalendarioYRepasos(); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'modulo4-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
  fs.writeFileSync('modulo4-verificacion.json', JSON.stringify({ checked, progressRestored: true, modules: 4, errors }, null, 2));
  console.log(JSON.stringify({ checked: checked.length, progressRestored: true, errors }));
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });