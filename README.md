# Dil Koçu 🗣️

Çocukların dili kapma yolunu öğrenme biliminin en güçlü araçlarıyla birleştiren, **cümle temelli** bir İngilizce koçu.
Kurulum ve hesap gerekmez. Telefonda Chrome'da açılır, ana ekrana eklenir, internet yokken de çalışır.

**Uygulama:** <https://malisah61.github.io/dilkocu/>

---

## Cümle bazlı mı? Evet, ama üç şartla

1. **Her cümlede tek yenilik (i+1).** Yeni cümlede bilmediğin kelimelerin hepsi vurgulu "hedef parçada" toplanır,
   geri kalanı tanıdıktır. Bu kural testlerle otomatik denetlenir.
2. **Cümleler bir sahneden gelir.** Çocuklar dili kelime listesinden değil, kendilerine söylenen konuşmalardan kapar.
   Her ünite kısa bir diyalogla başlar, cümleler bu diyalogdan alınır.
3. **Okumak değil, hatırlamak.** Her kart bir hatırlama denemesidir. Tekrar zamanını FSRS-5 algoritması hesaplar.
   Zorluk kademeli artar: **anla → kelimeleri diz → boşluğu doldur → cümlenin tamamını söyle/yaz**.

Neden böyle olduğu, kaynaklarıyla birlikte: **[docs/YONTEM.md](docs/YONTEM.md)**

## Günlük seans (15–20 dakika)

| Adım | Ne yaparsın | Neden |
|---|---|---|
| 🔁 **Tekrar** | Vadesi gelen kartlar, karışık sırayla | Aralıklı hatırlama, öğrenme biliminin en güçlü tekniği |
| 👂 **Yeni** | Sahneyi önce sadece dinle → kalıbı fark et → yeni cümleler | Çocuklar önce duyar; yetişkin kuralla sabitler |
| 🧩 **Kur** | Anladığın cümleleri Türkçeden kendin kurarsın | Anlamadan üretim olmaz; üretim eksiğini gösterir |
| 🗣️ **Konuş** | 3–4 cümleyi gölgele, konuşma tanıma geri bildirim versin | Gölgeleme akıcılığı ve tonlamayı geliştirir |

## Özellikler

- **12 ünite · 120 cümle · 12 sahne (A0 → A1).** Her ünite çocukların ilk dilinde de görülen bir kalıp üzerine kurulu:
  `I'm ___` · `Are you ___?` · `What's this?` · `I want ___` · `Can I have ___?` · `Where is ___?` · `Let's ___` ·
  `I like ___` · `I can ___` · `I ___ every day` · `I'm going to ___` · `What did you do?`
