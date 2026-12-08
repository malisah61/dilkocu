/*
 * Dil Koçu — metin yardımcıları
 * - Sözlük anahtarı üretme (tıkla-anlamını-gör)
 * - Cevap karşılaştırma: kısaltmaları açar (I'm = I am), rakamları yazıya çevirir (7 = seven)
 * - Kelime düzeyinde benzerlik ve hizalama (konuşma/yazma geri bildirimi için)
 * Tarayıcıda window.DKText, Node'da module.exports olarak çalışır.
 */
(function (root) {
  'use strict';

  var CONTRACTIONS = {
    "i'm": 'i am', "you're": 'you are', "we're": 'we are', "they're": 'they are',
    "he's": 'he is', "she's": 'she is', "it's": 'it is', "that's": 'that is',
    "what's": 'what is', "where's": 'where is', "there's": 'there is', "here's": 'here is',
    "who's": 'who is', "how's": 'how is', "let's": 'let us',
    "i'll": 'i will', "you'll": 'you will', "we'll": 'we will', "they'll": 'they will',
    "he'll": 'he will', "she'll": 'she will', "it'll": 'it will',
    "i've": 'i have', "you've": 'you have', "we've": 'we have', "they've": 'they have',
    "i'd": 'i would', "you'd": 'you would',
    "don't": 'do not', "doesn't": 'does not', "didn't": 'did not',
    "can't": 'can not', "cannot": 'can not', "won't": 'will not', "isn't": 'is not',
    "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not',
    "haven't": 'have not', "hasn't": 'has not', "couldn't": 'could not', "shouldn't": 'should not',
    'gonna': 'going to', 'wanna': 'want to', 'gotta': 'got to'
  };

  var ALIASES = { okay: 'ok', mum: 'mom', mommy: 'mom', yeah: 'yes', alright: 'all right' };

  var ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function numWords(n) {
    n = Math.floor(n);
    if (!(n >= 0)) return String(n);
    if (n < 20) return ONES[n];
    if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + numWords(n % 100) : '');
    return String(n);
  }

  function cleanQuotes(s) {
    return String(s == null ? '' : s).replace(/[‘’ʼ`´]/g, "'");
  }

  /** Sözlük anahtarı: küçük harf, baştaki/sondaki noktalama atılır, iç kesme işareti korunur. */
  function glossKey(word) {
    return cleanQuotes(word).toLowerCase()
      .replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '')
      .replace(/^'+|'+$/g, '');
  }

  /** Cümleyi görüntü parçalarına böler: [{w:"I'm", key:"i'm"}, {p:" "}, ...] */
  function splitDisplay(sentence) {
    var out = [];
    var re = /([A-Za-z0-9À-ɏ]+(?:['’\-][A-Za-z0-9À-ɏ]+)*)|([^A-Za-z0-9À-ɏ]+)/g;
    var m;
    var s = String(sentence == null ? '' : sentence);
    while ((m = re.exec(s)) !== null) {
      if (m[1]) out.push({ w: m[1], key: glossKey(m[1]) });
      else out.push({ p: m[2] });
    }
    return out;
  }

  /** Sözlük/i+1 denetimi için kelime anahtarları (kısaltmalar açılmadan). */
  function keysOf(sentence) {
    return splitDisplay(sentence).filter(function (x) { return x.w; }).map(function (x) { return x.key; });
  }

  /** Karşılaştırma için normalize edilmiş belirteçler (kısaltmalar açılır, rakamlar yazıya döner). */
  function compareTokens(str) {
    var s = cleanQuotes(str).toLowerCase();
    s = s.replace(/(\d{1,2}):(\d{2})/g, function (m, h, mm) {
      return numWords(+h) + ' ' + (mm === '00' ? "o'clock" : numWords(+mm));
    });
    s = s.replace(/\d+/g, function (n) { return ' ' + numWords(+n) + ' '; });
    s = s.replace(/-/g, ' ');
    s = s.replace(/[^a-z' ]+/g, ' ');
    var out = [];
    s.split(/\s+/).forEach(function (w) {
      w = w.replace(/^'+|'+$/g, '');
      if (!w) return;
      var ex = CONTRACTIONS[w];
      if (ex) { out.push.apply(out, ex.split(' ')); return; }
      var al = ALIASES[w];
      if (al) { out.push.apply(out, al.split(' ')); return; }
      out.push(w);
    });
    return out;
  }

  function sameText(a, b) {
    var x = compareTokens(a), y = compareTokens(b);
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return x.length > 0;
  }

  function levenshtein(a, b) {
    var n = a.length, m = b.length;
    if (!n) return m;
    if (!m) return n;
    var prev = new Array(m + 1), cur = new Array(m + 1), i, j;
    for (j = 0; j <= m; j++) prev[j] = j;
    for (i = 1; i <= n; i++) {
      cur[0] = i;
      for (j = 1; j <= m; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      var t = prev; prev = cur; cur = t;
    }
    return prev[m];
  }

  /** LCS ile hedefteki hangi belirteçlerin söylendiğini işaretler. */
  function lcsMatches(target, said) {
    var n = target.length, m = said.length, i, j;
    var dp = [];
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = n - 1; i >= 0; i--) {
      for (j = m - 1; j >= 0; j--) {
        dp[i][j] = target[i] === said[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    var hit = new Array(n).fill(false);
    i = 0; j = 0;
    while (i < n && j < m) {
      if (target[i] === said[j]) { hit[i] = true; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
      else j++;
    }
    return hit;
  }

  /**
   * Hedef cümle ile söylenen/yazılan metni karşılaştırır.
   * Dönen: { score: 0..1, words: [{w, ok}] (görüntü kelimeleri), exact: bool }
   */
  function compare(target, said) {
    var parts = splitDisplay(target).filter(function (x) { return x.w; });
    var tTokens = [], owner = [];
    parts.forEach(function (p, idx) {
      compareTokens(p.w).forEach(function (t) { tTokens.push(t); owner.push(idx); });
    });
    var sTokens = compareTokens(said);
    var dist = levenshtein(tTokens, sTokens);
    var denom = Math.max(tTokens.length, sTokens.length, 1);
    var score = Math.max(0, 1 - dist / denom);
    var hits = lcsMatches(tTokens, sTokens);
    var okByWord = parts.map(function () { return true; });
    hits.forEach(function (h, k) { if (!h) okByWord[owner[k]] = false; });
    return {
      score: score,
      exact: dist === 0 && tTokens.length > 0,
      words: parts.map(function (p, idx) { return { w: p.w, ok: okByWord[idx] }; })
    };
  }

  /** Birden çok konuşma tanıma alternatifinden en iyisini seçer. */
  function bestOf(target, alternatives) {
    var best = null;
    (alternatives || []).forEach(function (alt) {
      var r = compare(target, alt);
      r.said = alt;
      if (!best || r.score > best.score) best = r;
    });
    return best;
  }

  /** Kelime dizme kartı için parçalar: noktalama atılır, cümle başı büyük harfi ipucu olmasın diye küçültülür. */
  function tilesOf(sentence, keepCase) {
    return splitDisplay(sentence).filter(function (x) { return x.w; }).map(function (x) {
      var w = x.w;
      if (keepCase && keepCase(w)) return w;
      return w.toLowerCase();
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /** Not metni için çok küçük bir biçimlendirici: **kalın**, *italik*, satır sonu. */
  function miniMarkdown(s) {
    return escapeHtml(s)
      .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\*(.+?)\*/g, '<i>$1</i>')
      .replace(/\n/g, '<br>');
  }

  var api = {
    CONTRACTIONS: CONTRACTIONS,
    numWords: numWords,
    glossKey: glossKey,
    splitDisplay: splitDisplay,
    keysOf: keysOf,
    compareTokens: compareTokens,
    sameText: sameText,
    levenshtein: levenshtein,
    compare: compare,
    bestOf: bestOf,
    tilesOf: tilesOf,
    escapeHtml: escapeHtml,
    miniMarkdown: miniMarkdown
  };

  root.DKText = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
