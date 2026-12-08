/*
 * Dil Koçu — uygulama katmanı (ekranlar, günlük seans akışı)
 *
 * Günlük seans:  Tekrar → Yeni (sahne → kalıbı fark et → yeni cümleler) → Kur → Konuş → Bitti
 * Kart türleri:
 *   anla (alıcı):  İngilizce ses → anlamı hatırla           (çocuklar önce anlar)
 *   kur  (üretici): Türkçe → İngilizce; zorluk kalıcılıkla artar:
 *                   kelime dizme → boşluk doldurma → cümlenin tamamını söyle/yaz
 * "kur" kartı, "anla" kartı en az bir kez aralıklı tekrarda hatırlandıktan sonra açılır.
 */
(function () {
  'use strict';

  var VERSION = '0.1.0';
  var REPO_URL = 'https://github.com/malisah61/dilkocu';
  var D = window.DK_DATA, T = window.DKText, F = window.DKFSRS, Store = window.DKStore, Speech = window.DKSpeech;
  var esc = T.escapeHtml;
  var LEARN_AHEAD = 20 * 60 * 1000;
  var GRADE_LABEL = { 1: 'Tekrar', 2: 'Zor', 3: 'İyi', 4: 'Kolay' };

  var state = Store.load();
  var pack, gloss, units, curriculum, sentById, unitById, namesSet;
  var view = document.getElementById('view');
  var session = null;      // aktif seans (bellekte)
  var ui = {};             // seans içi geçici durum (her kartta sıfırlanır)
  var listenUI = null;     // serbest dinleme ekranının durumu
  var confirmReset = false;
  var playToken = 0;       // sıralı seslendirmeleri durdurmak için

  /* ═════════════════════════ İçerik dizini ═════════════════════════ */

  function indexContent() {
    pack = D.packs[state.lang] || D.packs.en;
    gloss = D.gloss[state.lang] || D.gloss.en || {};
    units = pack.units;
    curriculum = [];
    sentById = {};
    unitById = {};
    namesSet = {};
    (pack.names || []).forEach(function (n) { namesSet[n] = true; });
    units.forEach(function (u, ui2) {
      u.index = ui2;
      unitById[u.id] = u;
      u.sentences.forEach(function (s) {
        s.unit = u.id;
        s.order = curriculum.length;
        curriculum.push(s);
        sentById[s.id] = s;
      });
    });
    (state.custom || []).forEach(function (s, i) {
      s.unit = 'custom';
      s.custom = true;
      s.order = -1000 + i;
      sentById[s.id] = s;
    });
  }

  /* ═════════════════════════ Yardımcılar ═════════════════════════ */

  function now() { return Date.now(); }
  function S() { return state.settings; }
  function schedOpts() { return { retention: S().retention }; }

  function save() {
    var ok = Store.save(state);
    if (!ok && !ui.warnedPersist) { ui.warnedPersist = true; toast('Bu tarayıcı kayda izin vermiyor. Ayarlar → Yedekle ile ilerlemeni sakla.'); }
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function fmtDays(d) {
    if (d < 30) return d + ' gün';
    if (d < 365) return Math.round(d / 30) + ' ay';
    return (Math.round(d / 36.5) / 10).toLocaleString('tr-TR') + ' yıl';
  }

  function fmtWait(ms) {
    var m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return m + ' dk';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' sa';
    return fmtDays(Math.round(h / 24));
  }

  function unitTitle(s) {
    if (!s) return '';
    if (s.custom) return 'Kendi cümlen';
    var u = unitById[s.unit];
    return u ? u.emoji + ' ' + u.title : '';
  }

  function toast(msg, ms) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.hidden = true; }, ms || 2600);
  }

  /* ═════════════════════════ Ses ═════════════════════════ */

  function say(text, slow, pitch) {
    return Speech.speak(text, {
      lang: pack.ttsLang,
      rate: slow ? S().slowRate : S().rate,
      voiceURI: S().voiceURI,
      pitch: pitch || 1
    });
  }

  function sayTR(text) { return Speech.speak(text, { lang: 'tr-TR', rate: 1 }); }

  function stopAll() {
    playToken++;
    Speech.stop();
    Speech.stopListening();
    if (listenUI) listenUI.playing = false;
  }

  function speakerPitch(who) { return who === 'Ali' ? 0.92 : (who === 'Emma' ? 1.12 : 1.0); }

  /* ═════════════════════════ Zamanlama sorguları ═════════════════════════ */

  function cardList() { return Object.keys(state.cards).map(function (k) { return state.cards[k]; }); }

  function dueCards(t) {
    t = t || now();
    return cardList().filter(function (c) {
      return c.state !== 'new' && sentById[c.sid] && c.due <= t + LEARN_AHEAD;
    }).sort(function (a, b) { return a.due - b.due; });
  }

  function orphanNewAnla() {
    return cardList().filter(function (c) { return c.kind === 'anla' && c.state === 'new' && sentById[c.sid]; })
      .sort(function (a, b) { return sentById[a.sid].order - sentById[b.sid].order; });
  }

  function remainingNew() {
    var list = [];
    (state.custom || []).forEach(function (s) { if (!state.introduced[s.id]) list.push(s); });
    curriculum.forEach(function (s) { if (!state.introduced[s.id]) list.push(s); });
    return list;
  }

  function nextNewSentences(limit) { return limit > 0 ? remainingNew().slice(0, limit) : []; }

  function ensureKurUnlocks() {
    var changed = false;
    cardList().forEach(function (c) {
      if (c.kind === 'anla' && (c.spacedOk || 0) >= 1 && sentById[c.sid]) {
        var kid = c.sid + ':k';
        if (!state.cards[kid]) {
          state.cards[kid] = F.newCard(kid, { sid: c.sid, kind: 'kur', unlocked: now() });
          changed = true;
        }
      }
    });
    if (changed) save();
  }

  function pendingKur() {
    return cardList().filter(function (c) { return c.kind === 'kur' && c.state === 'new' && sentById[c.sid]; })
      .sort(function (a, b) { return (a.unlocked || 0) - (b.unlocked || 0) || sentById[a.sid].order - sentById[b.sid].order; });
  }

  function todayPlan() {
    ensureKurUnlocks();
    var ds = Store.day(state);
    var due = dueCards();
    var dueN = Math.min(due.length, Math.max(0, S().maxReviews - ds.rev));
    var newS = nextNewSentences(Math.max(0, S().newPerDay - ds.newS));
    var orphan = orphanNewAnla();
    var kur = pendingKur().slice(0, Math.max(0, S().newPerDay - ds.newK));
    var minutes = Math.ceil((dueN * 10 + (newS.length + orphan.length) * 45 + kur.length * 25 + 90) / 60);
    return { due: due.slice(0, dueN), newS: newS, orphan: orphan, kur: kur, minutes: minutes,
      empty: !dueN && !newS.length && !orphan.length && !kur.length };
  }

  function currentUnit() {
    var next = remainingNew().filter(function (s) { return !s.custom; })[0];
    if (next) return unitById[next.unit];
    return units[units.length - 1];
  }

  function unitProgress(u) {
    var intro = 0, mature = 0;
    u.sentences.forEach(function (s) {
      if (state.introduced[s.id]) intro++;
      var c = state.cards[s.id + ':a'];
      if (c && c.state === 'review' && c.S >= 21) mature++;
    });
    return { intro: intro, mature: mature, total: u.sentences.length };
  }

  function sentenceStatus(sid) {
    var c = state.cards[sid + ':a'];
    if (!state.introduced[sid] || !c) return { icon: '🔒', label: 'Henüz yok' };
    if (c.state === 'new' || c.state === 'learning' || c.state === 'relearning') return { icon: '🌱', label: 'Öğreniliyor' };
    if (c.S >= 21) return { icon: '🌳', label: 'Pekişti' };
    return { icon: '🌿', label: 'Tekrarda' };
  }

  function knownWords() {
    var set = {};
    Object.keys(state.introduced).forEach(function (sid) {
      var s = sentById[sid];
      var c = state.cards[sid + ':a'];
      if (!s || !c || c.state !== 'review') return;
      T.keysOf(s.en).forEach(function (k) { if (!namesSet[k.charAt(0).toUpperCase() + k.slice(1)]) set[k] = true; });
    });
    return Object.keys(set).length;
  }

  /* ═════════════════════════ HTML parçaları ═════════════════════════ */

  /** Kelimelere dokunulabilir cümle; opts.hi: hedef parçayı vurgula; opts.blank: hedefi boşluk yap */
  function sentenceHTML(text, hi, opts) {
    opts = opts || {};
    var start = hi ? text.indexOf(hi) : -1;
    var end = start >= 0 ? start + hi.length : -1;
    var pos = 0;
    var html = '';
    var blankDone = false;
    T.splitDisplay(text).forEach(function (p) {
      var piece = p.w || p.p;
      var a = pos, b = pos + piece.length;
      pos = b;
      var inHi = start >= 0 && a >= start && b <= end;
      if (opts.blank && inHi) {
        if (!blankDone) { html += '<span class="blank">' + (opts.blankText ? esc(opts.blankText) : '&nbsp;?&nbsp;') + '</span>'; blankDone = true; }
        return;
      }
      if (p.w) {
        html += '<span class="w' + (inHi && opts.mark !== false ? ' hl' : '') + '" data-act="gloss" data-arg="' + esc(p.key) + '">' + esc(p.w) + '</span>';
      } else {
        html += (inHi && opts.mark !== false) ? '<span class="hl">' + esc(p.p) + '</span>' : esc(p.p);
      }
    });
    return html;
  }

  function gradeButtons(card, suggested) {
    var t = now();
    var pv = F.preview(card, t, schedOpts());
    return '<div class="grades" role="group" aria-label="Ne kadar iyi hatırladın?">' + [1, 2, 3, 4].map(function (g) {
      var p = pv[g];
      var when = p.ivl ? fmtDays(p.ivl) : fmtWait(p.wait);
      return '<button class="grade g' + g + (suggested === g ? ' suggested' : '') + '" data-act="rate" data-arg="' + g + '">' +
        '<b>' + GRADE_LABEL[g] + '</b><small>' + esc(when) + '</small></button>';
    }).join('') + '</div>';
  }

  function audioButtons(text, extra) {
    return '<div class="audio-row">' +
      '<button class="btn soft" data-act="say" data-arg="' + esc(text) + '">🔊 Dinle</button>' +
      '<button class="btn soft" data-act="saySlow" data-arg="' + esc(text) + '">🐢 Yavaş</button>' +
      (extra || '') + '</div>';
  }

  function sceneHTML(u, opts) {
    opts = opts || {};
    var hide = !!opts.hideText;
    var cls = 'scene' + (hide ? ' hide-text' : '') + (ui.sceneTr ? ' show-tr' : '');
    return '<div class="' + cls + '" id="scene" data-unit="' + u.id + '">' +
      '<div class="scene-head"><span class="scene-place" aria-hidden="true">' + esc(u.scene.place) + '</span>' +
      '<div><div class="kicker">Sahne · ' + esc(u.emoji + ' ' + u.title) + '</div><h3>' + esc(u.scene.title) + '</h3></div></div>' +
      '<div class="scene-tools">' +
      '<button class="btn primary" data-act="scenePlay" data-arg="' + u.id + '" id="scene-play">▶ Hepsini dinle</button>' +
      '<button class="btn soft" data-act="sceneSlow" aria-pressed="' + (ui.sceneSlow ? 'true' : 'false') + '">🐢 Yavaş</button>' +
      '<button class="btn soft" data-act="sceneText">' + (hide ? '👀 Yazıyı göster' : '🙈 Yazıyı gizle') + '</button>' +
      '<button class="btn soft" data-act="sceneTr" aria-pressed="' + (ui.sceneTr ? 'true' : 'false') + '">Türkçesi</button>' +
      '</div>' +
      '<div class="bubbles">' + u.scene.lines.map(function (l, i) {
        var side = l.who === 'Ali' ? 'right' : 'left';
        return '<div class="bubble ' + side + '" data-line="' + i + '">' +
          '<div class="who">' + esc(l.who) + '</div>' +
          '<div class="en">' + sentenceHTML(l.en) + '</div>' +
          '<div class="tr">' + esc(l.tr) + '</div>' +
          '<button class="bubble-play" data-act="sceneLine" data-arg="' + u.id + ':' + i + '" aria-label="Bu satırı dinle">🔊</button>' +
          '</div>';
      }).join('') + '</div></div>';
  }

  /* ═════════════════════════ Yönlendirme ═════════════════════════ */

  function parseRoute() {
    var h = (location.hash || '#/').replace(/^#\/?/, '');
    var parts = h.split('/');
    return { name: parts[0] || 'home', arg: parts[1] || '' };
  }

  var lastRenderAt = 0;

  function setView(html, hook) {
    lastRenderAt = Date.now();
    view.innerHTML = html;
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    updateChrome();
    if (hook) setTimeout(hook, 0);
  }

  function updateChrome() {
    var r = parseRoute();
    var map = { home: 'home', seans: 'home', uniteler: 'uniteler', unite: 'uniteler', dinle: 'dinle', ilerleme: 'ilerleme', ayarlar: 'ayarlar', yontem: 'ayarlar', cumlelerim: 'ayarlar' };
    var tab = map[r.name] || 'home';
    document.querySelectorAll('.tabbar a').forEach(function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    document.body.classList.toggle('in-session', r.name === 'seans');
    document.getElementById('streak').textContent = '🔥 ' + Store.currentStreak(state);
  }

  function route() {
    stopAll();
    var r = parseRoute();
    switch (r.name) {
      case 'seans': return renderSession();
      case 'uniteler': return renderUnits();
      case 'unite': return renderUnit(r.arg);
      case 'dinle': return renderListen();
      case 'ilerleme': return renderProgress();
      case 'ayarlar': return renderSettings();
      case 'yontem': return renderMethod();
      case 'cumlelerim': return renderCustom();
      default: return renderHome();
    }
  }

  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  /* ═════════════════════════ Ana sayfa ═════════════════════════ */

  function renderHome() {
    var plan = todayPlan();
    var ds = Store.day(state);
    var u = currentUnit();
    var up = unitProgress(u);
    var totalIntro = Object.keys(state.introduced).length;
    var firstTime = totalIntro === 0;
    var html = '';

    if (!Store.isPersistent()) {
      html += '<div class="banner warn">⚠️ Bu tarayıcı kayda izin vermiyor. İlerlemeni korumak için Ayarlar → <b>Yedekle</b>.</div>';
    }

    if (session && session.pi < session.phases.length - 1) {
      html += '<div class="card hero">' +
        '<div class="kicker">Yarım kalan seans</div><h2>Kaldığın yerden devam et</h2>' +
        '<button class="btn primary block" data-act="resume">Seansa dön ➜</button></div>';
    } else if (plan.empty) {
      html += '<div class="card hero done">' +
        '<div class="hero-emoji">🎉</div><h2>Bugünlük tamam!</h2>' +
        '<p class="muted">' + (remainingNew().length ? 'Yarın yeni cümleler ve tekrarlar seni bekliyor. Bugün daha fazlası için serbest dinleme yapabilirsin.' : 'Tüm üniteleri bitirdin. Kendi cümlelerini ekleyerek devam edebilirsin.') + '</p>' +
        '<div class="row"><a class="btn soft" href="#/dinle">🎧 Serbest dinleme</a><a class="btn soft" href="#/cumlelerim">✍️ Kendi cümlem</a></div>' +
        '<button class="btn ghost small" data-act="extraNew">+ 5 yeni cümle daha ekle</button>' +
        '</div>';
    } else {
      var bits = [];
      if (plan.due.length) bits.push('<li><b>' + plan.due.length + '</b> tekrar</li>');
      if (plan.newS.length || plan.orphan.length) bits.push('<li><b>' + (plan.newS.length + plan.orphan.length) + '</b> yeni cümle</li>');
      if (plan.kur.length) bits.push('<li><b>' + plan.kur.length + '</b> cümle kurma</li>');
      html += '<div class="card hero">' +
        '<div class="kicker">' + (firstTime ? 'Hoş geldin! İlk seansın' : 'Bugünün seansı') + '</div>' +
        '<h2>~' + plan.minutes + ' dakika</h2>' +
        '<ul class="plan">' + bits.join('') + '</ul>' +
        '<button class="btn primary block big" data-act="start">▶ Seansa başla</button>' +
        (firstTime ? '<p class="muted small">Önce kısa bir sahneyi dinleyeceksin — tıpkı bir çocuğun önce duyması gibi. Sonra cümleleri tek tek öğreneceksin.</p>' : '') +
        '</div>';
    }

    html += '<div class="stats-row">' +
      statTile('Seri', Store.currentStreak(state) + ' gün') +
      statTile('Öğrenilen cümle', totalIntro) +
      statTile('Bugün', (ds.total || 0) + ' cevap') +
      '</div>';

    html += '<a class="card unit-current" href="#/unite/' + u.id + '">' +
      '<div class="unit-emoji">' + esc(u.emoji) + '</div>' +
      '<div class="grow"><div class="kicker">Şu anki ünite · ' + (u.index + 1) + '/' + units.length + '</div>' +
      '<h3>' + esc(u.title) + '</h3><div class="frame">' + esc(u.frame) + '</div>' +
      progressBar(up.intro, up.total) + '</div><span class="chev">›</span></a>';

    html += '<div class="grid2">' +
      '<a class="card link" href="#/yontem"><span class="big-emoji">🧠</span><b>Yöntem</b><small>Neden böyle öğreniyoruz?</small></a>' +
      '<a class="card link" href="#/cumlelerim"><span class="big-emoji">✍️</span><b>Kendi cümlelerim</b><small>Hayatından cümleler ekle</small></a>' +
      '</div>';

    setView(html);
  }

  function statTile(label, value) {
    return '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + esc(String(value)) + '</div></div>';
  }

  function progressBar(v, total) {
    var pct = total ? Math.round(100 * v / total) : 0;
    return '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + v + '">' +
      '<span style="width:' + pct + '%"></span></div><div class="progress-label">' + v + ' / ' + total + ' cümle</div>';
  }

  /* ═════════════════════════ Seans ═════════════════════════ */

  function buildNewQueue(newS, orphan) {
    var q = [];
    var prevUnit = null;
    var pending = [];
    var today = Store.dayKey();
    function unitIntro(unitId) {
      if (unitId === 'custom' || unitId === prevUnit) return;
      prevUnit = unitId;
      var heard = state.scenesHeard[unitId];
      if (!heard || Store.dayKey(heard) !== today) q.push({ t: 'scene', unit: unitId });
      if (!state.notesSeen[unitId]) q.push({ t: 'note', unit: unitId });
    }
    orphan.forEach(function (c) {
      q.push({ t: 'intro', sid: c.sid, again: true });
      if (pending.length) q.push(pending.shift());
      pending.push({ t: 'card', id: c.id });
    });
    newS.forEach(function (s) {
      unitIntro(s.unit);
      q.push({ t: 'intro', sid: s.id });
      if (pending.length) q.push(pending.shift());
      pending.push({ t: 'card', id: s.id + ':a' });
    });
    while (pending.length) q.push(pending.shift());
    return q;
  }

  function pickShadow(newS) {
    var n = S().shadowCount;
    if (n === undefined || n === null || isNaN(n)) n = 4;
    if (n <= 0) return [];
    var list = newS.slice(0, n);
    if (list.length < n) {
      var recent = Object.keys(state.introduced)
        .filter(function (sid) { return sentById[sid] && list.indexOf(sentById[sid]) < 0; })
        .sort(function (a, b) { return state.introduced[b] - state.introduced[a]; })
        .map(function (sid) { return sentById[sid]; });
      list = list.concat(shuffle(recent.slice(0, 12)).slice(0, n - list.length));
    }
    return list;
  }

  function startSession(extraNew) {
    var plan = todayPlan();
    var newS = plan.newS;
    if (extraNew) newS = nextNewSentences(extraNew);
    var phases = [];
    if (plan.due.length && !extraNew) {
      // Kartları karıştır: aynı türden art arda gelmesin (iç içe çalışma)
      var due = shuffle(plan.due);
      phases.push({ id: 'tekrar', label: 'Tekrar', queue: due.map(function (c) { return { t: 'card', id: c.id }; }) });
    }
    if (newS.length || plan.orphan.length) {
      phases.push({ id: 'yeni', label: 'Yeni', queue: buildNewQueue(newS, extraNew ? [] : plan.orphan) });
    }
    if (plan.kur.length && !extraNew) {
      phases.push({ id: 'kur', label: 'Kur', queue: plan.kur.map(function (c) { return { t: 'card', id: c.id }; }) });
    }
    var shadow = pickShadow(newS);
    if (shadow.length) phases.push({ id: 'konus', label: 'Konuş', items: shadow, i: 0 });
    phases.push({ id: 'bitti', label: 'Bitti' });
    session = { phases: phases, pi: 0, started: now(), answered: 0, passed: 0, newCount: 0, shadow: [], key: 0 };
    ui = {};
    go('#/seans');
  }

  function curPhase() { return session && session.phases[session.pi]; }

  function nextPhase() {
    session.pi++;
    session.key++;
    ui = { sceneTr: ui.sceneTr, sceneSlow: ui.sceneSlow };
    renderSession();
  }

  function advance() {
    var ph = curPhase();
    if (ph && ph.queue) ph.queue.shift();
    session.key++;
    ui = { sceneTr: ui.sceneTr, sceneSlow: ui.sceneSlow };
    renderSession();
  }

  function requeue(cardId) {
    var ph = curPhase();
    if (!ph || !ph.queue) return;
    var item = { t: 'card', id: cardId };
    var pos = Math.min(3, ph.queue.length);
    ph.queue.splice(pos, 0, item);
  }

  function phaseStrip() {
    var html = '<div class="session-top"><ol class="steps">';
    session.phases.forEach(function (p, idx) {
      if (p.id === 'bitti') return;
      var cls = idx < session.pi ? 'done' : (idx === session.pi ? 'active' : '');
      var count = 0;
      if (idx === session.pi) count = p.queue ? p.queue.length : (p.items ? p.items.length - p.i : 0);
      html += '<li class="' + cls + '">' + esc(p.label) + (count ? ' <small>' + count + '</small>' : '') + '</li>';
    });
    html += '</ol><button class="icon-btn" data-act="endSession" aria-label="Seansı bitir">✕</button></div>';
    return html;
  }

  function renderSession() {
    if (!session) { go('#/'); return; }
    var ph = curPhase();
    if (!ph) { go('#/'); return; }
    if (ph.id === 'bitti') return renderDone();
    if (ph.id === 'konus') return renderShadow(ph);
    var item = ph.queue[0];
    if (!item) { nextPhase(); return; }
    ui.shownAt = ui.shownAt || now();
    if (item.t === 'scene') return renderSceneItem(item);
    if (item.t === 'note') return renderNoteItem(item);
    if (item.t === 'intro') return renderIntroItem(item);
    if (item.t === 'card') {
      var c = state.cards[item.id];
      if (!c || !sentById[c.sid]) { advance(); return; }
      return c.kind === 'kur' ? renderKurCard(c) : renderAnlaCard(c);
    }
    advance();
  }

  /* — Sahne — */
  function renderSceneItem(item) {
    var u = unitById[item.unit];
    if (!u) { advance(); return; }
    var heardBefore = !!state.scenesHeard[u.id];
    if (ui.hideText === undefined) ui.hideText = S().listenFirst;
    var html = phaseStrip() +
      '<div class="intro-text"><h2>👂 ' + (heardBefore ? 'Sahneyi tekrar dinle' : 'Önce sadece dinle') + '</h2>' +
      '<p class="muted">' + (heardBefore
        ? 'Aynı hikâyeyi tekrar tekrar duymak, çocukların dili kapma yoludur. Bu sefer daha çok şey anlayacaksın.'
        : 'Her kelimeyi anlaman gerekmiyor. Sesi, ritmi ve tekrar eden kalıbı yakala. Sonra yazıyı açıp dokunduğun kelimenin anlamına bakabilirsin.') + '</p></div>' +
      sceneHTML(u, { hideText: ui.hideText }) +
      '<div class="cta"><button class="btn primary block" data-act="sceneDone" data-arg="' + u.id + '">Devam ➜</button></div>';
    setView(html, function () {
      if (S().autoplay && !ui.autoplayed) { ui.autoplayed = true; playScene(u.id); }
    });
  }

  function playScene(unitId, fromLine) {
    var u = unitById[unitId];
    if (!u) return;
    var myToken = ++playToken;
    var btn = document.getElementById('scene-play');
    if (btn) { btn.textContent = '⏸ Durdur'; btn.setAttribute('data-act', 'sceneStop'); }
    var lines = u.scene.lines;
    var i = fromLine || 0;
    function mark(idx) {
      document.querySelectorAll('#scene .bubble').forEach(function (b) {
        b.classList.toggle('playing', +b.getAttribute('data-line') === idx);
      });
      var el = document.querySelector('#scene .bubble[data-line="' + idx + '"]');
      if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function step() {
      if (myToken !== playToken) return;
      if (i >= lines.length) {
        mark(-1);
        var b = document.getElementById('scene-play');
        if (b) { b.textContent = '▶ Tekrar dinle'; b.setAttribute('data-act', 'scenePlay'); }
        return;
      }
      mark(i);
      var l = lines[i];
      say(l.en, ui.sceneSlow, speakerPitch(l.who)).then(function () {
        i++;
        return Speech.wait(450);
      }).then(step);
    }
    step();
  }

  /* — Kalıbı fark et (açık bilgi, örneklerden SONRA) — */
  function renderNoteItem(item) {
    var u = unitById[item.unit];
    if (!u) { advance(); return; }
    var ex = u.sentences.slice(0, 4);
    var html = phaseStrip() +
      '<div class="card note">' +
      '<div class="kicker">🔍 Kalıbı fark et</div>' +
      '<h2>' + esc(u.note.title) + '</h2>' +
      '<div class="frame big-frame">' + esc(u.frame) + '</div>' +
      '<ul class="examples">' + ex.map(function (s) {
        return '<li><button class="mini-play" data-act="say" data-arg="' + esc(s.en) + '" aria-label="Dinle">🔊</button>' +
          '<span class="en">' + sentenceHTML(s.en, s.hi) + '</span><span class="tr">' + esc(s.tr) + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="note-body">' + T.miniMarkdown(u.note.body) + '</div>' +
      '<p class="muted small">🎯 Bu ünitenin hedefi: ' + esc(u.goal) + '</p>' +
      '</div>' +
      '<div class="cta"><button class="btn primary block" data-act="noteDone" data-arg="' + u.id + '">Anladım, cümlelere geç ➜</button></div>';
    setView(html);
  }

  /* — Yeni cümle tanıtımı — */
  function introduce(sid) {
    var t = now();
    if (!state.introduced[sid]) {
      state.introduced[sid] = t;
      Store.day(state).newS++;
      session.newCount++;
    }
    var cid = sid + ':a';
    if (!state.cards[cid]) state.cards[cid] = F.newCard(cid, { sid: sid, kind: 'anla' });
    save();
  }

  function renderIntroItem(item) {
    var s = sentById[item.sid];
    if (!s) { advance(); return; }
    introduce(s.id);
    var html = phaseStrip() +
      '<div class="card big intro-card">' +
      '<div class="kicker">' + (item.again ? 'Hatırlayalım' : 'Yeni cümle') + ' · ' + esc(unitTitle(s)) + '</div>' +
      '<div class="emoji-xl" aria-hidden="true">' + esc(s.emoji || '💬') + '</div>' +
      '<div class="en-xl">' + sentenceHTML(s.en, s.hi) + '</div>' +
      '<div class="tr-l">' + esc(s.tr) + '</div>' +
      '<div class="target">🎯 Yeni parça: <b>' + esc(s.hi) + '</b></div>' +
      audioButtons(s.en) +
      '<p class="muted small">Dinle, içinden ya da sesli tekrar et. Kelimelere dokunarak anlamlarına bakabilirsin.</p>' +
      '</div>' +
      '<div class="cta"><button class="btn primary block" data-act="next">Devam ➜</button></div>';
    setView(html, function () {
      if (S().autoplay && !ui.autoplayed) { ui.autoplayed = true; say(s.en); }
    });
  }

  /* — Anla kartı (alıcı: ses → anlam) — */
  function renderAnlaCard(c) {
    var s = sentById[c.sid];
    var showText = ui.showText || !S().listenFirst;
    var html = phaseStrip();
    if (!ui.revealed) {
      html += '<div class="card big">' +
        '<div class="kicker">🎧 Anla · ' + esc(unitTitle(s)) + '</div>' +
        '<p class="q">Ne duydun? Anlamını hatırlamaya çalış.</p>' +
        '<div class="play-xl-wrap"><button class="play-xl" data-act="say" data-arg="' + esc(s.en) + '" aria-label="Dinle">🔊</button>' +
        '<button class="btn soft" data-act="saySlow" data-arg="' + esc(s.en) + '">🐢 Yavaş</button></div>' +
        '<div class="en-xl ' + (showText ? '' : 'blurred') + '">' + (showText ? sentenceHTML(s.en) : esc(s.en)) + '</div>' +
        (showText ? '' : '<button class="btn ghost small" data-act="showText">👀 Yazıyı göster (ipucu)</button>') +
        '</div>' +
        '<div class="cta"><button class="btn primary block" data-act="reveal">Anlamını göster</button></div>';
    } else {
      html += '<div class="card big">' +
        '<div class="kicker">🎧 Anla · ' + esc(unitTitle(s)) + '</div>' +
        '<div class="emoji-xl" aria-hidden="true">' + esc(s.emoji || '💬') + '</div>' +
        '<div class="en-xl">' + sentenceHTML(s.en, s.hi) + '</div>' +
        '<div class="tr-l">' + esc(s.tr) + '</div>' +
        audioButtons(s.en) +
        '</div>' +
        '<div class="cta"><p class="muted small center">Ne kadar kolay anladın?</p>' + gradeButtons(c, ui.usedHint ? 2 : null) + '</div>';
    }
    setView(html, function () {
      if (S().autoplay && !ui.autoplayed) { ui.autoplayed = true; say(s.en); }
    });
  }

  /* — Kur kartı (üretici: Türkçe → İngilizce), zorluk kademeli — */
  function kurLevel(c) {
    if (c.state === 'new' || c.state === 'learning' || !(c.S >= 3)) return 'tiles';
    if (c.S < 14) return 'cloze';
    return 'full';
  }

  function keepCase(w) { return w === 'I' || /^I'/.test(w) || !!namesSet[w]; }

  function knownPoolWords(exclude) {
    var set = {};
    Object.keys(state.introduced).forEach(function (sid) {
      var s = sentById[sid];
      if (s) T.tilesOf(s.en, keepCase).forEach(function (w) { set[w] = true; });
    });
    ['the', 'a', 'is', 'you', 'my', 'to', 'not', 'it', 'do', 'at'].forEach(function (w) { set[w] = true; });
    exclude.forEach(function (w) { delete set[w]; });
    return Object.keys(set);
  }

  function setupTiles(s) {
    var words = T.tilesOf(s.en, keepCase);
    var nDistract = words.length >= 3 ? 2 : 1;
    var distract = shuffle(knownPoolWords(words)).slice(0, nDistract);
    var pool = words.concat(distract).map(function (w, i) { return { w: w, i: i, used: false }; });
    var shuffled = shuffle(pool);
    var tries = 0;
    while (tries++ < 5 && shuffled.slice(0, words.length).map(function (t) { return t.w; }).join(' ') === words.join(' ')) shuffled = shuffle(pool);
    ui.tiles = { target: words, pool: shuffled, answer: [] };
  }

  function renderKurCard(c) {
    var s = sentById[c.sid];
    var level = ui.level || (ui.level = kurLevel(c));
    var html = phaseStrip();
    var levelName = { tiles: 'Kelimeleri diz', cloze: 'Boşluğu doldur', full: 'Cümlenin tamamını söyle ya da yaz' }[level];
    html += '<div class="card big">' +
      '<div class="kicker">🧩 Kur · ' + esc(levelName) + '</div>' +
      '<div class="emoji-l" aria-hidden="true">' + esc(s.emoji || '💬') + '</div>' +
      '<p class="tr-xl">' + esc(s.tr) + '</p>';

    if (level === 'tiles') {
      if (!ui.tiles) setupTiles(s);
      var tl = ui.tiles;
      if (!ui.checked) {
        html += '<div class="answer-line" aria-label="Cevabın">' + (tl.answer.length ? tl.answer.map(function (pi, k) {
          return '<button class="tile" data-act="tileBack" data-arg="' + k + '">' + esc(tl.pool[pi].w) + '</button>';
        }).join('') : '<span class="placeholder">Kelimelere sırayla dokun</span>') + '</div>' +
          '<div class="tile-pool">' + tl.pool.map(function (t, pi) {
            return '<button class="tile' + (t.used ? ' used' : '') + '" data-act="tilePick" data-arg="' + pi + '"' + (t.used ? ' disabled' : '') + '>' + esc(t.w) + '</button>';
          }).join('') + '</div>';
      }
    } else if (level === 'cloze') {
      if (!ui.checked) {
        html += '<div class="en-xl">' + sentenceHTML(s.en, s.hi, { blank: true, blankText: ui.hintText || '' }) + '</div>';
        html += '<input id="answer" class="answer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" ' +
          'placeholder="Boşluğa ne gelir?" value="' + esc(ui.input || '') + '">' +
          '<div class="row"><button class="btn ghost small" data-act="hint">💡 İpucu (harf)</button></div>';
      }
    } else {
      if (!ui.checked) {
        html += '<textarea id="answer" class="answer-input" rows="2" autocomplete="off" autocapitalize="sentences" spellcheck="false" placeholder="İngilizcesini yaz ya da 🎤 ile söyle">' + esc(ui.input || '') + '</textarea>' +
          (Speech.canListen ? '<div class="row"><button class="btn soft" data-act="micAnswer" id="mic-btn">🎤 Söyle</button></div>' : '');
      }
    }

    if (ui.checked) {
      var r = ui.result || {};
      html += '<div class="feedback ' + (r.ok ? 'ok' : 'bad') + '">' +
        '<div class="fb-title">' + (r.ok ? '✅ Doğru!' : (r.close ? '🟡 Neredeyse' : '❌ Doğrusu şöyle')) + '</div>' +
        (r.wordsHTML ? '<div class="said">' + r.wordsHTML + '</div>' : '') +
        '<div class="en-xl">' + sentenceHTML(s.en, s.hi) + '</div>' +
        audioButtons(s.en) + '</div>';
    }
    html += '</div>';

    if (!ui.checked) {
      html += '<div class="cta"><div class="row">' +
        (level === 'tiles' ? '<button class="btn soft" data-act="tileClear">Temizle</button>' : '') +
        '<button class="btn ghost" data-act="giveUp">Bilmiyorum</button>' +
        '<button class="btn primary grow" data-act="check">Kontrol et</button></div></div>';
    } else {
      html += '<div class="cta"><p class="muted small center">Önerilen değerlendirme vurgulu; istersen değiştir.</p>' + gradeButtons(c, ui.suggested) + '</div>';
    }
    setView(html, function () {
      var inp = document.getElementById('answer');
      if (inp && !ui.checked) {
        inp.addEventListener('input', function () { ui.input = inp.value; });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ui.input = inp.value; actions.check(); }
        });
        if (level !== 'full' || !Speech.canListen) inp.focus();
      }
      if (ui.checked && S().autoplay && !ui.autoplayedAnswer) { ui.autoplayedAnswer = true; say(s.en); }
    });
  }

  function checkKur() {
    var item = curPhase().queue[0];
    var c = state.cards[item.id];
    var s = sentById[c.sid];
    var level = ui.level;
    var r = { ok: false, close: false };
    if (level === 'tiles') {
      var got = ui.tiles.answer.map(function (pi) { return ui.tiles.pool[pi].w.toLowerCase(); }).join(' ');
      var want = ui.tiles.target.map(function (w) { return w.toLowerCase(); }).join(' ');
      r.ok = got === want;
      if (!r.ok && got) {
        var cmp = T.compare(s.en, got);
        r.close = cmp.score >= 0.7;
        r.wordsHTML = '<span class="muted">Senin dizdiğin:</span> ' + esc(ui.tiles.answer.map(function (pi) { return ui.tiles.pool[pi].w; }).join(' '));
      }
      ui.suggested = r.ok ? (ui.tileMistakes ? 2 : 3) : 1;
    } else if (level === 'cloze') {
      var input = (ui.input || '').trim();
      r.ok = T.sameText(input, s.hi);
      if (!r.ok && input) {
        var cc = T.compare(s.hi, input);
        r.close = cc.score >= 0.6;
        r.wordsHTML = '<span class="muted">Senin yazdığın:</span> ' + esc(input);
      }
      ui.suggested = r.ok ? (ui.hints ? 2 : 3) : 1;
    } else {
      var said = (ui.input || '').trim();
      var cf = T.compare(s.en, said);
      r.ok = cf.exact;
      r.close = !cf.exact && cf.score >= 0.75;
      if (said) {
        r.wordsHTML = '<span class="muted">Senin cümlen:</span> ' + esc(said) +
          '<div class="word-check">' + cf.words.map(function (w) { return '<span class="' + (w.ok ? 'okw' : 'miss') + '">' + esc(w.w) + '</span>'; }).join(' ') + '</div>' +
          '<div class="score">Benzerlik: %' + Math.round(cf.score * 100) + '</div>';
      }
      ui.suggested = r.ok ? 3 : (r.close ? 2 : 1);
    }
    ui.result = r;
    ui.checked = true;
    renderSession();
  }

  /* — Derecelendirme — */
  function rate(g) {
    var ph = curPhase();
    var item = ph && ph.queue && ph.queue[0];
    if (!item || item.t !== 'card') return;
    var c = state.cards[item.id];
    if (!c) { advance(); return; }
    var t = now();
    var wasNew = c.state === 'new';
    var wasReview = c.state === 'review';
    var nc = F.review(c, g, t, schedOpts());
    state.cards[item.id] = nc;
    var ds = Store.day(state);
    ds.total++;
    if (g >= 2) ds.ok++;
    if (wasReview) ds.rev++;
    if (wasNew && c.kind === 'kur') ds.newK++;
    ds.ms += Math.min(t - (ui.shownAt || t), 90000);
    state.log.push({ t: t, c: item.id, g: g });
    Store.touchStreak(state);
    save();
    session.answered++;
    if (g >= 2) session.passed++;
    var again = nc.state === 'learning' || nc.state === 'relearning';
    ph.queue.shift();
    if (again) requeue(item.id);
    session.key++;
    ui = { sceneTr: ui.sceneTr, sceneSlow: ui.sceneSlow };
    renderSession();
  }

  /* — Konuş (gölgeleme) — */
  function renderShadow(ph) {
    if (ph.i >= ph.items.length) { nextPhase(); return; }
    var s = ph.items[ph.i];
    var r = ui.shadowResult;
    var html = phaseStrip() +
      '<div class="card big">' +
      '<div class="kicker">🗣️ Konuş · Gölgeleme ' + (ph.i + 1) + '/' + ph.items.length + '</div>' +
      '<p class="q">Dinle, sonra aynı ritim ve tonla sen söyle.</p>' +
      '<div class="en-xl">' + sentenceHTML(s.en, s.hi) + '</div>' +
      '<div class="tr-l">' + esc(s.tr) + '</div>' +
      audioButtons(s.en) +
      (Speech.canListen
        ? '<div class="mic-wrap"><button class="mic-xl" data-act="micShadow" id="mic-btn" aria-label="Söyle">🎤</button><div class="muted small" id="mic-status">Dokun ve söyle</div></div>'
        : '<p class="muted small">Bu tarayıcı konuşma tanımayı desteklemiyor (Android\'de Chrome ile açarsan çalışır). Cümleyi 2–3 kez yüksek sesle tekrar et.</p>');
    if (r) {
      if (r.error) {
        html += '<div class="feedback bad"><div class="fb-title">' + esc(micErrorText(r.error)) + '</div></div>';
      } else {
        var pct = Math.round(r.score * 100);
        html += '<div class="feedback ' + (pct >= 85 ? 'ok' : 'bad') + '">' +
          '<div class="fb-title">' + (pct >= 95 ? '🌟 Mükemmel!' : pct >= 85 ? '✅ Çok iyi!' : pct >= 60 ? '🟡 Fena değil — bir daha?' : '🔁 Bir daha dene') + ' <span class="score">%' + pct + '</span></div>' +
          '<div class="word-check">' + r.words.map(function (w) { return '<span class="' + (w.ok ? 'okw' : 'miss') + '">' + esc(w.w) + '</span>'; }).join(' ') + '</div>' +
          '<div class="muted small">Duyulan: “' + esc(r.said || '') + '”</div></div>';
      }
    }
    html += '</div><div class="cta"><button class="btn primary block" data-act="shadowNext">' + (ph.i + 1 < ph.items.length ? 'Sonraki ➜' : 'Bitir ➜') + '</button></div>';
    setView(html, function () {
      if (S().autoplay && !ui.autoplayed) { ui.autoplayed = true; say(s.en); }
    });
  }

  function micErrorText(code) {
    if (code === 'not-allowed' || code === 'service-not-allowed') return '🎤 Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.';
    if (code === 'no-speech') return '🤫 Ses duyulmadı. Mikrofona biraz daha yakın konuş.';
    if (code === 'network') return '📶 Konuşma tanıma için internet gerekiyor.';
    if (code === 'unsupported') return 'Bu tarayıcı konuşma tanımayı desteklemiyor.';
    return '🎤 Tanıma başarısız oldu, bir daha dene.';
  }

  function listenInto(btnId, statusId) {
    var btn = document.getElementById(btnId);
    var st = statusId ? document.getElementById(statusId) : null;
    if (btn) { btn.classList.add('listening'); btn.disabled = true; }
    if (st) st.textContent = 'Dinliyorum… şimdi söyle';
    Speech.stop();
    return Speech.listen({ lang: pack.srLang || pack.ttsLang }).then(function (res) {
      if (btn) { btn.classList.remove('listening'); btn.disabled = false; }
      return res;
    });
  }

  /* — Seans sonu — */
  function renderDone() {
    var mins = Math.max(1, Math.round((now() - session.started) / 60000));
    var acc = session.answered ? Math.round(100 * session.passed / session.answered) : 0;
    var tomorrow = cardList().filter(function (c) {
      return c.state !== 'new' && F.dayIndex(c.due) <= F.dayIndex(now()) + 1;
    }).length;
    var shadowAvg = session.shadow.length ? Math.round(100 * session.shadow.reduce(function (a, b) { return a + b; }, 0) / session.shadow.length) : null;
    Store.touchStreak(state);
    save();
    var html = '<div class="card hero done">' +
      '<div class="hero-emoji">🏆</div><h2>Seans bitti!</h2>' +
      '<p class="muted">Kısa ama her gün: dil böyle kalıcı olur.</p>' +
      '<div class="stats-row">' +
      statTile('Süre', mins + ' dk') +
      statTile('Cevap', session.answered) +
      statTile('Doğruluk', session.answered ? '%' + acc : '—') +
      '</div>' +
      '<div class="stats-row">' +
      statTile('Yeni cümle', session.newCount) +
      statTile('Konuşma', shadowAvg === null ? '—' : '%' + shadowAvg) +
      statTile('Seri', Store.currentStreak(state) + ' gün') +
      '</div>' +
      '<p class="muted small">Yarına kadar tekrar sırası gelecek kart: <b>' + tomorrow + '</b></p>' +
      '<div class="row"><button class="btn primary grow" data-act="home">Ana sayfa</button><a class="btn soft" href="#/dinle">🎧 Dinle</a></div>' +
      '</div>';
    session = null;
    setView(html);
  }

  /* ═════════════════════════ Üniteler ═════════════════════════ */

  function renderUnits() {
    var cur = currentUnit();
    var html = '<h1 class="page-title">Üniteler</h1><p class="muted">Her ünite bir kalıp etrafında kurulu: önce sahne, sonra cümleler. Sıradaki ünite, öncekinin cümleleri tanıtılınca açılır; ama her sahneyi istediğin zaman dinleyebilirsin.</p>';
    html += '<div class="list">';
    units.forEach(function (u) {
      var p = unitProgress(u);
      var status = p.intro === p.total ? '✅' : (u === cur ? '▶️' : (p.intro ? '🟡' : (u.index < cur.index ? '✅' : '🔒')));
      html += '<a class="card unit-row' + (u === cur ? ' current' : '') + '" href="#/unite/' + u.id + '">' +
        '<div class="unit-emoji">' + esc(u.emoji) + '</div>' +
        '<div class="grow"><div class="kicker">Ünite ' + (u.index + 1) + ' ' + status + '</div><h3>' + esc(u.title) + '</h3>' +
        '<div class="frame">' + esc(u.frame) + '</div>' + progressBar(p.intro, p.total) + '</div><span class="chev">›</span></a>';
    });
    if (state.custom.length) {
      html += '<a class="card unit-row" href="#/cumlelerim"><div class="unit-emoji">✍️</div><div class="grow"><div class="kicker">Kişisel</div><h3>Kendi cümlelerin</h3><div class="frame">' + state.custom.length + ' cümle</div></div><span class="chev">›</span></a>';
    }
    html += '</div>';
    setView(html);
  }

  function renderUnit(id) {
    var u = unitById[id];
    if (!u) { go('#/uniteler'); return; }
    var p = unitProgress(u);
    var started = p.intro > 0;
    var html = '<a class="back" href="#/uniteler">‹ Üniteler</a>' +
      '<div class="unit-head"><div class="unit-emoji xl">' + esc(u.emoji) + '</div><div>' +
      '<div class="kicker">Ünite ' + (u.index + 1) + '</div><h1 class="page-title">' + esc(u.title) + '</h1>' +
      '<div class="frame">' + esc(u.frame) + '</div><p class="muted small">🎯 ' + esc(u.goal) + '</p></div></div>' +
      progressBar(p.intro, p.total) +
      (started ? '' : '<div class="banner info">Bu ünite henüz başlamadı. Sahneyi şimdiden dinleyebilirsin — çocuklar da anlamadıkları konuşmaları dinleyerek başlar.</div>') +
      sceneHTML(u, { hideText: false });
    if (started) {
      html += '<div class="card note"><div class="kicker">🔍 Kalıbı fark et</div><h3>' + esc(u.note.title) + '</h3><div class="note-body">' + T.miniMarkdown(u.note.body) + '</div></div>';
    }
    html += '<h2 class="section-title">Cümleler</h2><ul class="sentence-list">' + u.sentences.map(function (s) {
      var st = sentenceStatus(s.id);
      var open = !!state.introduced[s.id];
      return '<li class="' + (open ? '' : 'locked') + '">' +
        '<span class="st" title="' + esc(st.label) + '">' + st.icon + '</span>' +
        '<div class="grow">' + (open
          ? '<div class="en">' + sentenceHTML(s.en, s.hi) + '</div><div class="tr">' + esc(s.tr) + '</div>'
          : '<div class="en muted">' + esc(s.en.replace(/[A-Za-z]/g, '•')) + '</div>') + '</div>' +
        (open ? '<button class="mini-play" data-act="say" data-arg="' + esc(s.en) + '" aria-label="Dinle">🔊</button>' : '') +
        '</li>';
    }).join('') + '</ul>' +
      '<p class="muted small">🌱 öğreniliyor · 🌿 tekrarda · 🌳 pekişti (21+ gün kalıcı)</p>';
    setView(html);
  }

  /* ═════════════════════════ Serbest dinleme ═════════════════════════ */

  function listenSources() {
    var learned = Object.keys(state.introduced).map(function (sid) { return sentById[sid]; }).filter(Boolean)
      .sort(function (a, b) { return a.order - b.order; });
    var src = [{ id: 'learned', label: 'Öğrendiğim cümleler (' + learned.length + ')', items: learned }];
    units.forEach(function (u) {
      src.push({ id: u.id, label: u.emoji + ' Sahne: ' + u.scene.title, items: u.scene.lines.map(function (l) { return { en: l.en, tr: l.tr, who: l.who }; }) });
    });
    return src;
  }

  function renderListen() {
    if (!listenUI) {
      var cu = currentUnit();
      listenUI = { source: Object.keys(state.introduced).length ? 'learned' : cu.id, withTr: false, twice: true, shuffle: true, idx: 0, playing: false, order: null };
    }
    var L = listenUI;
    var sources = listenSources();
    var src = sources.filter(function (x) { return x.id === L.source; })[0] || sources[0];
    var items = src.items;
    var cur = items.length ? items[(L.order ? L.order[L.idx % items.length] : L.idx % items.length)] : null;
    var html = '<h1 class="page-title">Serbest dinleme</h1>' +
      '<p class="muted">Çocuklar dili binlerce saat duyarak kapar. Yürürken, yolda ya da mola verirken öğrendiğin cümleleri ve sahneleri dinle. Bu girdi, tekrar kartlarının yanında “kulak doldurma” işini yapar.</p>' +
      '<div class="card">' +
      '<label class="field"><span>Ne dinleyelim?</span><select id="listen-source">' + sources.map(function (x) {
        return '<option value="' + x.id + '"' + (x.id === src.id ? ' selected' : '') + (x.items.length ? '' : ' disabled') + '>' + esc(x.label) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="check"><input type="checkbox" id="listen-twice"' + (L.twice ? ' checked' : '') + '> Her cümleyi ikinci kez yavaş söyle</label>' +
      '<label class="check"><input type="checkbox" id="listen-tr"' + (L.withTr ? ' checked' : '') + '> Türkçesini de oku</label>' +
      '<label class="check"><input type="checkbox" id="listen-shuffle"' + (L.shuffle ? ' checked' : '') + '> Karışık sırayla</label>' +
      '</div>' +
      '<div class="card big listen-card">' +
      (cur
        ? '<div class="kicker">' + (src.id === 'learned' ? 'Cümle' : 'Sahne satırı') + ' ' + ((L.idx % items.length) + 1) + '/' + items.length + (cur.who ? ' · ' + esc(cur.who) : '') + '</div>' +
          '<div class="en-xl" id="listen-en">' + sentenceHTML(cur.en, cur.hi) + '</div><div class="tr-l" id="listen-tr-text">' + esc(cur.tr) + '</div>'
        : '<p class="muted">Henüz öğrendiğin cümle yok. Bir sahne seç ya da ilk seansını yap.</p>') +
      '</div>' +
      '<div class="cta"><div class="row">' +
      '<button class="btn primary grow" data-act="' + (L.playing ? 'listenStop' : 'listenPlay') + '"' + (items.length ? '' : ' disabled') + '>' + (L.playing ? '⏸ Durdur' : '▶ Başlat') + '</button>' +
      '<button class="btn soft" data-act="listenNext"' + (items.length ? '' : ' disabled') + '>⏭</button></div></div>' +
      (Speech.canSpeak ? '' : '<div class="banner warn">Bu tarayıcı seslendirmeyi desteklemiyor. Android\'de Chrome ile aç.</div>');
    setView(html, function () {
      var sel = document.getElementById('listen-source');
      if (sel) sel.addEventListener('change', function () { stopAll(); L.source = sel.value; L.idx = 0; L.order = null; renderListen(); });
      ['twice', 'tr', 'shuffle'].forEach(function (k) {
        var el = document.getElementById('listen-' + k);
        if (el) el.addEventListener('change', function () {
          if (k === 'twice') L.twice = el.checked;
          if (k === 'tr') L.withTr = el.checked;
          if (k === 'shuffle') { L.shuffle = el.checked; L.order = null; }
        });
      });
    });
  }

  function listenOrder(n) {
    var L = listenUI;
    if (!L.order || L.order.length !== n) {
      var idx = [];
      for (var i = 0; i < n; i++) idx.push(i);
      L.order = L.shuffle ? shuffle(idx) : idx;
    }
    return L.order;
  }

  function runListen() {
    var L = listenUI;
    var src = listenSources().filter(function (x) { return x.id === L.source; })[0];
    if (!src || !src.items.length) return;
    var items = src.items;
    var order = listenOrder(items.length);
    var myToken = ++playToken;
    L.playing = true;
    renderListen();
    function loop() {
      if (myToken !== playToken || !L.playing) return;
      var it = items[order[L.idx % items.length]];
      var en = document.getElementById('listen-en');
      var tr = document.getElementById('listen-tr-text');
      if (en) en.innerHTML = sentenceHTML(it.en, it.hi);
      if (tr) tr.textContent = it.tr;
      var k = document.querySelector('.listen-card .kicker');
      if (k) k.textContent = (src.id === 'learned' ? 'Cümle ' : 'Sahne satırı ') + ((L.idx % items.length) + 1) + '/' + items.length + (it.who ? ' · ' + it.who : '');
      say(it.en, false, it.who ? speakerPitch(it.who) : 1).then(function (fin) {
        if (myToken !== playToken) return null;
        if (!L.twice) return fin;
        return Speech.wait(700).then(function () { return myToken === playToken ? say(it.en, true) : null; });
      }).then(function () {
        if (myToken !== playToken || !L.withTr) return null;
        return Speech.wait(400).then(function () { return myToken === playToken ? sayTR(it.tr) : null; });
      }).then(function () { return Speech.wait(1300); }).then(function () {
        if (myToken !== playToken || !L.playing) return;
        L.idx = (L.idx + 1) % items.length;
        loop();
      });
    }
    loop();
  }

  /* ═════════════════════════ İlerleme ═════════════════════════ */

  var WEEKDAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

  function barChart(title, sub, rows, unit, emptyText) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.v; }).concat([1]));
    var maxIdx = -1;
    rows.forEach(function (r, i) { if (r.v === max && r.v > 0 && maxIdx < 0) maxIdx = i; });
    var total = rows.reduce(function (a, r) { return a + r.v; }, 0);
    var dense = rows.length > 7; // dar ekranda her etiketi yazma: tek günler + bugün
    return '<figure class="chart">' +
      '<figcaption><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></figcaption>' +
      '<div class="bars" role="img" aria-label="' + esc(title + ': ' + rows.map(function (r) { return r.full + ' ' + r.v; }).join(', ')) + '">' +
      rows.map(function (r, i) {
        var h = Math.round(100 * r.v / max);
        var last = i === rows.length - 1;
        var showVal = r.v > 0 && (i === maxIdx || last || (!dense && i === 0));
        var showLabel = !dense || last || (i % 2 === 1 && i < rows.length - 2);
        return '<button class="bar-col" data-act="barTip" data-arg="' + esc(r.full + ': ' + r.v + ' ' + unit) + '" aria-label="' + esc(r.full + ': ' + r.v + ' ' + unit) + '">' +
          '<span class="bar-val">' + (showVal ? r.v : '') + '</span>' +
          '<span class="bar-track"><span class="bar" style="height:' + (r.v ? Math.max(h, 3) : 0) + '%"></span></span>' +
          '<span class="bar-x">' + (showLabel ? esc(r.label) : '&nbsp;') + '</span></button>';
      }).join('') + '</div>' +
      (total === 0 && emptyText ? '<p class="chart-empty">' + esc(emptyText) + '</p>' : '') +
      '<details class="table-view"><summary>Sayılar (toplam ' + total + ')</summary><table><tbody>' +
      rows.map(function (r) { return '<tr><th scope="row">' + esc(r.full) + '</th><td>' + r.v + '</td></tr>'; }).join('') +
      '</tbody></table></details></figure>';
  }

  function renderProgress() {
    ensureKurUnlocks();
    var t = now();
    var todayIdx = F.dayIndex(t);
    var cards = cardList().filter(function (c) { return c.state !== 'new' && sentById[c.sid]; });

    // Önümüzdeki 7 gün tekrar yükü (bugün: gecikmişler dahil)
    var fc = [];
    for (var d = 0; d < 7; d++) {
      var date = new Date(F.dayStart(todayIdx + d) + 6 * 3600 * 1000);
      fc.push({ v: 0, label: d === 0 ? 'Bugün' : WEEKDAYS[date.getDay()], full: d === 0 ? 'Bugün' : date.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'short' }) });
    }
    cards.forEach(function (c) {
      var di = F.dayIndex(c.due) - todayIdx;
      if (di < 0) di = 0;
      if (di < 7) fc[di].v++;
    });

    // Son 14 gün etkinlik
    var hist = [];
    var key = Store.dayKey(t);
    var keys = [];
    for (var i = 0; i < 14; i++) { keys.unshift(key); key = Store.prevDayKey(key); }
    keys.forEach(function (k, idx) {
      var p = k.split('-');
      var dt = new Date(+p[0], +p[1] - 1, +p[2], 12);
      var dd = state.days[k] || {};
      hist.push({ v: dd.total || 0, label: idx === 13 ? 'Bugün' : String(dt.getDate()), full: dt.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'short' }) });
    });

    // 7 günlük doğruluk
    var ok7 = 0, tot7 = 0;
    keys.slice(-7).forEach(function (k) { var dd = state.days[k]; if (dd) { ok7 += dd.ok || 0; tot7 += dd.total || 0; } });

    var mature = cards.filter(function (c) { return c.kind === 'anla' && c.state === 'review' && c.S >= 21; }).length;

    var html = '<h1 class="page-title">İlerleme</h1>' +
      '<div class="stats-row">' +
      statTile('Seri', Store.currentStreak(state) + ' gün') +
      statTile('Öğrenilen cümle', Object.keys(state.introduced).length) +
      statTile('Bilinen kelime', knownWords()) +
      '</div><div class="stats-row">' +
      statTile('Pekişen cümle', mature) +
      statTile('Doğruluk (7 gün)', tot7 ? '%' + Math.round(100 * ok7 / tot7) : '—') +
      statTile('Kur kartları', cards.filter(function (c) { return c.kind === 'kur'; }).length) +
      '</div>' +
      barChart('Önümüzdeki 7 gün', 'tekrar sırası gelecek kart', fc, 'kart', 'Bu hafta tekrar sırası gelen kart yok.') +
      barChart('Son 14 gün', 'günlük cevap sayısı', hist, 'cevap', 'Henüz cevap yok — ilk seansınla başlar.') +
      '<h2 class="section-title">Üniteler</h2><div class="list">' +
      units.map(function (u) {
        var p = unitProgress(u);
        return '<a class="unit-mini" href="#/unite/' + u.id + '"><span>' + esc(u.emoji) + '</span><span class="grow">' + esc(u.title) +
          '<span class="seg"><span class="seg-intro" style="width:' + Math.round(100 * p.intro / p.total) + '%"></span><span class="seg-mature" style="width:' + Math.round(100 * p.mature / p.total) + '%"></span></span></span>' +
          '<small>' + p.intro + '/' + p.total + '</small></a>';
      }).join('') + '</div>' +
      '<p class="muted small"><span class="key key-intro"></span> tanıtılan · <span class="key key-mature"></span> pekişen (21+ gün kalıcı)</p>' +
      '<p class="muted small">Kalıcılık (S): hatırlama olasılığının %90\'a düştüğü gün sayısı. Algoritma: FSRS-5, hedef hatırlama %' + Math.round(S().retention * 100) + '.</p>';
    setView(html);
  }

  /* ═════════════════════════ Ayarlar ═════════════════════════ */

  function renderSettings() {
    var st = S();
    var voices = Speech.voicesFor(pack.ttsLang);
    function opt(v, label, cur) { return '<option value="' + v + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + esc(label) + '</option>'; }
    var html = '<h1 class="page-title">Ayarlar</h1>' +
      '<div class="card form">' +
      '<label class="field"><span>Günlük yeni cümle</span><select data-set="newPerDay" data-num="1">' +
      [4, 6, 8, 10, 12, 15, 20].map(function (n) { return opt(n, n + ' cümle' + (n === 8 ? ' (önerilen)' : ''), st.newPerDay); }).join('') + '</select></label>' +
      '<label class="field"><span>Hedef hatırlama</span><select data-set="retention" data-num="1">' +
      opt(0.85, '%85 — daha az tekrar', st.retention) + opt(0.9, '%90 — dengeli (önerilen)', st.retention) + opt(0.95, '%95 — daha çok tekrar', st.retention) + '</select></label>' +
      '<label class="field"><span>Gölgeleme cümlesi (seans sonu)</span><select data-set="shadowCount" data-num="1">' +
      [0, 2, 4, 6].map(function (n) { return opt(n, n ? n + ' cümle' : 'Kapalı', st.shadowCount); }).join('') + '</select></label>' +
      '</div>' +
      '<div class="card form"><h3>Ses</h3>' +
      (Speech.canSpeak ? '' : '<div class="banner warn">Bu tarayıcı seslendirmeyi desteklemiyor.</div>') +
      '<label class="field"><span>İngilizce ses</span><select data-set="voiceURI">' + opt('', 'Otomatik (en iyisi)', st.voiceURI) +
      voices.map(function (v) { return opt(v.voiceURI, v.name + ' (' + v.lang + ')', st.voiceURI); }).join('') + '</select></label>' +
      '<label class="field"><span>Konuşma hızı: <b id="rate-val">' + st.rate.toFixed(2) + '</b></span><input type="range" min="0.6" max="1.2" step="0.05" value="' + st.rate + '" data-set="rate" data-num="1"></label>' +
      '<label class="field"><span>Yavaş mod hızı: <b id="slow-val">' + st.slowRate.toFixed(2) + '</b></span><input type="range" min="0.4" max="0.9" step="0.05" value="' + st.slowRate + '" data-set="slowRate" data-num="1"></label>' +
      '<label class="check"><input type="checkbox" data-set="autoplay"' + (st.autoplay ? ' checked' : '') + '> Kartlarda otomatik seslendir</label>' +
      '<label class="check"><input type="checkbox" data-set="listenFirst"' + (st.listenFirst ? ' checked' : '') + '> Önce sadece dinle (yazı ilk başta gizli)</label>' +
      '<button class="btn soft" data-act="testVoice">🔊 Sesi dene</button>' +
      '<p class="muted small">Konuşma tanıma: ' + (Speech.canListen ? '✅ destekleniyor' : '❌ bu tarayıcıda yok (Android\'de Chrome kullan)') + '</p>' +
      '</div>' +
      '<div class="card form"><h3>Görünüm</h3>' +
      '<label class="field"><span>Tema</span><select data-set="theme">' + opt('auto', 'Sisteme uy', st.theme) + opt('dark', 'Koyu', st.theme) + opt('light', 'Açık', st.theme) + '</select></label>' +
      '</div>' +
      '<div class="card form"><h3>Kayıt</h3>' +
      '<p class="muted small">İlerlemen yalnızca bu cihazda, tarayıcıda saklanır. Telefon değiştirirken ya da tarayıcı verisini silmeden önce yedek al.</p>' +
      '<div class="row wrap"><button class="btn soft" data-act="export">⬇️ Yedekle</button>' +
      '<label class="btn soft file-btn">⬆️ Geri yükle<input type="file" accept="application/json,.json" id="import-file" hidden></label>' +
      '<button class="btn danger" data-act="reset">' + (confirmReset ? 'Emin misin? Evet, sıfırla' : 'Sıfırla') + '</button></div>' +
      '</div>' +
      '<div class="grid2">' +
      '<a class="card link" href="#/yontem"><span class="big-emoji">🧠</span><b>Yöntem</b><small>Bilimsel temel</small></a>' +
      '<a class="card link" href="#/cumlelerim"><span class="big-emoji">✍️</span><b>Kendi cümlelerim</b><small>' + state.custom.length + ' cümle</small></a>' +
      '</div>' +
      '<p class="muted small center">Dil Koçu v' + VERSION + ' · <a href="' + REPO_URL + '" target="_blank" rel="noopener">GitHub</a></p>';
    setView(html, function () {
      var file = document.getElementById('import-file');
      if (file) file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () {
          try {
            state = Store.importJSON(String(rd.result));
            indexContent();
            save();
            applyTheme();
            toast('Yedek geri yüklendi ✅');
            renderSettings();
          } catch (e) { toast('Yüklenemedi: ' + e.message, 4000); }
        };
        rd.readAsText(f);
      });
    });
  }

  function onSettingChange(el) {
    var key = el.getAttribute('data-set');
    var val = el.type === 'checkbox' ? el.checked : el.value;
    if (el.getAttribute('data-num')) val = parseFloat(val);
    state.settings[key] = val;
    save();
    if (key === 'theme') applyTheme();
    if (key === 'rate') { var r = document.getElementById('rate-val'); if (r) r.textContent = val.toFixed(2); }
    if (key === 'slowRate') { var s2 = document.getElementById('slow-val'); if (s2) s2.textContent = val.toFixed(2); }
  }

  function applyTheme() {
    var t = S().theme;
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
  }

  /* ═════════════════════════ Kendi cümlelerim ═════════════════════════ */

  function renderCustom() {
    var html = '<a class="back" href="#/">‹ Bugün</a><h1 class="page-title">Kendi cümlelerim</h1>' +
      '<p class="muted">Kendi hayatından cümleler en kalıcı olanlardır. İşte, evde, yolda gerçekten söylediğin bir cümleyi ekle; bir sonraki seansta öncelikli olarak öğretilir.</p>' +
      '<form class="card form" id="custom-form">' +
      '<label class="field"><span>İngilizce cümle *</span><input name="en" required maxlength="160" placeholder="I work at a hospital." autocomplete="off"></label>' +
      '<label class="field"><span>Türkçesi *</span><input name="tr" required maxlength="160" placeholder="Bir hastanede çalışıyorum." autocomplete="off"></label>' +
      '<label class="field"><span>Hedef parça (isteğe bağlı)</span><input name="hi" maxlength="80" placeholder="Cümlenin içinden, ör. at a hospital" autocomplete="off"></label>' +
      '<label class="field"><span>Emoji (isteğe bağlı)</span><input name="emoji" maxlength="8" placeholder="🏥" autocomplete="off"></label>' +
      '<button class="btn primary block" type="submit">Ekle</button>' +
      '<p class="muted small">İpucu: Cümleyi doğru yazdığından emin değilsen önce bir sözlükten ya da öğretmeninden kontrol et.</p>' +
      '</form>';
    if (state.custom.length) {
      html += '<ul class="sentence-list">' + state.custom.map(function (s) {
        var st = sentenceStatus(s.id);
        return '<li><span class="st">' + st.icon + '</span><div class="grow"><div class="en">' + sentenceHTML(s.en, s.hi) + '</div><div class="tr">' + esc(s.tr) + '</div></div>' +
          '<button class="mini-play" data-act="say" data-arg="' + esc(s.en) + '" aria-label="Dinle">🔊</button>' +
          '<button class="mini-play" data-act="delCustom" data-arg="' + s.id + '" aria-label="Sil">🗑️</button></li>';
      }).join('') + '</ul>';
    }
    setView(html, function () {
      var form = document.getElementById('custom-form');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(form);
        var en = String(fd.get('en') || '').trim().replace(/\s+/g, ' ');
        var tr = String(fd.get('tr') || '').trim();
        var hi = String(fd.get('hi') || '').trim();
        var emoji = String(fd.get('emoji') || '').trim() || '✍️';
        if (!en || !tr) { toast('İngilizce ve Türkçe alanları gerekli.'); return; }
        if (!/[A-Za-z]/.test(en)) { toast('İngilizce cümlede harf yok gibi görünüyor.'); return; }
        if (hi && en.indexOf(hi) < 0) { toast('Hedef parça cümlenin içinde birebir geçmeli.'); return; }
        if (!hi) hi = en.replace(/[.!?]+$/, '');
        var s = { id: 'c' + Date.now().toString(36), en: en, tr: tr, hi: hi, emoji: emoji };
        state.custom.push(s);
        indexContent();
        save();
        toast('Eklendi ✅ Yeni cümle sırasının en başına koydum.');
        renderCustom();
      });
    });
  }

  /* ═════════════════════════ Yöntem ═════════════════════════ */

  function renderMethod() {
    var blocks = [
      ['👂', 'Önce dinle, sonra konuş',
        'Bebekler konuşmadan önce aylarca dinler. Kendisine doğrudan konuşulan çocukların kelime dağarcığı daha hızlı büyür; yalnızca kulak misafiri olunan konuşma bu etkiyi göstermez (Weisleder ve Fernald, 2013). Bu yüzden her ünite sana hitap eden bir sahneyle başlar ve kartlar önce “anlama” yönündedir.'],
      ['🧩', 'Kalıplarla başla',
        'Çocukların ilk cümleleri kurallardan değil, somut kalıplardan doğar: “What’s that?”, “More ___” gibi (Tomasello). Annelerin çocuklarına söylediklerinin yaklaşık yarısı 52 kalıptan biriyle başlıyor (Cameron-Faulkner vd., 2003). Her ünite bir kalıp ve onun varyasyonlarıdır: kalıp sabit, boşluğa gelen kelime değişir.'],
      ['➕', 'Her cümlede tek yenilik (i+1)',
        'Her yeni cümlede bilmediğin kelimeler yalnızca vurgulu “hedef parçada” olur; geri kalanı tanıdıktır. Metindeki kelimelerin %95–98’ini bilmek rahat anlamanın eşiği olarak kabul edilir (Hu ve Nation, 2000). Bu kural, içerik testlerinde otomatik denetlenir.'],
      ['🔁', 'Hatırlamaya zorlan, tekrarları yay',
        'Öğrenme biliminde en sağlam iki teknik kendini test etmek ve tekrarları zamana yaymaktır (Dunlosky vd., 2013). İkinci dil çalışmalarının meta-analizi de aralıklı çalışmanın orta-büyük etkisini gösteriyor (Kim ve Webb, 2022). Zamanlamayı Anki’nin de kullandığı FSRS-5 algoritması yapar: her kartı unutmak üzereyken karşına çıkarır.'],
      ['🎯', 'Anlamadan üretime, kademe kademe',
        'Bir cümleyi önce dinleyip anlarsın. Ancak bir kez aralıklı tekrarda hatırladıktan sonra onu kurmaya geçersin: önce kelimeleri dizersin, sonra boşluğu kendin doldurursun, en sonunda cümlenin tamamını söyler ya da yazarsın. Zorluk, hafızan güçlendikçe artar.'],
      ['🧠', 'Yetişkin avantajını kullan',
        'Dilbilgisi öğrenme becerisi yaklaşık 17–18 yaşına kadar çok güçlü kalıyor, sonra yavaşça azalıyor (Hartshorne vd., 2018). Yani yetişkin bir çocuk gibi sadece maruz kalarak öğrenmeyi bekleyemez. Ama okuma-yazma ve açık bilgi avantajı var: açık öğretim örtük öğretimden daha etkili bulunmuş (Norris ve Ortega, 2000). Bu yüzden önce örnekleri duyarsın, sonra kısa “Kalıbı fark et” notunu okursun.'],
      ['🗣️', 'Gölgeleme',
        'Duyduğunu aynı ritim ve tonla hemen tekrar etmek anlaşılırlığı, akıcılığı ve tonlamayı geliştiriyor (gölgeleme üzerine sistematik derleme, Oxford 2024). Her seans 3–4 cümlelik gölgelemeyle biter; konuşma tanıma sana kelime kelime geri bildirim verir.'],
      ['📝', 'Cümle mi, kelime mi?',
        'İkisi birden: tek başına kelime kartları biçimi ezberlemede verimli, bağlam ise kullanımı ve aktarımı güçlendiriyor. Dil Koçu’nda öğrenme birimi cümledir ama her cümlenin tek bir hedef parçası vardır ve boşluk doldurma doğrudan o parçayı sorar.']
    ];
    var html = '<a class="back" href="#/">‹ Bugün</a><h1 class="page-title">Yöntem</h1>' +
      '<p class="muted">Dil Koçu iki şeyi birleştirir: çocukların dili <b>nasıl</b> kaptığı ve yetişkin beyninin <b>neyi</b> en verimli hatırladığı.</p>' +
      blocks.map(function (b) {
        return '<div class="card method"><div class="method-emoji">' + b[0] + '</div><div><h3>' + esc(b[1]) + '</h3><p>' + esc(b[2]) + '</p></div></div>';
      }).join('') +
      '<div class="card"><h3>Günlük öneri</h3><p>Her gün 15–20 dakika. Uzun ve seyrek değil, kısa ve her gün. Tekrarları kaçırırsan uygulama sırayı korur; dönünce kaldığın yerden devam edersin.</p></div>' +
      '<p class="muted small">Kaynakların tamamı ve ayrıntılar: <a href="' + REPO_URL + '/blob/main/docs/YONTEM.md" target="_blank" rel="noopener">docs/YONTEM.md</a></p>';
    setView(html);
  }

  /* ═════════════════════════ Sözlük penceresi ═════════════════════════ */

  function openGloss(key) {
    var meaning = gloss[key];
    if (!meaning && /s$/.test(key)) meaning = gloss[key.replace(/s$/, '')];
    var sheet = document.getElementById('sheet');
    var display = key;
    sheet.innerHTML = '<div class="sheet-grab" aria-hidden="true"></div>' +
      '<div class="sheet-head"><h3 id="sheet-title">' + esc(display) + '</h3>' +
      '<button class="icon-btn" data-act="closeSheet" aria-label="Kapat">✕</button></div>' +
      '<p class="gloss">' + (meaning ? esc(meaning) : '<span class="muted">Sözlükte yok.</span>') + '</p>' +
      '<div class="row"><button class="btn soft" data-act="say" data-arg="' + esc(display) + '">🔊 Dinle</button>' +
      '<button class="btn soft" data-act="saySlow" data-arg="' + esc(display) + '">🐢 Yavaş</button></div>';
    sheet.hidden = false;
    document.getElementById('sheet-backdrop').hidden = false;
    say(display);
  }

  function closeSheet() {
    document.getElementById('sheet').hidden = true;
    document.getElementById('sheet-backdrop').hidden = true;
  }

  /* ═════════════════════════ Eylemler ═════════════════════════ */

  var actions = {
    start: function () { startSession(); },
    extraNew: function () { startSession(5); },
    resume: function () { go('#/seans'); },
    home: function () { go('#/'); },
    endSession: function () {
      if (session && session.answered + session.newCount > 0) {
        session.pi = session.phases.length - 1;
        renderSession();
      } else { session = null; go('#/'); }
    },
    next: function () { advance(); },
    say: function (arg) { say(arg); },
    saySlow: function (arg) { say(arg, true); },
    gloss: function (arg) { openGloss(arg); },
    closeSheet: function () { closeSheet(); },
    toast: function (arg) { toast(arg); },
    barTip: function (arg) { toast(arg); },

    scenePlay: function (arg) { playScene(arg); },
    sceneStop: function () {
      playToken++; Speech.stop();
      var b = document.getElementById('scene-play');
      if (b) { b.textContent = '▶ Hepsini dinle'; b.setAttribute('data-act', 'scenePlay'); }
      document.querySelectorAll('#scene .bubble.playing').forEach(function (x) { x.classList.remove('playing'); });
    },
    sceneLine: function (arg) {
      var p = arg.split(':');
      var u = unitById[p[0]];
      var l = u && u.scene.lines[+p[1]];
      if (!l) return;
      playToken++;
      var pb = document.getElementById('scene-play');
      if (pb) { pb.textContent = '▶ Hepsini dinle'; pb.setAttribute('data-act', 'scenePlay'); }
      document.querySelectorAll('#scene .bubble').forEach(function (b) { b.classList.toggle('playing', b.getAttribute('data-line') === p[1]); });
      say(l.en, ui.sceneSlow, speakerPitch(l.who)).then(function () {
        var el = document.querySelector('#scene .bubble[data-line="' + p[1] + '"]');
        if (el) el.classList.remove('playing');
      });
    },
    sceneSlow: function (arg, el) {
      ui.sceneSlow = !ui.sceneSlow;
      el.setAttribute('aria-pressed', ui.sceneSlow ? 'true' : 'false');
    },
    sceneText: function (arg, el) {
      var sc = document.getElementById('scene');
      if (!sc) return;
      var hidden = sc.classList.toggle('hide-text');
      ui.hideText = hidden;
      el.textContent = hidden ? '👀 Yazıyı göster' : '🙈 Yazıyı gizle';
    },
    sceneTr: function (arg, el) {
      var sc = document.getElementById('scene');
      if (!sc) return;
      ui.sceneTr = sc.classList.toggle('show-tr');
      el.setAttribute('aria-pressed', ui.sceneTr ? 'true' : 'false');
    },
    sceneDone: function (arg) {
      state.scenesHeard[arg] = now();
      save();
      advance();
    },
    noteDone: function (arg) {
      state.notesSeen[arg] = true;
      save();
      advance();
    },

    showText: function () { ui.showText = true; ui.usedHint = true; ui.autoplayed = true; renderSession(); },
    reveal: function () { ui.revealed = true; ui.autoplayed = true; renderSession(); },
    rate: function (arg) { rate(+arg); },

    tilePick: function (arg) {
      var t = ui.tiles.pool[+arg];
      if (!t || t.used) return;
      t.used = true;
      ui.tiles.answer.push(+arg);
      var pos = ui.tiles.answer.length - 1;
      var want = ui.tiles.target[pos];
      if (want !== undefined && t.w.toLowerCase() !== want.toLowerCase()) ui.tileMistakes = (ui.tileMistakes || 0) + 1;
      ui.autoplayed = true;
      renderSession();
    },
    tileBack: function (arg) {
      var k = +arg;
      var pi = ui.tiles.answer[k];
      ui.tiles.answer.splice(k, 1);
      if (ui.tiles.pool[pi]) ui.tiles.pool[pi].used = false;
      ui.autoplayed = true;
      renderSession();
    },
    tileClear: function () {
      ui.tiles.answer = [];
      ui.tiles.pool.forEach(function (t) { t.used = false; });
      renderSession();
    },
    hint: function () {
      var item = curPhase().queue[0];
      var s = sentById[state.cards[item.id].sid];
      ui.hints = (ui.hints || 0) + 1;
      var shown = s.hi.slice(0, ui.hints);
      ui.hintText = shown + s.hi.slice(ui.hints).replace(/[A-Za-z]/g, '_');
      var inp = document.getElementById('answer');
      if (inp) ui.input = inp.value;
      renderSession();
    },
    check: function () {
      var inp = document.getElementById('answer');
      if (inp) ui.input = inp.value;
      checkKur();
    },
    giveUp: function () {
      ui.result = { ok: false };
      ui.checked = true;
      ui.suggested = 1;
      renderSession();
    },
    micAnswer: function () {
      listenInto('mic-btn').then(function (res) {
        if (res.error) { toast(micErrorText(res.error), 3500); return; }
        var item = curPhase().queue[0];
        var s = sentById[state.cards[item.id].sid];
        var best = T.bestOf(s.en, res.alternatives);
        ui.input = best ? best.said : res.alternatives[0];
        var inp = document.getElementById('answer');
        if (inp) inp.value = ui.input;
        checkKur();
      });
    },
    micShadow: function () {
      var ph = curPhase();
      var s = ph.items[ph.i];
      listenInto('mic-btn', 'mic-status').then(function (res) {
        if (res.error) { ui.shadowResult = { error: res.error }; }
        else {
          var best = T.bestOf(s.en, res.alternatives);
          ui.shadowResult = best;
          session.shadow.push(best.score);
          var ds = Store.day(state);
          ds.shadow++;
          ds.shadowSum += best.score;
          Store.touchStreak(state);
          save();
        }
        ui.autoplayed = true;
        renderSession();
      });
    },
    shadowNext: function () {
      var ph = curPhase();
      ph.i++;
      session.key++;
      ui = { sceneTr: ui.sceneTr, sceneSlow: ui.sceneSlow };
      renderSession();
    },

    listenPlay: function () { runListen(); },
    listenStop: function () { stopAll(); renderListen(); },
    listenNext: function () {
      var L = listenUI;
      var playing = L.playing;
      stopAll();
      L.idx++;
      if (playing) runListen(); else renderListen();
    },

    testVoice: function () { say("Hi! I'm your language coach. Let's learn English together."); },
    export: function () {
      var blob = new Blob([Store.exportJSON(state)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dilkocu-yedek-' + Store.dayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('Yedek dosyası indirildi.');
    },
    reset: function () {
      if (!confirmReset) {
        confirmReset = true;
        renderSettings();
        setTimeout(function () { if (confirmReset) { confirmReset = false; if (parseRoute().name === 'ayarlar') renderSettings(); } }, 6000);
        return;
      }
      confirmReset = false;
      state = Store.reset();
      session = null;
      ui = {};
      listenUI = null;
      indexContent();
      save();
      applyTheme();
      toast('Tüm ilerleme sıfırlandı.');
      go('#/');
    },
    delCustom: function (arg) {
      state.custom = state.custom.filter(function (s) { return s.id !== arg; });
      delete state.cards[arg + ':a'];
      delete state.cards[arg + ':k'];
      delete state.introduced[arg];
      indexContent();
      save();
      renderCustom();
    }
  };

  // Akışı ilerleten düğmelerde çift dokunma, bir sonraki kartı yanlışlıkla geçmesin
  var FLOW_ACTIONS = { next: 1, rate: 1, reveal: 1, sceneDone: 1, noteDone: 1, shadowNext: 1, check: 1, giveUp: 1, start: 1 };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var name = el.getAttribute('data-act');
    var fn = actions[name];
    if (!fn) return;
    e.preventDefault();
    if (FLOW_ACTIONS[name] && Date.now() - lastRenderAt < 350) return;
    fn(el.getAttribute('data-arg'), el, e);
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute('data-set')) onSettingChange(el);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSheet();
  });

  window.addEventListener('hashchange', function () { closeSheet(); route(); });

  Speech.onVoices(function () {
    if (parseRoute().name === 'ayarlar' && !document.activeElement.matches('select, input')) renderSettings();
  });

  /* ═════════════════════════ Başlat ═════════════════════════ */

  indexContent();
  applyTheme();
  route();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* çevrimdışı önbellek isteğe bağlı */ });
    });
  }

  // Test ve hata ayıklama için küçük bir pencere
  window.DilKocu = {
    version: VERSION,
    state: function () { return state; },
    session: function () { return session; },
    reindex: indexContent
  };
})();
