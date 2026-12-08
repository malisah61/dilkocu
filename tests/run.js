#!/usr/bin/env node
/*
 * Dil Koçu testleri — bağımlılık yok:  node tests/run.js
 *  1. FSRS-5 matematiği ve zamanlama mantığı
 *  2. Metin karşılaştırma (kısaltmalar, rakamlar, hizalama)
 *  3. İçerik bütünlüğü: benzersiz kimlikler, "hi" cümlede geçiyor mu,
 *     i+1 kuralı (yeni kelimelerin hepsi hedef parçada mı), sözlük kapsaması
 */
'use strict';

var path = require('path');
var ROOT = path.join(__dirname, '..');
var F = require(path.join(ROOT, 'js/fsrs.js'));
var T = require(path.join(ROOT, 'js/text.js'));
var Store = require(path.join(ROOT, 'js/store.js'));
var pack = require(path.join(ROOT, 'data/en.js'));
var gloss = require(path.join(ROOT, 'data/en-sozluk.js'));

var passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; }
  else { failed++; console.log('  ✗ ' + msg); }
}
function near(a, b, eps, msg) { ok(Math.abs(a - b) <= (eps || 1e-6), msg + ' (beklenen ' + b + ', gelen ' + a + ')'); }
function section(name) { console.log('• ' + name); }

var NOFUZZ = { fuzz: false };
var DAY = F.DAY, MIN = F.MINUTE;
var T0 = Date.UTC(2026, 0, 5, 9, 0, 0); // sabit bir sabah

// ───────────────────────── 1. FSRS ─────────────────────────
section('FSRS-5');
near(F.FACTOR, 19 / 81, 1e-12, 'FACTOR = 19/81');
near(F.retrievability(10, 10), 0.9, 1e-12, 'R(t=S) = %90');
ok(F.retrievability(0, 5) === 1, 'R(0) = 1');
ok(F.intervalDays(10, 0.9) === 10, 'hedef %90 iken aralık = S');
ok(F.intervalDays(10, 0.95) < 10 && F.intervalDays(10, 0.8) > 10, 'hedef yükselince aralık kısalır');
near(F.initDifficulty(1), 7.1949, 1e-9, 'D0(Tekrar) = w4');
near(F.initDifficulty(4), 7.1949 - Math.exp(0.5345 * 3) + 1, 1e-9, 'D0(Kolay)');
ok(F.initDifficulty(1) > F.initDifficulty(3) && F.initDifficulty(3) > F.initDifficulty(4), 'D0 sıralaması');

// Yeni kart → İyi → İyi (aynı gün) → mezun
var c = F.newCard('x');
var c1 = F.review(c, 3, T0, NOFUZZ);
ok(c1.state === 'learning' && c1.step === 1, 'yeni+İyi → öğrenme adımı 2');
ok(c1.due - T0 === 10 * MIN, 'ikinci adım 10 dk sonra');
near(c1.S, 3.173, 1e-9, 'S0(İyi) = w2');
var c2 = F.review(c1, 3, T0 + 10 * MIN, NOFUZZ);
ok(c2.state === 'review', 'son adımda İyi → tekrar durumuna geçer');
near(c2.S, 3.173 * Math.exp(0.51655 * (0 + 0.6621)), 1e-9, 'aynı gün kısa vadeli kalıcılık');
ok(c2.ivl === Math.round(c2.S), 'mezuniyet aralığı = round(S)');
ok(F.dayIndex(c2.due) === F.dayIndex(T0) + c2.ivl, 'vade, gün başlangıcına (04:00) hizalı');
ok(c2.reps === 2, 'tekrar sayısı');

// Yeni kart → Kolay → doğrudan tekrar
var e1 = F.review(F.newCard('e'), 4, T0, NOFUZZ);
ok(e1.state === 'review' && e1.ivl === 16, 'yeni+Kolay → 16 gün');

// Yeni kart → Tekrar → 1 dk
var a1 = F.review(F.newCard('a'), 1, T0, NOFUZZ);
ok(a1.state === 'learning' && a1.step === 0 && a1.due - T0 === MIN, 'yeni+Tekrar → 1 dk sonra');
var h1 = F.review(F.newCard('h'), 2, T0, NOFUZZ);
ok(h1.due - T0 === 5.5 * MIN, 'yeni+Zor → adımların ortalaması (5,5 dk)');

