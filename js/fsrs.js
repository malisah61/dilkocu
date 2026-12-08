/*
 * Dil Koçu — FSRS-5 aralıklı tekrar zamanlayıcısı
 *
 * FSRS (Free Spaced Repetition Scheduler), Anki'nin 23.10 sürümünden beri kullandığı açık kaynak algoritmadır.
 * Hafızayı üç sayıyla modeller:
 *   S (stability / kalıcılık): hatırlama olasılığının %90'a düştüğü gün sayısı
 *   D (difficulty / zorluk): 1–10 arası; kartın ne kadar zor pekiştiği
 *   R (retrievability / hatırlanabilirlik): şu anki hatırlama olasılığı
 * Tekrar, R hedef hatırlama oranına (varsayılan %90) düştüğünde planlanır.
 *
 * Formüller ve varsayılan parametreler: open-spaced-repetition/fsrs4anki wiki, "The Algorithm" (FSRS-5).
 * Öğrenme adımları ve "fuzz" davranışı py-fsrs ile aynıdır.
 */
(function (root) {
  'use strict';

  var W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
    1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var DECAY = -0.5;
  var FACTOR = Math.pow(0.9, 1 / DECAY) - 1; // = 19/81
  var MINUTE = 60 * 1000;
  var DAY = 24 * 60 * MINUTE;
  var S_MIN = 0.01;
  var ROLLOVER_HOUR = 4; // gün 04:00'te döner (gece nöbeti/geç saat çalışmaları için)

  var AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;

  var DEFAULTS = {
    retention: 0.9,
    learningSteps: [1, 10],   // dakika
    relearningSteps: [10],    // dakika
    maxInterval: 36500,       // gün
    fuzz: true,
    rng: Math.random
  };

  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }

  function retrievability(elapsedDays, S) {
    if (!(S > 0)) return 0;
    return Math.pow(1 + FACTOR * Math.max(0, elapsedDays) / S, DECAY);
  }

  function initStability(g) { return Math.max(W[g - 1], S_MIN); }

  function initDifficulty(g) { return clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10); }

  function nextDifficulty(D, g) {
    var delta = -W[6] * (g - 3);
    var damped = D + delta * (10 - D) / 9;            // doğrusal sönümleme
    var reverted = W[7] * initDifficulty(EASY) + (1 - W[7]) * damped; // ortalamaya dönüş
    return clamp(reverted, 1, 10);
  }

  function recallStability(D, S, R, g) {
    var hard = g === HARD ? W[15] : 1;
    var easy = g === EASY ? W[16] : 1;
    return S * (1 + Math.exp(W[8]) * (11 - D) * Math.pow(S, -W[9]) * (Math.exp((1 - R) * W[10]) - 1) * hard * easy);
  }

  function forgetStability(D, S, R) {
    var longTerm = W[11] * Math.pow(D, -W[12]) * (Math.pow(S + 1, W[13]) - 1) * Math.exp((1 - R) * W[14]);
    var shortTerm = S / Math.exp(W[17] * W[18]);
    return Math.min(longTerm, shortTerm);
  }

  function shortTermStability(S, g) {
    return S * Math.exp(W[17] * (g - 3 + W[18]));
  }

  /** Hedef hatırlama oranına göre gün cinsinden aralık (yuvarlanmış, 1..max). */
  function intervalDays(S, retention, maxInterval) {
    var r = retention || 0.9;
    var ivl = (S / FACTOR) * (Math.pow(r, 1 / DECAY) - 1);
    return clamp(Math.round(ivl), 1, maxInterval || 36500);
  }

  var FUZZ_RANGES = [
    { start: 2.5, end: 7, factor: 0.15 },
    { start: 7, end: 20, factor: 0.1 },
    { start: 20, end: Infinity, factor: 0.05 }
  ];

  function fuzzInterval(days, maxInterval, rng) {
    if (days < 2.5) return days;
    var delta = 1;
    FUZZ_RANGES.forEach(function (f) {
      delta += f.factor * Math.max(Math.min(days, f.end) - f.start, 0);
    });
    var lo = Math.max(2, Math.round(days - delta));
    var hi = Math.min(Math.round(days + delta), maxInterval);
    lo = Math.min(lo, hi);
    return Math.min(Math.round(rng() * (hi - lo + 1) + lo - 0.5), maxInterval);
  }

  /* — Gün hesabı: yerel saatle 04:00'te başlayan "çalışma günü" — */
  function localMs(ts) { return ts - new Date(ts).getTimezoneOffset() * MINUTE; }
  function dayIndex(ts) { return Math.floor((localMs(ts) - ROLLOVER_HOUR * 60 * MINUTE) / DAY); }
  function dayStart(index) {
    // index gününün 04:00 yerel saatini UTC zaman damgasına çevir
    var approx = index * DAY + ROLLOVER_HOUR * 60 * MINUTE;
    var off = new Date(approx).getTimezoneOffset() * MINUTE;
    return approx + off;
  }

  function newCard(id, extra) {
    var c = { id: id, state: 'new', step: 0, S: 0, D: 0, due: 0, last: 0, reps: 0, lapses: 0, spacedOk: 0 };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) c[k] = extra[k];
    return c;
  }

  function options(opts) {
    var o = {};
    for (var k in DEFAULTS) o[k] = DEFAULTS[k];
    if (opts) for (var j in opts) if (opts[j] !== undefined) o[j] = opts[j];
    return o;
  }

  /**
   * Bir kartı derecelendirir ve YENİ bir kart nesnesi döndürür (girdi değişmez).
   * g: 1=Tekrar, 2=Zor, 3=İyi, 4=Kolay · now: ms zaman damgası
   */
  function review(card, g, now, opts) {
    var o = options(opts);
    var c = {};
    for (var k in card) c[k] = card[k];
    var learnMs = o.learningSteps.map(function (m) { return m * MINUTE; });
    var relearnMs = o.relearningSteps.map(function (m) { return m * MINUTE; });

    var hadMemory = c.state !== 'new';
    var elapsedDays = hadMemory && c.last ? Math.max(0, dayIndex(now) - dayIndex(c.last)) : 0;
    var sameDay = hadMemory && elapsedDays === 0;
    var R = hadMemory ? retrievability(elapsedDays, c.S) : 1;
    c.lastR = hadMemory ? R : null;
    c.lastElapsed = elapsedDays;

    // 1) Hafıza durumunu güncelle
    if (!hadMemory) {
      c.S = initStability(g);
      c.D = initDifficulty(g);
      c.state = 'learning';
      c.step = 0;
    } else {
      if (sameDay) c.S = shortTermStability(c.S, g);
      else if (g === AGAIN) c.S = forgetStability(c.D, c.S, R);
      else c.S = recallStability(c.D, c.S, R, g);
      c.S = Math.max(c.S, S_MIN);
      c.D = nextDifficulty(c.D, g);
    }

    // 2) Bir sonraki zamanı belirle
    var waitMs = null, ivlDays = null;

    function graduate() {
      c.state = 'review';
      c.step = 0;
      ivlDays = intervalDays(c.S, o.retention, o.maxInterval);
    }

    function stepLogic(steps) {
      if (!steps.length || (c.step >= steps.length && g > AGAIN)) { graduate(); return; }
      if (g === AGAIN) { c.step = 0; waitMs = steps[0]; }
      else if (g === HARD) {
        if (c.step === 0 && steps.length === 1) waitMs = steps[0] * 1.5;
        else if (c.step === 0 && steps.length >= 2) waitMs = (steps[0] + steps[1]) / 2;
        else waitMs = steps[c.step];
      } else if (g === GOOD) {
        if (c.step + 1 >= steps.length) graduate();
        else { c.step += 1; waitMs = steps[c.step]; }
      } else graduate();
    }

    if (c.state === 'learning') stepLogic(learnMs);
    else if (c.state === 'relearning') stepLogic(relearnMs);
    else { // review
      if (g === AGAIN) {
        c.lapses = (c.lapses || 0) + 1;
        if (relearnMs.length) { c.state = 'relearning'; c.step = 0; waitMs = relearnMs[0]; }
        else ivlDays = intervalDays(c.S, o.retention, o.maxInterval);
      } else {
        if (elapsedDays >= 1) c.spacedOk = (c.spacedOk || 0) + 1;
        ivlDays = intervalDays(c.S, o.retention, o.maxInterval);
      }
    }

    if (ivlDays !== null) {
      if (o.fuzz) ivlDays = fuzzInterval(ivlDays, o.maxInterval, o.rng);
      c.ivl = ivlDays;
      c.due = dayStart(dayIndex(now) + ivlDays);
    } else {
      c.ivl = 0;
      c.due = now + waitMs;
    }
    c.reps = (c.reps || 0) + 1;
    c.last = now;
    return c;
  }

  /** Dört düğmenin her biri için sonraki aralığı (fuzz olmadan) önizler. */
  function preview(card, now, opts) {
    var o = options(opts);
    o.fuzz = false;
    var out = {};
    [AGAIN, HARD, GOOD, EASY].forEach(function (g) {
      var c = review(card, g, now, o);
      out[g] = { due: c.due, ivl: c.ivl, wait: c.due - now, state: c.state };
    });
    return out;
  }

  function currentR(card, now) {
    if (!card || card.state === 'new' || !card.last) return null;
    return retrievability(Math.max(0, dayIndex(now) - dayIndex(card.last)), card.S);
  }

  var api = {
    W: W, DECAY: DECAY, FACTOR: FACTOR, DAY: DAY, MINUTE: MINUTE,
    AGAIN: AGAIN, HARD: HARD, GOOD: GOOD, EASY: EASY,
    retrievability: retrievability,
    initStability: initStability,
    initDifficulty: initDifficulty,
    nextDifficulty: nextDifficulty,
    recallStability: recallStability,
    forgetStability: forgetStability,
    shortTermStability: shortTermStability,
    intervalDays: intervalDays,
    fuzzInterval: fuzzInterval,
    dayIndex: dayIndex,
    dayStart: dayStart,
    newCard: newCard,
    review: review,
    preview: preview,
    currentR: currentR
  };

  root.DKFSRS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
