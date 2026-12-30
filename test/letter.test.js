import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { makeRequest, papers, waxes } from '../docs/letters.js';

const fields = {
  name:'  Аня   ', occasion:'День рождения', quantity:12, details:'Без лент & с открыткой 🤍',
  size:'Свой формат', dimensions:'12 × 14 см'
};
test('Every stationery combination produces a usable Russian brief',() => {
  for (const [paper, sample] of Object.entries(papers)) {
    assert(sample.body.length >= 2 && sample.greeting && sample.signature);
    for (const wax of Object.keys(waxes)) {
      for (const cord of [true,false]) for (const flower of [true,false]) {
        const message = makeRequest({...fields,paper,wax,cord,flower});
        for (const line of ['зовут Аня.',sample.name,waxes[wax],fields.details,fields.dimensions,'12 шт.']) {
          assert(message.includes(line),line);
        }
        assert.equal(message.includes('золотая нить'),cord);
        assert.equal(message.includes('сухоцвет'),flower);
        assert(!message.includes('undefined'));
      }
    }
  }
});
test('Blank wishes and inactive custom dimensions never get shared', () => {
  const size = 'Подобрать с мастером';
  const text = makeRequest({...fields,paper:'pearl',wax:'none',size,details:'   '});
  assert(text.includes(size));
  assert(!text.includes(fields.dimensions));
  assert(!text.includes('Пожелания'));
});
test('All local file references exist in the distributable',() => {
  for (const file of ['index.html','styles.css','atelier.css','bench.css','phone.css','bench.js','script.js','motion.js']) {
    const source = readFileSync(new URL('../docs/'+file,import.meta.url),'utf8');
    const paths = [...source.matchAll(/(?:href="|src="|url\(["']?| from ')(?!https:|#)([^"'\)\s#]+)/g)];
    for (const [,path] of paths) {
      assert(existsSync(new URL('../docs/'+path.split('?')[0],import.meta.url)),file + ' misses ' + path);
    }
  }
});
