/*
 * Dil Koçu — ses katmanı
 *  - Seslendirme: Web Speech API · speechSynthesis (cihazın kendi sesleri, internet gerekmez çoğu zaman)
 *  - Konuşma tanıma: SpeechRecognition / webkitSpeechRecognition (Android'de Chrome'da çalışır)
 * Not: Android WebView (APK sarmalayıcılar) bu API'leri açmaz; uygulamayı Chrome'da aç ya da ana ekrana ekle.
 */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var Recognition = root.SpeechRecognition || root.webkitSpeechRecognition || null;
  var voices = [];
  var currentUtterance = null; // Chrome'da çöp toplayıcı 'end' olayını yutmasın diye referans tutulur
  var currentRec = null;
  var playToken = 0;
  var listeners = [];

  function loadVoices() {
    if (!synth) return voices;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    listeners.forEach(function (fn) { try { fn(voices); } catch (e) { /* yok say */ } });
    return voices;
  }

  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
    else synth.onvoiceschanged = loadVoices;
  }

  function onVoices(fn) { listeners.push(fn); }

  function voicesFor(langPrefix) {
    var p = String(langPrefix || 'en').toLowerCase().slice(0, 2);
    return voices.filter(function (v) { return String(v.lang || '').toLowerCase().replace('_', '-').indexOf(p) === 0; });
  }

  function pickVoice(lang, preferURI) {
    var list = voicesFor(lang);
    if (!list.length) return null;
    if (preferURI) {
      for (var i = 0; i < list.length; i++) if (list[i].voiceURI === preferURI) return list[i];
    }
    var want = String(lang || '').toLowerCase().replace('_', '-');
    function score(v) {
      var s = 0;
      var l = String(v.lang || '').toLowerCase().replace('_', '-');
      if (l === want) s += 4;
      if (/google|natural|neural|enhanced|premium/i.test(v.name)) s += 3;
      if (v.localService) s += 1;
      if (v['default']) s += 1;
      return s;
    }
    return list.slice().sort(function (a, b) { return score(b) - score(a); })[0];
  }

  function stop() {
    playToken++;
    if (synth) { try { synth.cancel(); } catch (e) { /* yok say */ } }
  }

  /**
   * Metni seslendirir. Promise, konuşma bitince (ya da güvenlik zaman aşımında) çözülür.
   * opts: {lang, rate, pitch, voiceURI}
   */
  function speak(text, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!synth || !text) { resolve(false); return; }
      var myToken = ++playToken;
      try { synth.cancel(); } catch (e) { /* yok say */ }
      var u = new root.SpeechSynthesisUtterance(String(text));
      u.lang = opts.lang || 'en-US';
      u.rate = opts.rate || 0.9;
      u.pitch = opts.pitch || 1;
      var v = pickVoice(u.lang, opts.voiceURI);
      if (v) u.voice = v;
      var done = false;
      var words = String(text).split(/\s+/).length;
      var guardMs = Math.max(2500, (words * 600) / (u.rate || 1) + 2500);
      var guard = setTimeout(finish, guardMs);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(guard);
        if (currentUtterance === u) currentUtterance = null;
        resolve(myToken === playToken);
      }
      u.onend = finish;
      u.onerror = finish;
      currentUtterance = u;
      // Chrome'da cancel()'dan hemen sonra speak() bazen sessiz kalır; küçük gecikme
      setTimeout(function () {
        if (myToken !== playToken) { finish(); return; }
        try { synth.speak(u); if (synth.paused) synth.resume(); } catch (e) { finish(); }
      }, 60);
    });
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /** Konuşma tanıma: {alternatives:[...]} ya da {error:'...'} döndürür. */
  function listen(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (!Recognition) { resolve({ error: 'unsupported' }); return; }
      stop();
      var rec;
      try { rec = new Recognition(); } catch (e) { resolve({ error: 'unsupported' }); return; }
      rec.lang = opts.lang || 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.maxAlternatives = 5;
      var alts = [];
      var err = null;
      var finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        if (currentRec === rec) currentRec = null;
        if (alts.length) resolve({ alternatives: alts });
        else resolve({ error: err || 'no-speech' });
      }
      rec.onresult = function (e) {
        for (var i = e.resultIndex || 0; i < e.results.length; i++) {
          var r = e.results[i];
          for (var j = 0; j < r.length; j++) {
            var t = String(r[j].transcript || '').trim();
            if (t && alts.indexOf(t) < 0) alts.push(t);
          }
        }
      };
      rec.onerror = function (e) { err = (e && e.error) || 'error'; };
      rec.onend = finish;
      currentRec = rec;
      try { rec.start(); } catch (e2) { err = 'start'; finish(); }
      setTimeout(function () { if (!finished) { try { rec.stop(); } catch (e3) { /* yok say */ } } }, opts.maxMs || 9000);
    });
  }

  function stopListening() {
    if (currentRec) { try { currentRec.stop(); } catch (e) { /* yok say */ } }
  }

  var api = {
    canSpeak: !!synth,
    canListen: !!Recognition,
    speak: speak,
    stop: stop,
    wait: wait,
    listen: listen,
    stopListening: stopListening,
    voices: function () { return voices; },
    voicesFor: voicesFor,
    pickVoice: pickVoice,
    onVoices: onVoices,
    reloadVoices: loadVoices
  };

  root.DKSpeech = api;
})(typeof window !== 'undefined' ? window : globalThis);