// Tekrar durumunda hatırlama: kalıcılık formülü ve eski D kullanımı
var reviewDay = T0 + c2.ivl * DAY;
var r3 = F.review(c2, 3, reviewDay, NOFUZZ);
var elapsed = F.dayIndex(reviewDay) - F.dayIndex(c2.last);
var R = F.retrievability(elapsed, c2.S);
near(r3.S, F.recallStability(c2.D, c2.S, R, 3), 1e-9, 'hatırlamada S formülü (eski D ile)');
near(r3.D, F.nextDifficulty(c2.D, 3), 1e-9, 'D güncellemesi');
ok(r3.S > c2.S, 'başarılı tekrar kalıcılığı artırır');
ok(r3.spacedOk === 1, 'aralıklı başarı sayacı');

// Unutma
var f3 = F.review(c2, 1, reviewDay, NOFUZZ);
ok(f3.state === 'relearning' && f3.lapses === 1, 'tekrarda Tekrar → yeniden öğrenme');
ok(f3.S < c2.S, 'unutunca kalıcılık düşer');
ok(f3.due - reviewDay === 10 * MIN, 'yeniden öğrenme adımı 10 dk');
var f4 = F.review(f3, 3, reviewDay + 10 * MIN, NOFUZZ);
ok(f4.state === 'review' && f4.ivl >= 1, 'yeniden öğrenmeden mezuniyet');

// Önizleme sıralaması
var pv = F.preview(c2, reviewDay, {});
ok(pv[2].ivl <= pv[3].ivl && pv[3].ivl < pv[4].ivl, 'Zor ≤ İyi < Kolay');
ok(pv[1].state === 'relearning', 'önizlemede Tekrar → yeniden öğrenme');

// Fuzz sınırları
var rngLo = function () { return 0; }, rngHi = function () { return 0.999999; };
ok(F.fuzzInterval(2, 36500, rngLo) === 2, '2,5 günden kısa aralıklar bulanıklaşmaz');
var lo = F.fuzzInterval(30, 36500, rngLo), hi = F.fuzzInterval(30, 36500, rngHi);
ok(lo >= 26 && lo <= 30 && hi >= 30 && hi <= 34 && lo < hi, 'fuzz 30 gün için makul aralıkta (' + lo + '–' + hi + ')');

// Uzun dönem simülasyonu: hep İyi → aralıklar büyür, yine de tavanı aşmaz
var sim = F.review(F.newCard('s'), 3, T0, NOFUZZ);
sim = F.review(sim, 3, T0 + 10 * MIN, NOFUZZ);
var t = T0, prevIvl = 0, grows = true;
for (var i = 0; i < 8; i++) {
  t = sim.due + 2 * 3600 * 1000;
  sim = F.review(sim, 3, t, NOFUZZ);
  if (sim.ivl < prevIvl) grows = false;
  prevIvl = sim.ivl;
}
ok(grows && sim.ivl > 100, 'hep İyi ile aralıklar büyür (son: ' + sim.ivl + ' gün)');

// ───────────────────────── 2. Metin ─────────────────────────
section('Metin karşılaştırma');
ok(JSON.stringify(T.compareTokens("I'm fine.")) === '["i","am","fine"]', "I'm → i am");
ok(T.sameText('I am tired', "I'm tired."), 'kısaltma eşdeğerliği');
ok(T.sameText("Don't run!", 'do not run'), "don't = do not");
ok(T.sameText('I get up at seven.', 'i get up at 7'), 'rakam → yazı');
ok(T.sameText('Twenty-four hours', '24 hours'), 'tireli sayı');
ok(T.sameText('I’m happy', "I'm happy"), 'kıvrık kesme işareti');
ok(!T.sameText('I like tea', 'I like coffee'), 'farklı cümle eşit değil');
var cmp = T.compare('I want to go home.', 'i want go home');
ok(!cmp.exact && cmp.score > 0.7 && cmp.score < 1, 'eksik kelimede kısmi puan');
ok(cmp.words.length === 5 && cmp.words[2].w === 'to' && cmp.words[2].ok === false, 'eksik kelime işaretlenir');
ok(T.compare("I'm Ali.", 'I am Ali').exact, 'tam eşleşme');
var best = T.bestOf('Can you help me?', ['can you hear me', 'can you help me']);
ok(best && best.exact && best.said === 'can you help me', 'en iyi tanıma alternatifi seçilir');
ok(T.glossKey('“Hello,”') === 'hello' && T.glossKey("I'm") === "i'm", 'sözlük anahtarı');
ok(T.tilesOf("I'm from Istanbul.", function (w) { return /^[A-Z]/.test(w) && w !== 'From'; }).join('|') === "I'm|from|Istanbul", 'kelime dizme parçaları');
ok(T.miniMarkdown('**a** <b>') === '<b>a</b> &lt;b&gt;', 'not biçimlendirici HTML kaçışı yapar');