- **FSRS-5 aralıklı tekrar** (Anki'nin de kullandığı algoritma), hedef hatırlama oranı ayarlanabilir.
- **Kademeli kartlar:** "kur" kartı, cümle bir kez aralıklı tekrarda anlaşıldıktan sonra açılır.
- **Seslendirme** (normal ve 🐢 yavaş), **konuşma tanıma** ile kelime kelime geri bildirim.
- **Kelimeye dokun → Türkçe anlamı** (sahnelerde ve tüm cümlelerde).
- **Serbest dinleme:** öğrendiğin cümleleri ya da sahneleri art arda dinle; istersen Türkçesiyle birlikte. Yolda, yürürken.
- **Kendi cümlelerim:** hayatından cümleler ekle, sıradaki yeni cümlelerin başına geçer.
- **İlerleme:** seri, öğrenilen/pekişen cümle, bilinen kelime, 7 günlük tekrar yükü, 14 günlük etkinlik.
- **PWA:** ana ekrana eklenir, çevrimdışı çalışır. Koyu/açık tema. Gün, gece çalışanlar için **04:00'te** döner.
- **Gizlilik:** tüm veriler yalnızca cihazında (localStorage). Ayarlar → Yedekle ile JSON yedeği alınır.

## Telefona kurulum

1. Bağlantıyı **Chrome** ile aç → sağ üstte ⋮ → **Ana ekrana ekle** / **Uygulamayı yükle**.
2. İlk "Konuş" adımında **mikrofon izni** ver. (Konuşma tanıma için internet gerekir.)
3. Ses kalitesi için: Android Ayarlar → Erişilebilirlik / Sistem → **Metin okuma çıkışı** → Google'ın İngilizce sesi.
   Uygulamada Ayarlar → Ses kısmından sesi ve hızı seçebilirsin.

> Neden APK değil? Android'in WebView bileşeni Web Speech API'yi (seslendirme + konuşma tanıma) açmıyor.
> APK'ya geçmek için yerel TTS/STT eklentisi gerekir; yol haritasında var.

## GitHub Pages (bir kerelik)

Uygulama derleme gerektirmez; depo kökü doğrudan yayınlanır:
**Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` · `/ (root)` → Save.**
Bir iki dakika sonra adres: `https://malisah61.github.io/dilkocu/`

## Proje yapısı

```
index.html             Uygulama kabuğu
css/style.css          Tasarım (mobil öncelikli, koyu/açık tema)
js/app.js              Ekranlar ve günlük seans akışı
js/fsrs.js             FSRS-5 zamanlayıcı (Node'da da çalışır)
js/text.js             Kısaltma/rakam normalize etme, cevap karşılaştırma, sözlük anahtarı
js/speech.js           Seslendirme ve konuşma tanıma (Web Speech API)
js/store.js            Kayıt, yedekleme, günlük istatistik, seri
data/en.js             İngilizce ünite paketi (sahneler, cümleler, notlar)
data/en-sozluk.js      İngilizce → Türkçe mini sözlük
docs/YONTEM.md         Bilimsel temel ve kaynakça
tests/run.js           Testler (bağımlılık yok)
sw.js, manifest.webmanifest, icons/   PWA dosyaları
```

## Testler

```bash
node tests/run.js
```

FSRS matematiği ve zamanlama mantığı, cevap karşılaştırma (I'm = I am, 7 = seven), kayıt yükseltme ve **içerik bütünlüğü**
denetlenir: benzersiz kimlikler, hedef parçanın cümlede birebir geçmesi, **i+1 kuralı** ve sözlüğün tüm kelimeleri kapsaması.

## İçerik eklemek

`data/en.js` içindeki `units` dizisine yeni bir ünite ekle:

```js
{
  id: 'u13', emoji: '🛒', title: 'Alışveriş',
  frame: 'How much is ___? · I need ___.',
  goal: 'Fiyat sorar, ihtiyacını söylersin.',
  note: { title: 'how much / how many', body: '**How much** sayılamayanlar ve fiyat için…' },
  scene: { title: 'Markette', place: '🛒', lines: [ { who: 'Ali', en: 'How much is this?', tr: 'Bu ne kadar?' } ] },
  sentences: [
    { id: 'u13s01', en: 'How much is this?', tr: 'Bu ne kadar?', hi: 'How much', emoji: '💰' }
  ]
}
```

Kurallar:

- `hi` (hedef parça) cümlenin içinde **birebir** geçmeli; boşluk doldurma kartı onu sorar.
- **i+1:** o cümleye kadar hiç geçmemiş her kelime `hi` içinde olmalı. Özel isimleri `names` listesine ekle.
- Yeni kelimeleri `data/en-sozluk.js`'e Türkçe anlamıyla ekle.
- Sonra `node tests/run.js` çalıştır; hangi cümlede hangi kelimenin kuralı bozduğunu söyler.

**Yeni dil eklemek:** `data/en.js` ve `data/en-sozluk.js`'i örnek alıp `data/de.js` gibi bir paket oluştur
(`ttsLang: 'de-DE'`), `index.html`'e ekle ve `state.lang` ile seç.

## Yol haritası

- [ ] A2 üniteleri (13–24): alışveriş, yol tarifi, sağlık, telefon, iş, karşılaştırma…
- [ ] Hikâye modu: üniteleri birleştiren, dereceli, uzun dinleme hikâyeleri
- [ ] Gerçek konuşmacı ses kayıtları (sentetik ses yerine)
- [ ] Almanca paketi
- [ ] APK (yerel seslendirme/konuşma tanıma eklentisiyle)

---

İçerik ve kod Claude ile birlikte hazırlandı.
