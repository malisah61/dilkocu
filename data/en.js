/*
 * Dil Koçu — İngilizce başlangıç paketi (A0 → A1)
 *
 * Tasarım kuralları (docs/YONTEM.md):
 *  1. Her ünite bir KALIP etrafında kuruludur (çocukların "item-based" öğrenmesi):
 *     önce sabit kalıp, sonra kalıbın boşluğuna farklı kelimeler (varyasyon seti).
 *  2. Her ünite bir SAHNE (kısa diyalog) ile başlar: cümleler bu sahneden "madenlenir".
 *  3. i+1 kuralı: her yeni cümlede, daha önce görülmemiş kelimelerin TAMAMI
 *     "hi" (hedef) parçasının içinde olmalıdır. tests/run.js bunu otomatik denetler.
 *  4. "hi" alanı cümlenin içinde birebir geçmelidir (boşluk doldurma bunu kullanır).
 *
 * Alanlar: unit {id, emoji, title, frame, goal, note{title, body}, scene{title, place, lines[]}, sentences[]}
 *          line {who, en, tr}   sentence {id, en, tr, hi, emoji}
 */
(function (root) {
  'use strict';

  var pack = {
    code: 'en',
    name: 'İngilizce',
    ttsLang: 'en-US',
    srLang: 'en-US',
    // i+1 denetiminden muaf özel isimler
    names: ['Ali', 'Emma', 'Tom', 'London', 'Istanbul', 'Turkey'],
    units: [
      {
        id: 'u01',
        emoji: '👋',
        title: 'Tanışma',
        frame: "Hi! · I'm ___. · I'm from ___.",
        goal: 'Selamlaşır, kendini tanıtırsın.',
        note: {
          title: "I'm = I am",
          body: "**I am** = ben …-im. Konuşmada neredeyse hep kısaltılır: **I'm**.\nTürkçede ek olan şey İngilizcede ayrı kelimedir: *yorgunum* = **I'm tired**.\n**from** = -den / -dan: *Türkiye'denim* = **I'm from Turkey.**"
        },
        scene: {
          title: 'Kafede tanışma',
          place: '☕',
          lines: [
            { who: 'Emma', en: "Hi! I'm Emma.", tr: 'Selam! Ben Emma.' },
            { who: 'Ali', en: "Hi, Emma. I'm Ali.", tr: 'Selam Emma. Ben Ali.' },
            { who: 'Emma', en: 'Nice to meet you, Ali.', tr: 'Tanıştığıma memnun oldum, Ali.' },
            { who: 'Ali', en: 'Nice to meet you too.', tr: 'Ben de memnun oldum.' },
            { who: 'Emma', en: 'How are you?', tr: 'Nasılsın?' },
            { who: 'Ali', en: "I'm fine, thanks. I'm a little tired.", tr: 'İyiyim, teşekkürler. Biraz yorgunum.' },
            { who: 'Emma', en: "I'm from London. And you?", tr: 'Ben Londralıyım. Ya sen?' },
            { who: 'Ali', en: "I'm from Turkey. I'm from Istanbul.", tr: "Türkiye'denim. İstanbul'danım." },
            { who: 'Emma', en: 'Istanbul is beautiful!', tr: 'İstanbul çok güzel!' },
            { who: 'Ali', en: 'Thanks! See you later, Emma.', tr: 'Sağ ol! Sonra görüşürüz, Emma.' },
            { who: 'Emma', en: 'Bye!', tr: 'Görüşürüz!' }
          ]
        },
        sentences: [
          { id: 'u01s01', en: 'Hi!', tr: 'Selam!', hi: 'Hi', emoji: '👋' },
          { id: 'u01s02', en: "I'm Ali.", tr: "Ben Ali'yim.", hi: "I'm", emoji: '🙋' },
          { id: 'u01s03', en: 'Nice to meet you.', tr: 'Tanıştığıma memnun oldum.', hi: 'Nice to meet you', emoji: '🤝' },
          { id: 'u01s04', en: 'How are you?', tr: 'Nasılsın?', hi: 'How are you', emoji: '🙂' },
          { id: 'u01s05', en: "I'm fine, thanks.", tr: 'İyiyim, teşekkürler.', hi: 'fine, thanks', emoji: '👍' },
          { id: 'u01s06', en: "I'm tired.", tr: 'Yorgunum.', hi: 'tired', emoji: '😴' },
          { id: 'u01s07', en: "I'm happy.", tr: 'Mutluyum.', hi: 'happy', emoji: '😊' },
          { id: 'u01s08', en: "I'm from Turkey.", tr: "Türkiye'denim.", hi: 'from Turkey', emoji: '🌍' },
          { id: 'u01s09', en: "I'm from Istanbul.", tr: "İstanbul'danım.", hi: 'Istanbul', emoji: '🌉' },
          { id: 'u01s10', en: 'See you later!', tr: 'Sonra görüşürüz!', hi: 'See you later', emoji: '👋' }
        ]
      },
      {
        id: 'u02',
        emoji: '❓',
        title: 'Soru sormak',
        frame: 'Are you ___? · Yes, I am. · No, I\'m not.',
        goal: 'Evet/hayır soruları sorar, kısa cevap verirsin.',
        note: {
          title: 'Soru = yer değiştir',
          body: "Olumlu: **You are** tired. → Soru: **Are you** tired?\nFiil (*are*) öne geçer; Türkçedeki *-mi* ekinin yerini sıra değişikliği alır.\nKısa cevap: **Yes, I am.** / **No, I'm not.**"
        },
        scene: {
          title: 'Otobüs durağında',
          place: '🚏',
          lines: [
            { who: 'Tom', en: 'Hi! Are you okay?', tr: 'Selam! İyi misin?' },
            { who: 'Ali', en: "Yes, I am. I'm just tired.", tr: 'Evet, iyiyim. Sadece yorgunum.' },
            { who: 'Tom', en: 'Are you busy today?', tr: 'Bugün meşgul müsün?' },
            { who: 'Ali', en: "No, I'm not. Are you busy?", tr: 'Hayır, değilim. Sen meşgul müsün?' },
            { who: 'Tom', en: "Yes, I am. I'm very busy.", tr: 'Evet. Çok meşgulüm.' },
            { who: 'Ali', en: 'Where are you from?', tr: 'Nerelisin?' },
            { who: 'Tom', en: "I'm from London.", tr: 'Londralıyım.' },
            { who: 'Ali', en: "Are you hungry? I'm very hungry!", tr: 'Aç mısın? Ben çok açım!' },
            { who: 'Tom', en: 'Me too!', tr: 'Ben de!' },
            { who: 'Ali', en: 'The bus is here. Are you ready?', tr: 'Otobüs geldi. Hazır mısın?' }
          ]
        },
        sentences: [
          { id: 'u02s01', en: 'Are you okay?', tr: 'İyi misin?', hi: 'Are you okay', emoji: '🤔' },
          { id: 'u02s02', en: 'Yes, I am.', tr: 'Evet, öyleyim.', hi: 'Yes, I am', emoji: '✅' },
          { id: 'u02s03', en: "No, I'm not.", tr: 'Hayır, değilim.', hi: "No, I'm not", emoji: '❌' },
          { id: 'u02s04', en: 'Are you tired?', tr: 'Yorgun musun?', hi: 'Are you', emoji: '😪' },
          { id: 'u02s05', en: 'Are you hungry?', tr: 'Aç mısın?', hi: 'hungry', emoji: '🍽️' },
          { id: 'u02s06', en: 'Are you busy?', tr: 'Meşgul müsün?', hi: 'busy', emoji: '📋' },
          { id: 'u02s07', en: 'Are you ready?', tr: 'Hazır mısın?', hi: 'ready', emoji: '🏁' },
          { id: 'u02s08', en: "I'm very hungry.", tr: 'Çok açım.', hi: 'very', emoji: '😋' },
          { id: 'u02s09', en: 'Me too.', tr: 'Ben de.', hi: 'Me too', emoji: '🙌' },
          { id: 'u02s10', en: 'Where are you from?', tr: 'Nerelisin?', hi: 'Where are you from', emoji: '🗺️' }
        ]
      },
      {
        id: 'u03',
        emoji: '👉',
        title: 'Bu ne?',
        frame: "What's this? · It's a ___. · This is my ___.",
        goal: 'Eşyaları sorar ve adlandırırsın.',
        note: {
          title: 'a / an · this / that',
          body: "Tekil bir şeyden bahsederken önüne **a** gelir: *a cup* (bir fincan).\nSesli harfle başlıyorsa **an**: *an apple* (bir elma).\n**this** = bu (yakındaki), **that** = şu (uzaktaki). **It's** = It is."
        },
        scene: {
          title: 'Mutfakta',
          place: '🍳',
          lines: [
            { who: 'Ali', en: "What's this?", tr: 'Bu ne?' },
            { who: 'Emma', en: "It's a cup.", tr: 'Bu bir fincan.' },
            { who: 'Ali', en: "And what's that?", tr: 'Peki şu ne?' },
            { who: 'Emma', en: "That's an apple.", tr: 'Şu bir elma.' },
            { who: 'Ali', en: 'Is it your phone?', tr: 'Bu senin telefonun mu?' },
            { who: 'Emma', en: "No, it's not my phone. It's my sister's phone.", tr: 'Hayır, benim telefonum değil. Kız kardeşimin telefonu.' },
            { who: 'Emma', en: 'This is my phone. And this is my bag.', tr: 'Bu benim telefonum. Bu da benim çantam.' },
            { who: 'Ali', en: "It's a nice bag!", tr: 'Güzel bir çanta!' },
            { who: 'Emma', en: 'Thanks!', tr: 'Sağ ol!' }
          ]
        },
        sentences: [
          { id: 'u03s01', en: "What's this?", tr: 'Bu ne?', hi: "What's this", emoji: '👉' },
          { id: 'u03s02', en: "It's a cup.", tr: 'Bu bir fincan.', hi: "It's a cup", emoji: '☕' },
          { id: 'u03s03', en: "It's a book.", tr: 'Bu bir kitap.', hi: 'book', emoji: '📘' },
          { id: 'u03s04', en: "It's a phone.", tr: 'Bu bir telefon.', hi: 'phone', emoji: '📱' },
          { id: 'u03s05', en: "What's that?", tr: 'Şu ne?', hi: 'that', emoji: '👆' },
          { id: 'u03s06', en: "That's an apple.", tr: 'Şu bir elma.', hi: "That's an apple", emoji: '🍎' },
          { id: 'u03s07', en: 'This is my phone.', tr: 'Bu benim telefonum.', hi: 'This is my', emoji: '📱' },
          { id: 'u03s08', en: 'This is my bag.', tr: 'Bu benim çantam.', hi: 'bag', emoji: '👜' },
          { id: 'u03s09', en: 'Is it your phone?', tr: 'Bu senin telefonun mu?', hi: 'Is it your', emoji: '❔' },
          { id: 'u03s10', en: "It's not my phone.", tr: 'Benim telefonum değil.', hi: "It's not", emoji: '🙅' }
        ]
      },
      {
        id: 'u04',
        emoji: '🙏',
        title: 'İstemek',
        frame: 'I want ___. · I want to ___. · Do you want ___?',
        goal: 'Ne istediğini ve ne yapmak istediğini söylersin.',
        note: {
          title: 'want / want to',
          body: "**I want + isim**: bir şey istemek → *I want water.* (Su istiyorum.)\n**I want to + fiil**: bir şey yapmak istemek → *I want to sleep.* (Uyumak istiyorum.)\nOlumsuz: **I don't want** … · Soru: **Do you want** …? (*do* soru yardımcısıdır, Türkçede karşılığı yok.)"
        },
        scene: {
          title: "Akşam, Emma'nın evinde",
          place: '🏠',
          lines: [
            { who: 'Emma', en: 'Do you want tea?', tr: 'Çay ister misin?' },
            { who: 'Ali', en: 'Yes, please. I want tea.', tr: 'Evet, lütfen. Çay istiyorum.' },
            { who: 'Emma', en: 'Do you want sugar?', tr: 'Şeker ister misin?' },
            { who: 'Ali', en: "No, thanks. I don't want sugar.", tr: 'Hayır, teşekkürler. Şeker istemiyorum.' },
            { who: 'Emma', en: 'I want to watch a movie.', tr: 'Film izlemek istiyorum.' },
            { who: 'Ali', en: 'Hmm. I want to sleep.', tr: 'Hımm. Ben uyumak istiyorum.' },
            { who: 'Emma', en: "Sleep? It's only nine!", tr: 'Uyumak mı? Saat daha dokuz!' },
            { who: 'Ali', en: "I know, but I'm very tired. I want to go home.", tr: 'Biliyorum ama çok yorgunum. Eve gitmek istiyorum.' }
          ]
        },
        sentences: [
          { id: 'u04s01', en: 'I want water.', tr: 'Su istiyorum.', hi: 'want water', emoji: '💧' },
          { id: 'u04s02', en: 'I want tea.', tr: 'Çay istiyorum.', hi: 'tea', emoji: '🍵' },
          { id: 'u04s03', en: 'I want coffee.', tr: 'Kahve istiyorum.', hi: 'coffee', emoji: '☕' },
          { id: 'u04s04', en: 'Do you want tea?', tr: 'Çay ister misin?', hi: 'Do you want', emoji: '🫖' },
          { id: 'u04s05', en: 'Yes, please.', tr: 'Evet, lütfen.', hi: 'please', emoji: '🙏' },
          { id: 'u04s06', en: 'No, thanks.', tr: 'Hayır, teşekkürler.', hi: 'No, thanks', emoji: '🙅' },
          { id: 'u04s07', en: "I don't want sugar.", tr: 'Şeker istemiyorum.', hi: "don't want sugar", emoji: '🍬' },
          { id: 'u04s08', en: 'I want to sleep.', tr: 'Uyumak istiyorum.', hi: 'want to sleep', emoji: '😴' },
          { id: 'u04s09', en: 'I want to eat.', tr: 'Yemek yemek istiyorum.', hi: 'eat', emoji: '🍽️' },
          { id: 'u04s10', en: 'I want to go home.', tr: 'Eve gitmek istiyorum.', hi: 'go home', emoji: '🏠' }
        ]
      },
      {
        id: 'u05',
        emoji: '🙋',
        title: 'Rica etmek',
        frame: 'Can I have ___, please? · Can you ___?',
        goal: 'Kibarca bir şey ister, yardım istersin.',
        note: {
          title: 'Kibar istek kalıbı',
          body: "**Can I have …, please?** = …alabilir miyim? (kafe, market, restoran).\n**Can you …?** = …ebilir misin? (birinden bir şey yapmasını isterken).\nSona **please** eklemek nezakettir. Cevap çoğu zaman: **Sure!** (Tabii!)"
        },
        scene: {
          title: 'Kafede sipariş',
          place: '☕',
          lines: [
            { who: 'Garson', en: 'Hello! What can I get you?', tr: 'Merhaba! Ne alırsınız?' },
            { who: 'Ali', en: 'Can I have the menu, please?', tr: 'Menüyü alabilir miyim, lütfen?' },
            { who: 'Garson', en: 'Sure. Here you are.', tr: 'Tabii. Buyurun.' },
            { who: 'Ali', en: 'Thank you. Can I have a coffee, please?', tr: 'Teşekkür ederim. Bir kahve alabilir miyim, lütfen?' },
            { who: 'Garson', en: 'Sure. Anything else? We have cakes, cookies, sandwiches…', tr: 'Tabii. Başka bir şey? Pastalarımız, kurabiyelerimiz, sandviçlerimiz var…' },
            { who: 'Ali', en: 'Sorry, can you speak slowly?', tr: 'Pardon, yavaş konuşabilir misiniz?' },
            { who: 'Garson', en: 'Of course. Anything else?', tr: 'Elbette. Başka bir şey?' },
            { who: 'Ali', en: 'No, thanks. Can I have some water?', tr: 'Hayır, teşekkürler. Biraz su alabilir miyim?' },
            { who: 'Garson', en: 'Sure. Here you are.', tr: 'Tabii. Buyurun.' },
            { who: 'Ali', en: 'Thank you very much!', tr: 'Çok teşekkür ederim!' }
          ]
        },
        sentences: [
          { id: 'u05s01', en: 'Can I have a coffee, please?', tr: 'Bir kahve alabilir miyim, lütfen?', hi: 'Can I have', emoji: '🙋' },
          { id: 'u05s02', en: 'Can I have the menu, please?', tr: 'Menüyü alabilir miyim, lütfen?', hi: 'the menu', emoji: '📋' },
          { id: 'u05s03', en: 'Can I have some water?', tr: 'Biraz su alabilir miyim?', hi: 'some', emoji: '💧' },
          { id: 'u05s04', en: 'Thank you.', tr: 'Teşekkür ederim.', hi: 'Thank you', emoji: '🙏' },
          { id: 'u05s05', en: 'Thank you very much.', tr: 'Çok teşekkür ederim.', hi: 'very much', emoji: '💐' },
          { id: 'u05s06', en: 'Can you help me?', tr: 'Bana yardım edebilir misin?', hi: 'Can you help me', emoji: '🆘' },
          { id: 'u05s07', en: 'Can you say it again?', tr: 'Tekrar söyleyebilir misin?', hi: 'say it again', emoji: '🔁' },
          { id: 'u05s08', en: 'Can you speak slowly?', tr: 'Yavaş konuşabilir misin?', hi: 'speak slowly', emoji: '🐢' },
          { id: 'u05s09', en: 'Sure!', tr: 'Tabii!', hi: 'Sure', emoji: '👌' },
          { id: 'u05s10', en: 'Here you are.', tr: 'Buyurun.', hi: 'Here you are', emoji: '🤲' }
        ]
      },
      {
        id: 'u06',
        emoji: '📍',
        title: 'Nerede?',
        frame: "Where is ___? · It's in / on / under ___.",
        goal: 'Bir şeyin nerede olduğunu sorar ve söylersin.',
        note: {
          title: 'Yer bildiren kelimeler',
          body: "**in** = içinde · **on** = üstünde · **under** = altında · **next to** = yanında.\nTürkçede ek sona gelir (*masada*), İngilizcede kelime öne gelir: **on the table**.\n**Where's** = Where is · **They're** = They are."
        },
        scene: {
          title: 'Anahtarlar nerede?',
          place: '🔑',
          lines: [
            { who: 'Ali', en: 'Where are my keys?', tr: 'Anahtarlarım nerede?' },
            { who: 'Emma', en: 'Are they in your bag?', tr: 'Çantanda mı?' },
            { who: 'Ali', en: "No, they're not in my bag.", tr: 'Hayır, çantamda değiller.' },
            { who: 'Emma', en: "Look! They're on the table.", tr: 'Bak! Masanın üstündeler.' },
            { who: 'Ali', en: "Oh, thanks! And where's my phone?", tr: 'Ah, sağ ol! Peki telefonum nerede?' },
            { who: 'Emma', en: "It's here, under the book.", tr: 'Burada, kitabın altında.' },
            { who: 'Ali', en: "Thanks! Where's the bathroom?", tr: 'Sağ ol! Banyo nerede?' },
            { who: 'Emma', en: "It's there, next to the door.", tr: 'Şurada, kapının yanında.' }
          ]
        },
        sentences: [
          { id: 'u06s01', en: 'Where is the bathroom?', tr: 'Banyo nerede?', hi: 'Where is the bathroom', emoji: '🚻' },
          { id: 'u06s02', en: "Where's my phone?", tr: 'Telefonum nerede?', hi: "Where's", emoji: '📱' },
          { id: 'u06s03', en: "It's here.", tr: 'Burada.', hi: "It's here", emoji: '👇' },
          { id: 'u06s04', en: "It's there.", tr: 'Şurada.', hi: 'there', emoji: '👉' },
          { id: 'u06s05', en: "It's on the table.", tr: 'Masanın üstünde.', hi: 'on the table', emoji: '🪑' },
          { id: 'u06s06', en: "It's in my bag.", tr: 'Çantamda.', hi: 'in my bag', emoji: '👜' },
          { id: 'u06s07', en: "It's under the bed.", tr: 'Yatağın altında.', hi: 'under the bed', emoji: '🛏️' },
          { id: 'u06s08', en: "It's next to the door.", tr: 'Kapının yanında.', hi: 'next to the door', emoji: '🚪' },
          { id: 'u06s09', en: 'Where are my keys?', tr: 'Anahtarlarım nerede?', hi: 'Where are my keys', emoji: '🔑' },
          { id: 'u06s10', en: "They're on the table.", tr: 'Masanın üstündeler.', hi: "They're", emoji: '🗝️' }
        ]
      },
      {
        id: 'u07',
        emoji: '🏃',
        title: 'Hadi!',
        frame: "Let's ___. · Look at ___! · Don't ___!",
        goal: 'Öneride bulunur, kısa komutlar verirsin.',
        note: {
          title: "Let's ve emir cümleleri",
          body: "**Let's + fiil** = Hadi …alım: *Let's go!* (Hadi gidelim!)\nEmir için fiil tek başına kullanılır: **Look!** (Bak!) · **Come here.** (Buraya gel.)\nOlumsuz emir: **Don't + fiil** → *Don't run!* (Koşma!)"
        },
        scene: {
          title: 'Parkta',
          place: '🌳',
          lines: [
            { who: 'Emma', en: "Let's go to the park!", tr: 'Hadi parka gidelim!' },
            { who: 'Ali', en: "Good idea! Let's go.", tr: 'İyi fikir! Hadi gidelim.' },
            { who: 'Emma', en: 'Look at the dog!', tr: 'Şu köpeğe bak!' },
            { who: 'Ali', en: "Wow, it's so big!", tr: 'Vay, ne kadar büyük!' },
            { who: 'Emma', en: 'Come here! Look at the birds.', tr: 'Buraya gel! Kuşlara bak.' },
            { who: 'Ali', en: "Wait! Don't run!", tr: 'Bekle! Koşma!' },
            { who: 'Emma', en: "Let's sit here.", tr: 'Hadi burada oturalım.' },
            { who: 'Ali', en: "Okay. Let's eat.", tr: 'Tamam. Hadi yiyelim.' }
          ]
        },
        sentences: [
          { id: 'u07s01', en: "Let's go!", tr: 'Hadi gidelim!', hi: "Let's go", emoji: '🏃' },
          { id: 'u07s02', en: "Let's eat.", tr: 'Hadi yiyelim.', hi: 'eat', emoji: '🍽️' },
          { id: 'u07s03', en: "Let's go to the park.", tr: 'Hadi parka gidelim.', hi: 'to the park', emoji: '🌳' },
          { id: 'u07s04', en: 'Look at the dog!', tr: 'Köpeğe bak!', hi: 'Look at the dog', emoji: '🐶' },
          { id: 'u07s05', en: 'Look at the birds.', tr: 'Kuşlara bak.', hi: 'birds', emoji: '🐦' },
          { id: 'u07s06', en: 'Come here.', tr: 'Buraya gel.', hi: 'Come here', emoji: '🫴' },
          { id: 'u07s07', en: 'Wait!', tr: 'Bekle!', hi: 'Wait', emoji: '✋' },
          { id: 'u07s08', en: "Don't run!", tr: 'Koşma!', hi: "Don't run", emoji: '🚫' },
          { id: 'u07s09', en: "Let's sit here.", tr: 'Hadi burada oturalım.', hi: 'sit', emoji: '🪑' },
          { id: 'u07s10', en: 'Good idea!', tr: 'İyi fikir!', hi: 'Good idea', emoji: '💡' }
        ]
      },
      {
        id: 'u08',
        emoji: '❤️',
        title: 'Sevmek',
        frame: "I like ___. · I don't like ___. · Do you like ___?",
        goal: 'Neyi sevip neyi sevmediğini söylersin.',
        note: {
          title: 'like + isim · like + -ing',
          body: "**I like tea.** (Çay severim.) Bir eylemi sevmek: **like + fiil-ing** → *I like reading.* (Okumayı severim.)\n**love** daha güçlüdür: *I love music.* (Müziğe bayılırım.)\nOlumsuz: **I don't like** … · Soru: **Do you like** …? · Kısa cevap: **Yes, I do. / No, I don't.**"
        },
        scene: {
          title: 'Neyi seversin?',
          place: '🎶',
          lines: [
            { who: 'Emma', en: 'Do you like music?', tr: 'Müzik sever misin?' },
            { who: 'Ali', en: 'Yes, I do. I love music.', tr: 'Evet, severim. Müziğe bayılırım.' },
            { who: 'Emma', en: 'Do you like coffee?', tr: 'Kahve sever misin?' },
            { who: 'Ali', en: "No, I don't. I like tea.", tr: 'Hayır, sevmem. Çay severim.' },
            { who: 'Emma', en: 'Really? I love coffee!', tr: 'Gerçekten mi? Ben kahveye bayılırım!' },
            { who: 'Ali', en: 'Do you like football?', tr: 'Futbol sever misin?' },
            { who: 'Emma', en: 'Not really. I like reading and cooking.', tr: 'Pek sayılmaz. Okumayı ve yemek yapmayı severim.' },
            { who: 'Ali', en: 'I like cooking too!', tr: 'Ben de yemek yapmayı severim!' }
          ]
        },
        sentences: [
          { id: 'u08s01', en: 'I like tea.', tr: 'Çay severim.', hi: 'like', emoji: '🍵' },
          { id: 'u08s02', en: 'I like music.', tr: 'Müzik severim.', hi: 'music', emoji: '🎵' },
          { id: 'u08s03', en: 'I love music.', tr: 'Müziğe bayılırım.', hi: 'love', emoji: '❤️' },
          { id: 'u08s04', en: "I don't like coffee.", tr: 'Kahve sevmem.', hi: "don't like", emoji: '🙅' },
          { id: 'u08s05', en: 'Do you like football?', tr: 'Futbol sever misin?', hi: 'Do you like football', emoji: '⚽' },
          { id: 'u08s06', en: 'Yes, I do.', tr: 'Evet, severim.', hi: 'Yes, I do', emoji: '👍' },
          { id: 'u08s07', en: "No, I don't.", tr: 'Hayır, sevmem.', hi: "No, I don't", emoji: '👎' },
          { id: 'u08s08', en: 'I like reading.', tr: 'Okumayı severim.', hi: 'reading', emoji: '📖' },
          { id: 'u08s09', en: 'I like cooking.', tr: 'Yemek yapmayı severim.', hi: 'cooking', emoji: '🍳' },
          { id: 'u08s10', en: 'I love my family.', tr: 'Ailemi çok seviyorum.', hi: 'family', emoji: '👨‍👩‍👧' }
        ]
      },
      {
        id: 'u09',
        emoji: '💪',
        title: 'Yapabilirim',
        frame: "I can ___. · I can't ___. · Can you ___?",
        goal: 'Neler yapabildiğini ve yapamadığını anlatırsın.',
        note: {
          title: 'can = -ebilmek',
          body: "**can** her kişide aynıdır: *I can, you can, she can*. Arkasından fiil yalın gelir: **I can swim.**\nOlumsuz: **can't** → *I can't swim.* (Yüzemem.)\nSoru: **Can you swim?** · Kısa cevap: **Yes, I can. / No, I can't.**"
        },
        scene: {
          title: 'İş görüşmesi',
          place: '💼',
          lines: [
            { who: 'Emma', en: 'Can you speak English?', tr: 'İngilizce konuşabiliyor musun?' },
            { who: 'Ali', en: 'Yes, I can. I can speak a little English.', tr: 'Evet. Biraz İngilizce konuşabiliyorum.' },
            { who: 'Emma', en: 'Can you drive?', tr: 'Araba kullanabiliyor musun?' },
            { who: 'Ali', en: 'Yes, I can.', tr: 'Evet, kullanabiliyorum.' },
            { who: 'Emma', en: 'Can you cook?', tr: 'Yemek yapabiliyor musun?' },
            { who: 'Ali', en: "No, I can't cook. But I can make tea!", tr: 'Hayır, yemek yapamam. Ama çay yapabilirim!' },
            { who: 'Emma', en: 'Can you swim?', tr: 'Yüzebiliyor musun?' },
            { who: 'Ali', en: "No, I can't swim. But I can learn fast.", tr: 'Hayır, yüzemem. Ama hızlı öğrenebilirim.' }
          ]
        },
        sentences: [
          { id: 'u09s01', en: 'I can swim.', tr: 'Yüzebilirim.', hi: 'can swim', emoji: '🏊' },
          { id: 'u09s02', en: 'I can drive.', tr: 'Araba kullanabilirim.', hi: 'drive', emoji: '🚗' },
          { id: 'u09s03', en: 'I can speak English.', tr: 'İngilizce konuşabilirim.', hi: 'English', emoji: '🗣️' },
          { id: 'u09s04', en: 'I can speak a little English.', tr: 'Biraz İngilizce konuşabilirim.', hi: 'a little', emoji: '🤏' },
          { id: 'u09s05', en: "I can't swim.", tr: 'Yüzemem.', hi: "can't", emoji: '🚫' },
          { id: 'u09s06', en: "I can't cook.", tr: 'Yemek yapamam.', hi: 'cook', emoji: '🍳' },
          { id: 'u09s07', en: 'Can you drive?', tr: 'Araba kullanabilir misin?', hi: 'Can you drive', emoji: '🚙' },
          { id: 'u09s08', en: 'Yes, I can.', tr: 'Evet, yapabilirim.', hi: 'Yes, I can', emoji: '✅' },
          { id: 'u09s09', en: "No, I can't.", tr: 'Hayır, yapamam.', hi: "No, I can't", emoji: '❌' },
          { id: 'u09s10', en: 'I can learn fast.', tr: 'Hızlı öğrenebilirim.', hi: 'learn fast', emoji: '🚀' }
        ]
      },
      {
        id: 'u10',
        emoji: '⏰',
        title: 'Her gün',
        frame: 'I ___ every day. · I get up at ___.',
        goal: 'Günlük rutinini anlatırsın.',
        note: {
          title: 'Geniş zaman (her gün, genelde)',
          body: "**I work.** (Çalışırım.) I / you / we / they + fiil.\n**He / She / It** ile fiile **-s** gelir: *She works.* (O çalışır.)\nAlışkanlıklar için: **every day** (her gün), **usually** (genelde). Saat: **at seven** (yedide)."
        },
        scene: {
          title: 'Günüm',
          place: '🏥',
          lines: [
            { who: 'Emma', en: 'What do you do, Ali?', tr: 'Ne iş yapıyorsun, Ali?' },
            { who: 'Ali', en: 'I work at a hospital.', tr: 'Bir hastanede çalışıyorum.' },
            { who: 'Emma', en: 'Do you work every day?', tr: 'Her gün çalışıyor musun?' },
            { who: 'Ali', en: 'No. Sometimes I work at night.', tr: 'Hayır. Bazen geceleri çalışıyorum.' },
            { who: 'Emma', en: 'When do you get up?', tr: 'Kaçta kalkıyorsun?' },
            { who: 'Ali', en: 'I usually get up at seven.', tr: 'Genelde yedide kalkarım.' },
            { who: 'Ali', en: 'I have breakfast at home and I drink tea.', tr: 'Evde kahvaltı yaparım ve çay içerim.' },
            { who: 'Ali', en: 'Then I go to work.', tr: 'Sonra işe giderim.' },
            { who: 'Emma', en: 'My sister is a teacher. She works at a school.', tr: 'Kız kardeşim öğretmen. Bir okulda çalışıyor.' },
            { who: 'Emma', en: 'And after work?', tr: 'Ya işten sonra?' },
            { who: 'Ali', en: 'I sleep after work!', tr: 'İşten sonra uyurum!' }
          ]
        },
        sentences: [
          { id: 'u10s01', en: 'I work at a hospital.', tr: 'Bir hastanede çalışıyorum.', hi: 'work at a hospital', emoji: '🏥' },
          { id: 'u10s02', en: 'I go to work.', tr: 'İşe giderim.', hi: 'go to work', emoji: '🚶' },
          { id: 'u10s03', en: 'I get up at seven.', tr: 'Yedide kalkarım.', hi: 'get up at seven', emoji: '⏰' },
          { id: 'u10s04', en: 'I drink tea.', tr: 'Çay içerim.', hi: 'drink', emoji: '🍵' },
          { id: 'u10s05', en: 'I work every day.', tr: 'Her gün çalışırım.', hi: 'every day', emoji: '📅' },
          { id: 'u10s06', en: 'I usually get up at seven.', tr: 'Genelde yedide kalkarım.', hi: 'usually', emoji: '🕖' },
          { id: 'u10s07', en: 'I have breakfast at home.', tr: 'Evde kahvaltı yaparım.', hi: 'have breakfast', emoji: '🍳' },
          { id: 'u10s08', en: 'She works at a school.', tr: 'O bir okulda çalışıyor.', hi: 'She works at a school', emoji: '🏫' },
          { id: 'u10s09', en: 'I sleep after work.', tr: 'İşten sonra uyurum.', hi: 'after', emoji: '🛌' },
          { id: 'u10s10', en: 'I work at night.', tr: 'Geceleri çalışırım.', hi: 'at night', emoji: '🌙' }
        ]
      },
      {
        id: 'u11',
        emoji: '🎯',
        title: 'Planlar',
        frame: "I'm going to ___. · I'll ___.",
        goal: 'Planlarını ve kararlarını söylersin.',
        note: {
          title: 'going to · will',
          body: "**I'm going to + fiil** = önceden planladığın gelecek: *I'm going to visit my family.* (Ailemi ziyaret edeceğim.)\n**I'll + fiil** = o an verilen karar ya da söz: *I'll help you.* (Sana yardım ederim.)\n**tomorrow** = yarın · **this weekend** = bu hafta sonu."
        },
        scene: {
          title: 'Hafta sonu planı',
          place: '🗓️',
          lines: [
            { who: 'Emma', en: 'What are you going to do this weekend?', tr: 'Bu hafta sonu ne yapacaksın?' },
            { who: 'Ali', en: "I'm going to visit my family.", tr: 'Ailemi ziyaret edeceğim.' },
            { who: 'Emma', en: 'Nice! Are you going to drive?', tr: 'Güzel! Arabayla mı gideceksin?' },
            { who: 'Ali', en: "No, I'm going to take the bus.", tr: 'Hayır, otobüse bineceğim.' },
            { who: 'Emma', en: "I'm going to stay home and sleep a lot!", tr: 'Ben evde kalıp bol bol uyuyacağım!' },
            { who: 'Ali', en: "Good idea! I'll call you on Sunday.", tr: 'İyi fikir! Pazar günü seni ararım.' },
            { who: 'Emma', en: 'Great. Have a good trip!', tr: 'Harika. İyi yolculuklar!' },
            { who: 'Ali', en: 'Thanks! See you on Monday!', tr: 'Sağ ol! Pazartesi görüşürüz!' }
          ]
        },
        sentences: [
          { id: 'u11s01', en: "I'm going to sleep.", tr: 'Uyuyacağım.', hi: "I'm going to", emoji: '😴' },
          { id: 'u11s02', en: "I'm going to call my mom.", tr: 'Annemi arayacağım.', hi: 'call my mom', emoji: '📞' },
          { id: 'u11s03', en: "I'm going to visit my family.", tr: 'Ailemi ziyaret edeceğim.', hi: 'visit', emoji: '👨‍👩‍👧' },
          { id: 'u11s04', en: "I'm going to take the bus.", tr: 'Otobüse bineceğim.', hi: 'take the bus', emoji: '🚌' },
          { id: 'u11s05', en: "I'm going to stay home.", tr: 'Evde kalacağım.', hi: 'stay home', emoji: '🏠' },
          { id: 'u11s06', en: 'What are you going to do?', tr: 'Ne yapacaksın?', hi: 'What are you going to do', emoji: '🤔' },
          { id: 'u11s07', en: "I'll help you.", tr: 'Sana yardım ederim.', hi: "I'll help you", emoji: '🤝' },
          { id: 'u11s08', en: "I'll call you tomorrow.", tr: 'Yarın seni ararım.', hi: 'tomorrow', emoji: '📅' },
          { id: 'u11s09', en: "I'll be there.", tr: 'Orada olacağım.', hi: "I'll be there", emoji: '📍' },
          { id: 'u11s10', en: 'See you tomorrow!', tr: 'Yarın görüşürüz!', hi: 'See you tomorrow', emoji: '👋' }
        ]
      },
      {
        id: 'u12',
        emoji: '📅',
        title: 'Dün',
        frame: 'I ___ed yesterday. · What did you do?',
        goal: 'Dün neler yaptığını anlatırsın.',
        note: {
          title: 'Geçmiş zaman',
          body: "Düzenli fiillere **-ed** eklenir: *work → worked*, *watch → watched*.\nEn sık fiillerin çoğu düzensizdir: **go → went · have → had · see → saw · be → was**.\nSoru ve olumsuzda **did** gelir, fiil yalın kalır: *What did you do?* · *I didn't sleep.*"
        },
        scene: {
          title: 'Dün ne yaptın?',
          place: '🌙',
          lines: [
            { who: 'Emma', en: 'What did you do yesterday?', tr: 'Dün ne yaptın?' },
            { who: 'Ali', en: 'I worked all day.', tr: 'Bütün gün çalıştım.' },
            { who: 'Ali', en: 'Then I went home and had dinner.', tr: 'Sonra eve gittim ve akşam yemeği yedim.' },
            { who: 'Emma', en: 'Did you watch the match?', tr: 'Maçı izledin mi?' },
            { who: 'Ali', en: "No, I didn't. I was very tired.", tr: 'Hayır, izlemedim. Çok yorgundum.' },
            { who: 'Emma', en: 'I watched the match. It was great!', tr: 'Ben maçı izledim. Harikaydı!' },
            { who: 'Ali', en: 'Oh no! Did you sleep well?', tr: 'Eyvah! İyi uyudun mu?' },
            { who: 'Emma', en: "No, I didn't sleep. I saw a movie after the match!", tr: 'Hayır, uyumadım. Maçtan sonra bir film izledim!' }
          ]
        },
        sentences: [
          { id: 'u12s01', en: 'I worked yesterday.', tr: 'Dün çalıştım.', hi: 'worked yesterday', emoji: '💼' },
          { id: 'u12s02', en: 'I went home.', tr: 'Eve gittim.', hi: 'went', emoji: '🏠' },
          { id: 'u12s03', en: 'I had dinner.', tr: 'Akşam yemeği yedim.', hi: 'had dinner', emoji: '🍽️' },
          { id: 'u12s04', en: 'I was tired.', tr: 'Yorgundum.', hi: 'was', emoji: '😴' },
          { id: 'u12s05', en: 'It was great!', tr: 'Harikaydı!', hi: 'It was great', emoji: '🎉' },
          { id: 'u12s06', en: 'What did you do yesterday?', tr: 'Dün ne yaptın?', hi: 'What did you do', emoji: '🤔' },
          { id: 'u12s07', en: 'Did you sleep well?', tr: 'İyi uyudun mu?', hi: 'Did you sleep well', emoji: '🛌' },
          { id: 'u12s08', en: "I didn't sleep.", tr: 'Uyumadım.', hi: "didn't", emoji: '🥱' },
          { id: 'u12s09', en: 'I saw a movie.', tr: 'Bir film izledim.', hi: 'saw a movie', emoji: '🎬' },
          { id: 'u12s10', en: 'I watched the match.', tr: 'Maçı izledim.', hi: 'watched the match', emoji: '⚽' }
        ]
      }
    ]
  };

  root.DK_DATA = root.DK_DATA || { packs: {}, gloss: {} };
  root.DK_DATA.packs.en = pack;
  if (typeof module !== 'undefined' && module.exports) module.exports = pack;
})(typeof window !== 'undefined' ? window : globalThis);
