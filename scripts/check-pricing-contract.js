const fs = require('fs');
const path = require('path');

// Extracted verbatim from check-site.js; called with the public directory.
module.exports = function checkPricingContract(publicDir) {
// Pricing contract: public copy, runtime data and generated English must agree.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const ruDependency = 'Итоговая стоимость зависит от выбранных моделей, объёма текстовых и голосовых обращений, числа каналов и интеграций.';
const enDependency = 'The final cost depends on the selected models, the volume of text and voice interactions, the number of channels, and integrations.';
const ruSupport = 'от 24 900 ₽/мес';
const enSupport = 'from $300 / €260 per month';
const pricingSource = fs.readFileSync(path.join(publicDir, '..', 'assets/pricing-data.js'), 'utf8');
assert.equal(pricingSource, fs.readFileSync(path.join(publicDir, 'assets/pricing-data.js'), 'utf8'), 'source/public pricing data parity');
const prices = vm.runInNewContext(pricingSource + '\nARCHAI_PUBLIC_PRICING;', { document: { querySelectorAll: () => [] } });
for (const [key, value] of Object.entries(prices)) {
  if (value.support) assert.equal(value.support, key === 'personal' ? 'По желанию — от 3 000 ₽/мес' : key === 'expanded' ? 'По запросу — от 7 000 ₽/мес' : ruSupport, key);
}
assert.equal(prices.realtime.usage, '25 ₽/мин');
assert.equal(prices.phone.usage, '25 ₽/мин');
for (const file of ['pricing.html', 'public/pricing.html']) {
  const html = fs.readFileSync(path.join(publicDir, '..', file), 'utf8');
  assert.ok(html.includes(ruDependency), file + ': cost dependency');
  assert.ok(html.includes('Для нового управляемого бизнес-продукта от 50 000 ₽ сопровождение — от 24 900 ₽/мес.'));
  assert.ok(html.includes('Сопровождение подключается по запросу: размещение на нашем сервере, обслуживание, обновления и устранение неполадок. Объём работ согласуем под вашу задачу. Модели/API, подписки и платные сервисы оплачиваются отдельно по выбранной конфигурации.'), file + ': on-request hosting, maintenance and agreed support scope');
  assert.ok(html.includes('В бизнес-сопровождение от 24 900 ₽/мес'), file + ': business API/TTS scope');
  for (const match of html.matchAll(/data-price-key="([^.]+)\.([^"]+)"[^>]*>([^<]*)</g)) {
    assert.equal(match[3], prices[match[1]][match[2]], file + ': ' + match[1] + '.' + match[2]);
  }
}
function checkEnglishPricing(html) {
  for (const expected of ['Optional — from RUB 3,000 per month', 'On request — from RUB 7,000 per month', 'Support is available on request: hosting on our server, maintenance, updates and troubleshooting. We agree the scope of work to suit your task. Models/API, subscriptions and paid services are paid separately according to the selected configuration.', 'business support', enSupport, enDependency, 'For a new managed business product starting at $600 / €520, ongoing support starts from $300 / €260 per month.', 'external CRM and integrations with business systems', '$0.30 / €0.26 per minute']) assert.ok(html.includes(expected), 'English pricing missing: ' + expected);
  assert.ok(!/always|CRM\/1[СC]|from \$0\.30|₽/.test(html), 'English pricing contains retired or incorrect wording');
}
const enPricing = fs.readFileSync(path.join(publicDir, 'en/pricing.html'), 'utf8');
checkEnglishPricing(enPricing);
for (const file of ['pricing.html', 'en/pricing.html', 'companion.html', 'en/companion.html']) {
  const html = fs.readFileSync(path.join(publicDir, file), 'utf8');
  assert.ok(!/Полная передача|Full handover|Private.Handover|AI Team \+ Digital Office Start|AI-команда \+ Цифровой офис Start/.test(html), file + ': retired handover or Office sale');
  assert.ok(html.includes('delivery-license-note'), file + ': individual license note');
}
for (const file of ['pricing.html', 'digital-office.html', 'index.html', 'partner.html', 'en/pricing.html', 'en/digital-office.html', 'en/index.html', 'en/partner.html']) {
  const html = fs.readFileSync(path.join(publicDir, file), 'utf8');
  const en = file.startsWith('en/');
  assert.ok(html.includes(en ? 'agreed individually' : 'индивидуально') && html.includes(en ? 'on request' : 'по заявке'), file + ': Digital Office on request status');
  assert.ok(!/готовится к запуску по подписке|being prepared for launch as a subscription service|Digital Office subscription service|Цифровой офис — готовится/.test(html), file + ': retired future Office subscription wording');
  assert.ok(/href="(?:index\.html)?#vik-chat"|href="request\.html"|href="digital-office\.html"/.test(html), file + ': real Office request CTA');
}
assert.ok(!('office' in prices) && !('exampleOffice' in prices), 'retired Office setup prices');

const solutions = enPricing.split('Ready-made solutions for larger projects')[1].split('</tbody>')[0];
const supportCells = [...solutions.matchAll(/<tr><td>[^<]*<\/td><td>[^<]*<\/td><td>([^<]*)<\/td>/g)];
assert.equal(supportCells.length, 5);
for (const match of supportCells) assert.equal(match[1], enSupport);
// Exercise only the pricing block: the legacy full-site generator also writes unrelated pages.
const generator = fs.readFileSync(path.join(__dirname, 'generate-english.js'), 'utf8');
const pricingBlock = generator.slice(generator.indexOf('const priceRows = ['), generator.indexOf('\nfor (const [key,title,desc,heading,text]'));
let generatedPricing = '';
vm.runInNewContext(pricingBlock, {
  fs: { writeFileSync: (_file, html) => { generatedPricing = html; } }, path, enDir: '.',
  page: (...parts) => parts.join(''), hero: (...parts) => parts.join(''),
  section: (...parts) => parts.join(''), cards: (rows) => rows.flat().join(''),
});
checkEnglishPricing(generatedPricing);
function checkPublicPricing(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) checkPublicPricing(file);
    else if (entry.isFile()) {
      const text = fs.readFileSync(file).toString('utf8');
      assert.ok(!/19\s?900|всегда\s+24 900|always\s+\$300|CRM\/1[СC]|(?:от|from)\s+(?:25 ₽\/мин|\$0\.30 \/ €0\.26 per minute)|(?:от|from)\s+0 ₽/.test(text), file + ': retired price, CRM promise or prefixed fixed usage rate');
    }
  }
}
checkPublicPricing(publicDir);
};
