import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildTagDocument, buildMachineTag, TAG_TEMPLATES, tagPageSpec } from '../src/components/print/machineTagLayout.ts';

const machines = Array.from({ length: 9 }, (_, index) => ({ id: `m${index}`, code: `CNC-${index}`, name: 'Centro de usinagem', sector: 'Produção', type: 'CNC', status: 'Disponível' }));
const qr = Object.fromEntries(machines.map(m => [m.id, 'data:image/png;base64,test']));

test('todas as combinações preservam máquinas e paginação A4', () => {
  for (const template of TAG_TEMPLATES) {
    for (const orientation of ['portrait', 'landscape']) {
      const html = buildTagDocument(machines, qr, template.id, orientation, 'http://localhost:5173');
      assert.equal((html.match(/<article /g) || []).length, 9);
      const count = Math.ceil(machines.length / tagPageSpec(orientation,template.id).perPage);
      assert.equal((html.match(/<section class="sheet"[ >]/g) || []).length, count);
      assert.ok(html.includes(`Folha ${count}/${count}`));
      assert.ok(html.includes(`class="${orientation} `));
    }
  }
});

test('prévia individual usa exatamente o mesmo conteúdo da impressão', () => {
  const tag = buildMachineTag(machines[0], qr.m0, 'safety', 'http://localhost:5173/logo-mandre.png');
  assert.ok(buildTagDocument(machines, qr, 'safety', 'portrait', 'http://localhost:5173', true).includes(tag));
  assert.ok(buildTagDocument(machines, qr, 'safety', 'portrait', 'http://localhost:5173').includes(tag));
});

test('campos livres não podem injetar HTML na impressão ou prévia', () => {
  const tag = buildMachineTag({ ...machines[0], code: '<script>"x"</script>', name: 'A & B < C' }, 'qr', 'dark', '/logo.png');
  assert.ok(!tag.includes('<script>'));
  assert.ok(tag.includes('A &amp; B &lt; C'));
  assert.ok(tag.includes('&quot;x&quot;'));
});

test('prévia da segunda folha conserva a numeração do lote', () => {
  const html = buildTagDocument(machines.slice(6), qr, 'classic', 'portrait', 'http://localhost:5173', false, { page: 2, total: 2 });
  assert.ok(html.includes('Folha 2/2'));
  assert.equal((html.match(/<article /g) || []).length, 3);
});

test('trocar orientação mantém as dimensões da etiqueta ao girar', () => {
  const vertical = tagPageSpec('portrait');
  const horizontal = tagPageSpec('landscape');
  assert.equal(vertical.width, horizontal.height);
  assert.equal(vertical.height, horizontal.width);
  assert.equal(vertical.perPage, 6);
  assert.equal(horizontal.perPage, 8);
});

test('os seis modelos aprovados mantêm artes e logos portáteis disponíveis', () => {
  const references = TAG_TEMPLATES.filter(t => t.id.startsWith('ref-'));
  assert.equal(references.length,6);
  assert.equal(TAG_TEMPLATES.filter(t => !t.id.startsWith('ref-')).length,4);
  for(const template of references) {
    const n=template.id.slice(4);
    assert.ok(existsSync(new URL(`../public/machine-tags/reference-${n}.svg`,import.meta.url)));
    assert.ok(existsSync(new URL(`../public/machine-tags/reference-${n}-portrait.svg`,import.meta.url)));
    const tag=buildMachineTag({...machines[0],code:'RECURSO-99'},'data:image/png;base64,qr-real',template.id,'http://localhost:5173/logo-mandre.png','landscape');
    assert.ok(tag.includes('RECURSO-99'));
    assert.ok(tag.includes('data:image/png;base64,qr-real'));
    assert.ok(!tag.includes('>CNC-01<'));
  }
  for(const name of ['brand-horizontal.svg','brand-white.svg','brand-vertical.svg','brand-stacked.svg']) {
    const svg=readFileSync(new URL(`../public/machine-tags/${name}`,import.meta.url),'utf8');
    assert.ok(svg.includes('data:image/png;base64,'));
    assert.ok(!svg.includes('href="http'));
  }
});

test('lotes grandes são paginados com a capacidade de cada composição', () => {
  const batch=Array.from({length:25},(_,i)=>({...machines[0],id:`batch${i}`,code:`MAQ-${i}`}));
  const images=Object.fromEntries(batch.map(m=>[m.id,'qr']));
  for(const template of TAG_TEMPLATES.filter(t=>t.id.startsWith('ref-'))) {
    for(const orientation of ['portrait','landscape']) {
      const html=buildTagDocument(batch,images,template.id,orientation,'http://localhost:5173');
      assert.equal((html.match(/<article /g)||[]).length,25);
      assert.equal((html.match(/<section class="sheet"[ >]/g)||[]).length,orientation==='portrait'?5:3);
      const spec=tagPageSpec(orientation,template.id);
      assert.ok((spec.width+4)*spec.columns + (spec.columns-1)*6 <=194);
      const rows=Math.ceil(spec.perPage/spec.columns);
      assert.ok(rows*(spec.height+4)+(rows-1)*6 <=265);
    }
  }
});