// ───────────────────────── 3. Kayıt ─────────────────────────
section('Kayıt');
ok(Store.prevDayKey('2026-03-01') === '2026-02-28', 'önceki gün (ay geçişi)');
ok(Store.prevDayKey('2026-01-01') === '2025-12-31', 'önceki gün (yıl geçişi)');
var mig = Store.migrate({ settings: { newPerDay: 12 }, cards: { a: 1 } });
ok(mig.settings.newPerDay === 12 && mig.settings.retention === 0.9 && mig.cards.a === 1 && Array.isArray(mig.custom), 'eski kayıt yükseltmesi');
var exp = Store.importJSON(Store.exportJSON(Store.defaultState()));
ok(exp.settings && exp.cards, 'yedek → geri yükle');
var threw = false;
try { Store.importJSON('{"foo":1}'); } catch (e) { threw = true; }
ok(threw, 'geçersiz yedek reddedilir');

// ───────────────────────── 4. İçerik ─────────────────────────
section('İçerik (' + pack.units.length + ' ünite)');
var ids = {}, dup = [];
var names = {};
pack.names.forEach(function (n) { names[n.toLowerCase()] = true; });
var known = {};
var sentenceCount = 0, violations = 0, missing = {};

function checkGloss(str, where) {
  T.keysOf(str).forEach(function (k) {
    if (!gloss[k]) missing[k] = where;
  });
}

pack.units.forEach(function (u) {
  if (ids[u.id]) dup.push(u.id);
  ids[u.id] = true;
  ok(u.title && u.frame && u.goal && u.note && u.note.title && u.note.body, u.id + ': başlık/kalıp/hedef/not dolu');
  ok(u.scene && u.scene.lines && u.scene.lines.length >= 6, u.id + ': sahne en az 6 satır');
  u.scene.lines.forEach(function (l, i) {
    ok(l.who && l.en && l.tr, u.id + ' sahne satırı ' + (i + 1) + ' eksiksiz');
    checkGloss(l.en, u.id + ' sahne');
  });
  ok(u.sentences.length >= 8, u.id + ': en az 8 cümle');
  u.sentences.forEach(function (s) {
    sentenceCount++;
    if (ids[s.id]) dup.push(s.id);
    ids[s.id] = true;
    ok(s.en && s.tr && s.hi && s.emoji, s.id + ': alanlar dolu');
    ok(s.en.indexOf(s.hi) >= 0, s.id + ': hedef parça cümlede birebir geçiyor ("' + s.hi + '")');
    checkGloss(s.en, s.id);
    var hiKeys = {};
    T.keysOf(s.hi).forEach(function (k) { hiKeys[k] = true; });
    var outside = T.keysOf(s.en).filter(function (k) { return !known[k] && !names[k] && !hiKeys[k]; });
    if (outside.length) { violations++; console.log('  ✗ i+1: ' + s.id + ' "' + s.en + '" → hedef dışında yeni: ' + outside.join(', ')); }
    T.keysOf(s.en).forEach(function (k) { known[k] = true; });
  });
});
ok(!dup.length, 'kimlikler benzersiz' + (dup.length ? ' (tekrar: ' + dup.join(', ') + ')' : ''));
ok(violations === 0, 'i+1 kuralı: her cümlede yeni kelimeler yalnızca hedef parçada');
var missingKeys = Object.keys(missing);
ok(missingKeys.length === 0, 'sözlük tüm kelimeleri kapsıyor' + (missingKeys.length ? ' — eksik: ' + missingKeys.join(', ') : ''));
console.log('  ' + sentenceCount + ' cümle, ' + Object.keys(known).length + ' farklı kelime, sözlükte ' + Object.keys(gloss).length + ' kayıt');

console.log('\n' + (failed ? '✗ ' + failed + ' başarısız, ' : '✓ ') + passed + ' kontrol geçti');
process.exit(failed ? 1 : 0);
