/*
 * Dil Koçu — kayıt katmanı
 * Tüm ilerleme cihazda (localStorage) tutulur; sunucu yok, hesap yok.
 * Ayarlar ekranından JSON olarak yedeklenip geri yüklenebilir.
 */
(function (root) {
  'use strict';

  var KEY = 'dilkocu.v1';
  var VERSION = 1;
  var memoryFallback = null;
  var persistent = true;

  function defaultSettings() {
    return {
      newPerDay: 8,          // günlük yeni cümle
      maxReviews: 150,       // günlük tekrar üst sınırı
      retention: 0.9,        // hedef hatırlama oranı
      rate: 0.9,             // konuşma hızı
      slowRate: 0.65,        // yavaş mod
      voiceURI: '',
      autoplay: true,
      listenFirst: true,     // önce sadece dinle (metin gizli)
      theme: 'auto',
      shadowCount: 4
    };
  }

  function defaultState() {
    return {
      version: VERSION,
      lang: 'en',
      createdAt: Date.now(),
      settings: defaultSettings(),
      cards: {},          // kartId → FSRS kartı
      introduced: {},     // cümleId → ilk görülme zamanı
      scenesHeard: {},    // üniteId → son dinlenme zamanı
      notesSeen: {},      // üniteId → not görüldü mü
      custom: [],         // kendi cümleleri [{id, en, tr, hi, emoji}]
      days: {},           // 'YYYY-MM-DD' → günlük istatistik
      log: [],            // son cevaplar [{t, c, g}]
      streak: { count: 0, lastDay: null }
    };
  }

  function migrate(s) {
    var d = defaultState();
    if (!s || typeof s !== 'object') return d;
    var out = {};
    for (var k in d) out[k] = (s[k] !== undefined && s[k] !== null) ? s[k] : d[k];
    var st = d.settings;
    for (var j in s.settings || {}) st[j] = s.settings[j];
    out.settings = st;
    if (!Array.isArray(out.custom)) out.custom = [];
    if (!Array.isArray(out.log)) out.log = [];
    out.version = VERSION;
    return out;
  }

  function load() {
    try {
      var raw = root.localStorage.getItem(KEY);
      if (!raw) return defaultState();
      return migrate(JSON.parse(raw));
    } catch (e) {
      persistent = false;
      return memoryFallback ? memoryFallback : defaultState();
    }
  }

  function save(state) {
    if (state.log.length > 4000) state.log = state.log.slice(-3000);
    try {
      root.localStorage.setItem(KEY, JSON.stringify(state));
      persistent = true;
      return true;
    } catch (e) {
      persistent = false;
      memoryFallback = state;
      return false;
    }
  }

  function isPersistent() { return persistent; }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /** 04:00'te dönen yerel gün anahtarı. */
  function dayKey(ts) {
    var d = new Date((ts || Date.now()) - 4 * 3600 * 1000);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function day(state, key) {
    key = key || dayKey();
    if (!state.days[key]) state.days[key] = { rev: 0, newS: 0, newK: 0, ok: 0, total: 0, ms: 0, shadow: 0, shadowSum: 0 };
    return state.days[key];
  }

  function prevDayKey(key) {
    var p = key.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2], 12);
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /** Bugün çalışıldıysa seriyi günceller. */
  function touchStreak(state) {
    var today = dayKey();
    var s = state.streak || { count: 0, lastDay: null };
    if (s.lastDay === today) return s.count;
    s.count = (s.lastDay === prevDayKey(today)) ? s.count + 1 : 1;
    s.lastDay = today;
    state.streak = s;
    return s.count;
  }

  /** Bugün ya da dün çalışılmadıysa seri bozulmuş sayılır. */
  function currentStreak(state) {
    var s = state.streak || {};
    var today = dayKey();
    if (s.lastDay === today || s.lastDay === prevDayKey(today)) return s.count || 0;
    return 0;
  }

  function exportJSON(state) {
    return JSON.stringify({ app: 'dilkocu', exportedAt: new Date().toISOString(), state: state }, null, 1);
  }

  function importJSON(text) {
    var obj = JSON.parse(text);
    var s = obj && obj.app === 'dilkocu' ? obj.state : obj;
    if (!s || typeof s !== 'object' || !s.cards || !s.settings) throw new Error('Bu dosya bir Dil Koçu yedeği değil.');
    return migrate(s);
  }

  function reset() {
    try { root.localStorage.removeItem(KEY); } catch (e) { /* yok say */ }
    memoryFallback = null;
    return defaultState();
  }

  var api = {
    KEY: KEY,
    load: load,
    save: save,
    reset: reset,
    isPersistent: isPersistent,
    defaultState: defaultState,
    defaultSettings: defaultSettings,
    migrate: migrate,
    dayKey: dayKey,
    prevDayKey: prevDayKey,
    day: day,
    touchStreak: touchStreak,
    currentStreak: currentStreak,
    exportJSON: exportJSON,
    importJSON: importJSON
  };

  root.DKStore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
