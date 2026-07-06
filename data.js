/**
 * data.js
 * ---------------------------------------------------------------------------
 * THE ONE DATA FILE. Everything content-related and Bible-fetching lives
 * here, attached to the shared `DV` (Daily Verse) namespace so it works as
 * a plain classic script — no `import`/`export`, so it runs correctly even
 * when index.html is opened directly by double-clicking it (file://),
 * where ES modules are blocked by the browser's CORS rules.
 *
 * Contains:
 *   DV.data.BIBLE_VERSION   - which live translation is read per language
 *   DV.data.BIBLE_BOOKS      - all 66 books, EN/TA/HI names + chapter counts
 *   DV.data.fetchChapter()    - fetches the COMPLETE text of any chapter of
 *                              any book, live, from a free public Bible API
 *   DV.data.VERSE_POOL        - short curated verses grouped by time of day,
 *                              used for the instant "Today" verse (works
 *                              offline, no network wait)
 *   DV.data.pickRandomVerse()  - random verse from a VERSE_POOL group
 *   DV.data.STORIES            - short Bible stories (blog-style reading)
 *
 * IMPORTANT ABOUT "COMPLETE BIBLE DATA":
 * The full text of the Bible (66 books, in 3 languages) is roughly 10+MB of
 * text — too large to hand-embed directly in a JS file, and it would make
 * every page load download megabytes it doesn't need. Instead, this file
 * fetches the exact chapter/verse the visitor asks for, live, from a free,
 * key-less API the moment it's needed (see fetchChapter below). The result
 * is the same as having the complete Bible in this file — every book,
 * every chapter, every verse is reachable — without the huge download.
 * ---------------------------------------------------------------------------
 */

window.DV = window.DV || {};

(function (ns) {
  "use strict";

  // Live Bible text API (free, no key required): https://github.com/wldeh/bible-api
  // Endpoint: https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/{version}/books/{book}/chapters/{n}.json
  const BIBLE_VERSION = Object.freeze({
    en: { id: "en-kjv", label: "King James Version (public domain)" },
    ta: { id: "ta-irvtam", label: "Tamil Indian Revised Version (2019)" },
    hi: { id: "hi-IN-irvhin", label: "Hindi Indian Revised Version (2019)" },
  });

  const BIBLE_BOOKS = Object.freeze([
    { slug: "genesis", en: "Genesis", ta: "ஆதியாகமம்", hi: "उत्पत्ति", testament: "Old", chapters: 50 },
    { slug: "exodus", en: "Exodus", ta: "யாத்திராகமம்", hi: "निर्गमन", testament: "Old", chapters: 40 },
    { slug: "leviticus", en: "Leviticus", ta: "லேவியராகமம்", hi: "लैव्यव्यवस्था", testament: "Old", chapters: 27 },
    { slug: "numbers", en: "Numbers", ta: "எண்ணாகமம்", hi: "गिनती", testament: "Old", chapters: 36 },
    { slug: "deuteronomy", en: "Deuteronomy", ta: "உபாகமம்", hi: "व्यवस्थाविवरण", testament: "Old", chapters: 34 },
    { slug: "joshua", en: "Joshua", ta: "யோசுவா", hi: "यहोशू", testament: "Old", chapters: 24 },
    { slug: "judges", en: "Judges", ta: "நியாயாதிபதிகள்", hi: "न्यायियों", testament: "Old", chapters: 21 },
    { slug: "ruth", en: "Ruth", ta: "ரூத்", hi: "रूत", testament: "Old", chapters: 4 },
    { slug: "1samuel", en: "1 Samuel", ta: "1 சாமுவேல்", hi: "1 शमूएल", testament: "Old", chapters: 31 },
    { slug: "2samuel", en: "2 Samuel", ta: "2 சாமுவேல்", hi: "2 शमूएल", testament: "Old", chapters: 24 },
    { slug: "1kings", en: "1 Kings", ta: "1 இராஜாக்கள்", hi: "1 राजा", testament: "Old", chapters: 22 },
    { slug: "2kings", en: "2 Kings", ta: "2 இராஜாக்கள்", hi: "2 राजा", testament: "Old", chapters: 25 },
    { slug: "1chronicles", en: "1 Chronicles", ta: "1 நாளாகமம்", hi: "1 इतिहास", testament: "Old", chapters: 29 },
    { slug: "2chronicles", en: "2 Chronicles", ta: "2 நாளாகமம்", hi: "2 इतिहास", testament: "Old", chapters: 36 },
    { slug: "ezra", en: "Ezra", ta: "எஸ்றா", hi: "एज्रा", testament: "Old", chapters: 10 },
    { slug: "nehemiah", en: "Nehemiah", ta: "நெகேமியா", hi: "नहेम्याह", testament: "Old", chapters: 13 },
    { slug: "esther", en: "Esther", ta: "எஸ்தர்", hi: "एस्तेर", testament: "Old", chapters: 10 },
    { slug: "job", en: "Job", ta: "யோபு", hi: "अय्यूब", testament: "Old", chapters: 42 },
    { slug: "psalms", en: "Psalms", ta: "சங்கீதம்", hi: "भजन संहिता", testament: "Old", chapters: 150 },
    { slug: "proverbs", en: "Proverbs", ta: "நீதிமொழிகள்", hi: "नीतिवचन", testament: "Old", chapters: 31 },
    { slug: "ecclesiastes", en: "Ecclesiastes", ta: "பிரசங்கி", hi: "सभोपदेशक", testament: "Old", chapters: 12 },
    { slug: "songofsolomon", en: "Song of Solomon", ta: "உன்னதப்பாட்டு", hi: "श्रेष्ठगीत", testament: "Old", chapters: 8 },
    { slug: "isaiah", en: "Isaiah", ta: "ஏசாயா", hi: "यशायाह", testament: "Old", chapters: 66 },
    { slug: "jeremiah", en: "Jeremiah", ta: "எரேமியா", hi: "यिर्मयाह", testament: "Old", chapters: 52 },
    { slug: "lamentations", en: "Lamentations", ta: "புலம்பல்", hi: "विलापगीत", testament: "Old", chapters: 5 },
    { slug: "ezekiel", en: "Ezekiel", ta: "எசேக்கியேல்", hi: "यहेजकेल", testament: "Old", chapters: 48 },
    { slug: "daniel", en: "Daniel", ta: "தானியேல்", hi: "दानिय्येल", testament: "Old", chapters: 12 },
    { slug: "hosea", en: "Hosea", ta: "ஓசியா", hi: "होशे", testament: "Old", chapters: 14 },
    { slug: "joel", en: "Joel", ta: "யோவேல்", hi: "योएल", testament: "Old", chapters: 3 },
    { slug: "amos", en: "Amos", ta: "ஆமோஸ்", hi: "आमोस", testament: "Old", chapters: 9 },
    { slug: "obadiah", en: "Obadiah", ta: "ஒபதியா", hi: "ओबद्याह", testament: "Old", chapters: 1 },
    { slug: "jonah", en: "Jonah", ta: "யோனா", hi: "योना", testament: "Old", chapters: 4 },
    { slug: "micah", en: "Micah", ta: "மீகா", hi: "मीका", testament: "Old", chapters: 7 },
    { slug: "nahum", en: "Nahum", ta: "நாகூம்", hi: "नहूम", testament: "Old", chapters: 3 },
    { slug: "habakkuk", en: "Habakkuk", ta: "ஆபகூக்", hi: "हबक्कूक", testament: "Old", chapters: 3 },
    { slug: "zephaniah", en: "Zephaniah", ta: "செப்பனியா", hi: "सपन्याह", testament: "Old", chapters: 3 },
    { slug: "haggai", en: "Haggai", ta: "ஆகாய்", hi: "हाग्गै", testament: "Old", chapters: 2 },
    { slug: "zechariah", en: "Zechariah", ta: "சகரியா", hi: "जकर्याह", testament: "Old", chapters: 14 },
    { slug: "malachi", en: "Malachi", ta: "மல்கியா", hi: "मलाकी", testament: "Old", chapters: 4 },
    { slug: "matthew", en: "Matthew", ta: "மத்தேயு", hi: "मत्ती", testament: "New", chapters: 28 },
    { slug: "mark", en: "Mark", ta: "மாற்கு", hi: "मरकुस", testament: "New", chapters: 16 },
    { slug: "luke", en: "Luke", ta: "லூக்கா", hi: "लूका", testament: "New", chapters: 24 },
    { slug: "john", en: "John", ta: "யோவான்", hi: "यूहन्ना", testament: "New", chapters: 21 },
    { slug: "acts", en: "Acts", ta: "அப்போஸ்தலர் நடபடிகள்", hi: "प्रेरितों के काम", testament: "New", chapters: 28 },
    { slug: "romans", en: "Romans", ta: "ரோமர்", hi: "रोमियों", testament: "New", chapters: 16 },
    { slug: "1corinthians", en: "1 Corinthians", ta: "1 கொரிந்தியர்", hi: "1 कुरिन्थियों", testament: "New", chapters: 16 },
    { slug: "2corinthians", en: "2 Corinthians", ta: "2 கொரிந்தியர்", hi: "2 कुरिन्थियों", testament: "New", chapters: 13 },
    { slug: "galatians", en: "Galatians", ta: "கலாத்தியர்", hi: "गलातियों", testament: "New", chapters: 6 },
    { slug: "ephesians", en: "Ephesians", ta: "எபேசியர்", hi: "इफिसियों", testament: "New", chapters: 6 },
    { slug: "philippians", en: "Philippians", ta: "பிலிப்பியர்", hi: "फिलिप्पियों", testament: "New", chapters: 4 },
    { slug: "colossians", en: "Colossians", ta: "கொலோசெயர்", hi: "कुलुस्सियों", testament: "New", chapters: 4 },
    { slug: "1thessalonians", en: "1 Thessalonians", ta: "1 தெசலோனிக்கேயர்", hi: "1 थिस्सलुनीकियों", testament: "New", chapters: 5 },
    { slug: "2thessalonians", en: "2 Thessalonians", ta: "2 தெசலோனிக்கேயர்", hi: "2 थिस्सलुनीकियों", testament: "New", chapters: 3 },
    { slug: "1timothy", en: "1 Timothy", ta: "1 தீமோத்தேயு", hi: "1 तीमुथियुस", testament: "New", chapters: 6 },
    { slug: "2timothy", en: "2 Timothy", ta: "2 தீமோத்தேயு", hi: "2 तीमुथियुस", testament: "New", chapters: 4 },
    { slug: "titus", en: "Titus", ta: "தீத்து", hi: "तीतुस", testament: "New", chapters: 3 },
    { slug: "philemon", en: "Philemon", ta: "பிலேமோன்", hi: "फिलेमोन", testament: "New", chapters: 1 },
    { slug: "hebrews", en: "Hebrews", ta: "எபிரெயர்", hi: "इब्रानियों", testament: "New", chapters: 13 },
    { slug: "james", en: "James", ta: "யாக்கோபு", hi: "याकूब", testament: "New", chapters: 5 },
    { slug: "1peter", en: "1 Peter", ta: "1 பேதுரு", hi: "1 पतरस", testament: "New", chapters: 5 },
    { slug: "2peter", en: "2 Peter", ta: "2 பேதுரு", hi: "2 पतरस", testament: "New", chapters: 3 },
    { slug: "1john", en: "1 John", ta: "1 யோவான்", hi: "1 यूहन्ना", testament: "New", chapters: 5 },
    { slug: "2john", en: "2 John", ta: "2 யோவான்", hi: "2 यूहन्ना", testament: "New", chapters: 1 },
    { slug: "3john", en: "3 John", ta: "3 யோவான்", hi: "3 यूहन्ना", testament: "New", chapters: 1 },
    { slug: "jude", en: "Jude", ta: "யூதா", hi: "यहूदा", testament: "New", chapters: 1 },
    { slug: "revelation", en: "Revelation", ta: "வெளிப்படுத்தின விசேஷம்", hi: "प्रकाशितवाक्य", testament: "New", chapters: 22 },
  ]);

  /**
   * Fetches the COMPLETE text of one chapter (every verse) of any book, in
   * any of the three supported languages, live from the free Bible API.
   * @param {"en"|"ta"|"hi"} lang
   * @param {string} bookSlug - e.g. "john", "1corinthians"
   * @param {number} chapter
   * @returns {Promise<Array<{verse: number, text: string}>>}
   */
  async function fetchChapter(lang, bookSlug, chapter) {
    const version = BIBLE_VERSION[lang].id;
    const url = `https://cdn.jsdelivr.net/gh/wldeh/bible-api/bibles/${version}/books/${bookSlug}/chapters/${chapter}.json`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s safety timeout

    let response;
    try {
      response = await fetch(url, { signal: controller.signal });
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      throw new Error(`Bible API request failed with status ${response.status}`);
    }

    const payload = await response.json();
    const rawVerses = Array.isArray(payload) ? payload : payload.data || payload.verses || [];

    return rawVerses.map((entry, index) => ({
      verse: Number(entry.verse ?? entry.verseNumber ?? index + 1),
      text: String(entry.text ?? entry.verseText ?? ""),
    }));
  }

  /* -----------------------------------------------------------------------
     Verse pools, grouped by time of day, for the instant "Today" verse.
     Each entry has real text in English, Tamil, and Hindi. One is chosen at
     random from the matching pool on every page load.
     ----------------------------------------------------------------------- */
  const VERSE_POOL = Object.freeze({
    morning: [
      {
        book: "Lamentations", bookSlug: "lamentations", chapter: 3, verse: 22,
        en: "It is of the Lord's mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.",
        ta: "கர்த்தருடைய கிருபைகளினால் நாம் நிர்மூலமாகவில்லை, அவருடைய இரக்கங்கள் ஒழிந்துபோகாதவைகள். அவைகள் அதிகாலை தோறும் புதியவைகளாயிருக்கிறது; உம்முடைய உண்மை பெரிதாயிருக்கிறது.",
        hi: "हम मिट नहीं गए, यह यहोवा की महाकरुणा का फल है; क्योंकि उसकी दया प्रतिदिन नई होती है, और उसकी सच्चाई महान है।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 90, verse: 14,
        en: "O satisfy us early with thy mercy; that we may rejoice and be glad all our days.",
        ta: "காலையிலே உம்முடைய கிருபையால் எங்களைத் திருப்தியாக்கும்; அப்பொழுது நாங்கள் எங்கள் நாட்களெல்லாம் மகிழ்ந்து களிகூருவோம்.",
        hi: "भोर को हम को अपनी करुणा से तृप्त कर, तब हम अपने जीवन भर आनन्दित और मगन रहेंगे।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 143, verse: 8,
        en: "Cause me to hear thy lovingkindness in the morning; for in thee do I trust: cause me to know the way wherein I should walk; for I lift up my soul unto thee.",
        ta: "காலையிலே உம்முடைய கிருபையை எனக்குக் கேட்கப்பண்ணும்; உம்மையே நம்பியிருக்கிறேன்; நான் நடக்கவேண்டிய வழியை எனக்குத் தெரியப்படுத்தும்; உம்மிடத்தில் என் ஆத்துமாவை ஏறெடுக்கிறேன்.",
        hi: "भोर को मुझे अपनी करुणा का समाचार दे, क्योंकि मैं तुझ पर भरोसा रखता हूँ; जिस मार्ग पर मुझे चलना है वह मुझे बता, क्योंकि मैं तेरी ओर मन लगाए हुए हूँ।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 5, verse: 3,
        en: "My voice shalt thou hear in the morning, O Lord; in the morning will I direct my prayer unto thee, and will look up.",
        ta: "கர்த்தாவே, காலையில் என் சத்தத்தைக் கேட்பீர்; காலையில் என் விண்ணப்பத்தை உமக்கு முன்பாக வைத்துக் காத்திருப்பேன்.",
        hi: "हे यहोवा, भोर को तू मेरी वाणी सुनेगा; भोर को मैं तेरे लिये अपनी विनती को क्रम से कहकर ठहरा रहूंगा।",
      },
      {
        book: "Isaiah", bookSlug: "isaiah", chapter: 40, verse: 31,
        en: "But they that wait upon the Lord shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.",
        ta: "கர்த்தருக்குக் காத்திருக்கிறவர்களோ புதுப்பெலன் அடைந்து, கழுகுகளைப்போலச் செட்டைகளை அடித்து எழும்புவார்கள்; அவர்கள் ஓடினாலும் இளைப்படையார்கள், நடந்தாலும் சோர்ந்துபோகார்கள்.",
        hi: "परन्तु जो यहोवा की बाट जोहते हैं, वे नया बल प्राप्त करते हैं, वे उकाबों के समान उड़ेंगे, वे दौड़ेंगे और श्रान्त न होंगे, चलेंगे और थकित न होंगे।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 118, verse: 24,
        en: "This is the day which the Lord hath made; we will rejoice and be glad in it.",
        ta: "இது கர்த்தர் உண்டாக்கின நாள்; இதில் களிகூர்ந்து மகிழக்கடவோம்.",
        hi: "आज का दिन यहोवा का बनाया हुआ है; हम इसमें मगन और आनन्दित होंगे।",
      },
    ],
    afternoon: [
      {
        book: "Proverbs", bookSlug: "proverbs", chapter: 3, verse: 5,
        en: "Trust in the Lord with all thine heart; and lean not unto thine own understanding.",
        ta: "உன் சுயபுத்தியின்மேல் சாயாமல், உன் முழு இருதயத்தோடும் கர்த்தரில் நம்பிக்கையாயிருந்து,",
        hi: "तू अपनी समझ का सहारा न लेना, वरन् सम्पूर्ण मन से यहोवा पर भरोसा रखना।",
      },
      {
        book: "Proverbs", bookSlug: "proverbs", chapter: 3, verse: 6,
        en: "In all thy ways acknowledge him, and he shall direct thy paths.",
        ta: "உன் வழிகளிலெல்லாம் அவரை நினைத்துக்கொள், அப்பொழுது அவர் உன் பாதைகளைச் செவ்வைப்படுத்துவார்.",
        hi: "उसी को स्मरण करके सब काम करना, तब वह तेरे लिये सीधा मार्ग निकालेगा।",
      },
      {
        book: "Romans", bookSlug: "romans", chapter: 8, verse: 28,
        en: "And we know that all things work together for good to them that love God, to them who are the called according to his purpose.",
        ta: "அன்றியும், அவருடைய தீர்மானத்தின்படி அழைக்கப்பட்டவர்களாய் தேவனிடத்தில் அன்புகூருகிறவர்களுக்குச் சகலமும் நன்மைக்கு ஏதுவாக நடக்கிறதென்று அறிந்திருக்கிறோம்.",
        hi: "और हम जानते हैं कि जो लोग परमेश्वर से प्रेम रखते हैं, उनके लिये सब बातें मिलकर भलाई ही को उत्पन्न करती हैं।",
      },
      {
        book: "Philippians", bookSlug: "philippians", chapter: 4, verse: 13,
        en: "I can do all things through Christ which strengtheneth me.",
        ta: "என்னைப் பெலப்படுத்துகிற கிறிஸ்துவினாலே எல்லாவற்றையுஞ் செய்ய எனக்குப் பெலன் உண்டு.",
        hi: "जो मुझे सामर्थ्य देता है उसमें मैं सब कुछ कर सकता हूँ।",
      },
      {
        book: "Colossians", bookSlug: "colossians", chapter: 3, verse: 23,
        en: "And whatsoever ye do, do it heartily, as to the Lord, and not unto men.",
        ta: "நீங்கள் எதைச் செய்தாலும் மனுஷருக்கென்று செய்யாமல், கர்த்தருக்கென்று மனப்பூர்வமாய்ச் செய்யுங்கள்.",
        hi: "और जो कुछ भी करो, मन लगाकर करो, यह समझकर कि प्रभु के लिये करते हो, मनुष्यों के लिये नहीं।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 121, verse: 1,
        en: "I will lift up mine eyes unto the hills, from whence cometh my help.",
        ta: "மலைகளுக்கு நேராக என் கண்களை ஏறெடுக்கிறேன்; என் சகாயம் எங்கிருந்து வரும்.",
        hi: "मैं अपनी आंखें पहाड़ों की ओर लगाऊंगा, मेरी सहायता कहां से आएगी?",
      },
    ],
    evening: [
      {
        book: "Psalms", bookSlug: "psalms", chapter: 46, verse: 1,
        en: "God is our refuge and strength, a very present help in trouble.",
        ta: "தேவன் நமக்கு அடைக்கலமும் பெலனும், ஆபத்துக்காலத்தில் அநுகூலமான துணையுமானவர்.",
        hi: "परमेश्वर हमारा शरणस्थान और बल है, संकट में अति सहज से मिलने वाला सहायक।",
      },
      {
        book: "Matthew", bookSlug: "matthew", chapter: 11, verse: 28,
        en: "Come unto me, all ye that labour and are heavy laden, and I will give you rest.",
        ta: "வருத்தப்பட்டுப் பாரஞ்சுமக்கிறவர்களே! நீங்கள் எல்லாரும் என்னிடத்தில் வாருங்கள்; நான் உங்களுக்கு இளைப்பாறுதல் தருவேன்.",
        hi: "हे सब परिश्रम करने वालो और बोझ से दबे लोगो, मेरे पास आओ; मैं तुम्हें विश्राम दूँगा।",
      },
      {
        book: "Philippians", bookSlug: "philippians", chapter: 4, verse: 6,
        en: "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.",
        ta: "நீங்கள் ஒன்றுக்கும் கவலைப்படாமல், எல்லாவற்றையுங்குறித்து உங்கள் விண்ணப்பங்களை ஸ்தோத்திரத்தோடே கூடிய ஜெபத்தினாலும் வேண்டுதலினாலும் தேவனுக்குத் தெரியப்படுத்துங்கள்.",
        hi: "किसी भी बात की चिन्ता मत करो; परन्तु हर एक बात में तुम्हारे निवेदन प्रार्थना और विनती के द्वारा धन्यवाद के साथ परमेश्वर के सम्मुख उपस्थित किए जाएं।",
      },
      {
        book: "Romans", bookSlug: "romans", chapter: 12, verse: 2,
        en: "And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.",
        ta: "நீங்கள் இந்த உலகத்திற்கு ஒத்த வேஷம்தரியாமல், தேவனுடைய நன்மையும் பிரியமும் பரிபூரணமுமான சித்தம் இன்னதென்று பகுத்தறியத்தக்கதாக, உங்கள் மனம் புதிதாகிறதினாலே மறுரூபமாகுங்கள்.",
        hi: "और इस संसार के सदृश न बनो; परन्तु तुम्हारे मन के नये हो जाने से तुम्हारा चाल-चलन भी बदलता जाए।",
      },
      {
        book: "Ephesians", bookSlug: "ephesians", chapter: 2, verse: 8,
        en: "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God.",
        ta: "கிருபையினாலே விசுவாசத்தைக்கொண்டு இரட்சிக்கப்பட்டீர்கள்; இது உங்களால் உண்டானதல்ல, இது தேவனுடைய ஈவு;",
        hi: "क्योंकि विश्वास के द्वारा अनुग्रह ही से तुम्हारा उद्धार हुआ है; और यह तुम्हारी ओर से नहीं, वरन् परमेश्वर का दान है।",
      },
      {
        book: "Jeremiah", bookSlug: "jeremiah", chapter: 29, verse: 11,
        en: "For I know the thoughts that I think toward you, saith the Lord, thoughts of peace, and not of evil, to give you an expected end.",
        ta: "நீங்கள் எதிர்பார்த்திருக்கும் முடிவை உங்களுக்குக் கொடுக்கும்படிக்கு, நான் உங்கள் பேரில் நினைத்திருக்கிற நினைவுகளை அறிவேன் என்று கர்த்தர் சொல்லுகிறார்.",
        hi: "क्योंकि यहोवा की यह वाणी है, कि जो कल्पनाएं मैं तुम्हारे विषय में करता हूँ उन्हें मैं जानता हूँ, वे कुशल ही की हैं, हानि की नहीं।",
      },
    ],
    night: [
      {
        book: "Psalms", bookSlug: "psalms", chapter: 4, verse: 8,
        en: "I will both lay me down in peace, and sleep: for thou, Lord, only makest me dwell in safety.",
        ta: "சமாதானத்தோடே படுத்துக்கொள்ளுவேன், நித்திரையும் பண்ணுவேன்; கர்த்தாவே, தனியாக என்னைச் சுகமாய் வாசம்பண்ணப்பண்ணுகிறவர் நீரே.",
        hi: "मैं शान्ति से लेट जाऊंगा, और सो भी जाऊंगा; क्योंकि हे यहोवा, केवल तू ही मुझे निडर बसाए रखता है।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 121, verse: 4,
        en: "Behold, he that keepeth Israel shall neither slumber nor sleep.",
        ta: "இதோ, இஸ்ரவேலைக் காக்கிறவர் நித்திரையும் செய்யார், தூக்கமும் கொள்ளார்.",
        hi: "देख, इस्राएल का रखवाला न ऊंघने और न सोने पाएगा।",
      },
      {
        book: "Psalms", bookSlug: "psalms", chapter: 91, verse: 1,
        en: "He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty.",
        ta: "உன்னதமானவரின் மறைவிடத்தில் இருக்கிறவன் சர்வவல்லவரின் நிழலிலே தங்கியிருப்பான்.",
        hi: "जो परमप्रधान की आड़ में बैठा रहता है, वह सर्वशक्तिमान की छाया में टिका रहेगा।",
      },
      {
        book: "Isaiah", bookSlug: "isaiah", chapter: 41, verse: 10,
        en: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness.",
        ta: "நீ பயப்படாதே, நான் உன்னுடனே இருக்கிறேன்; திகையாதே, நான் உன் தேவன்; நான் உன்னைப் பலப்படுத்தி உனக்குச் சகாயம்பண்ணுவேன், என் நீதியின் வலதுகரத்தினால் உன்னைத் தாங்குவேன்.",
        hi: "मत डर, क्योंकि मैं तेरे संग हूँ, इधर-उधर मत ताक, क्योंकि मैं तेरा परमेश्वर हूँ; मैं तुझे दृढ़ करूँगा और तेरी सहायता करूँगा।",
      },
      {
        book: "John", bookSlug: "john", chapter: 14, verse: 27,
        en: "Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.",
        ta: "சமாதானத்தை உங்களுக்கு வைத்துப்போகிறேன், என்னுடைய சமாதானத்தையே உங்களுக்குக் கொடுக்கிறேன்; உலகம் கொடுக்கிறபிரகாரம் நான் உங்களுக்குக் கொடுக்கிறதில்லை.",
        hi: "मैं तुम्हें शान्ति दिए जाता हूँ, अपनी शान्ति तुम्हें देता हूँ; जैसे जगत देता है, मैं तुम्हें वैसे नहीं देता। तुम्हारा मन व्याकुल न हो, और न डरे।",
      },
      {
        book: "Proverbs", bookSlug: "proverbs", chapter: 3, verse: 24,
        en: "When thou liest down, thou shalt not be afraid: yea, thou shalt lie down, and thy sleep shall be sweet.",
        ta: "நீ படுத்துக்கொள்ளும்போது பயப்படாதிருப்பாய்; படுத்துக்கொள்ளுவாய், உன் நித்திரை இன்பமாயிருக்கும்.",
        hi: "जब तू लेटे, तब भय न खाना; तू लेट जाएगा, और तेरी नींद मीठी होगी।",
      },
    ],
  });

  /**
   * @param {"morning"|"afternoon"|"evening"|"night"} period
   * @returns {object} a random verse object from that period's pool
   */
  function pickRandomVerse(period) {
    const pool = VERSE_POOL[period] || VERSE_POOL.morning;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /* -----------------------------------------------------------------------
     Bible stories — short, blog-style retellings for the "Stories" section.
     English is complete for every entry; Tamil/Hindi titles are included so
     the section still localizes its headings even before a full translated
     retelling is added. Add more stories by pushing more objects here,
     following the same shape.
     ----------------------------------------------------------------------- */
  const STORIES = Object.freeze([
    {
      slug: "creation",
      title: { en: "The Creation of the World", ta: "உலகத்தின் சிருஷ்டிப்பு", hi: "सृष्टि की रचना" },
      reference: "Genesis 1–2",
      bookSlug: "genesis", chapter: 1,
      summary: {
        en: "In six days, God speaks the world into being — light, sky, land and sea, plants, sun and moon, every living creature, and finally man and woman, made in his own image. On the seventh day, he rests, and calls all of it good.",
      },
    },
    {
      slug: "noahs-ark",
      title: { en: "Noah's Ark", ta: "நோவாவின் பேழை", hi: "नूह का जहाज़" },
      reference: "Genesis 6–9",
      bookSlug: "genesis", chapter: 6,
      summary: {
        en: "As the world fills with violence, God asks one faithful man, Noah, to build a massive ark and gather two of every kind of animal. The flood comes, lasts forty days, and when the waters recede, God sets a rainbow in the sky as a promise never to flood the whole earth again.",
      },
    },
    {
      slug: "david-and-goliath",
      title: { en: "David and Goliath", ta: "தாவீதும் கோலியாத்தும்", hi: "दाऊद और गोलियत" },
      reference: "1 Samuel 17",
      bookSlug: "1samuel", chapter: 17,
      summary: {
        en: "A giant named Goliath taunts the armies of Israel for forty days, and no soldier dares to face him. A shepherd boy named David steps forward with only a sling and five stones, and — trusting in God rather than armor — brings the giant down with a single throw.",
      },
    },
    {
      slug: "daniel-lions-den",
      title: { en: "Daniel in the Lions' Den", ta: "தானியேல் சிங்கக் குகையில்", hi: "दानिय्येल सिंहों की मांद में" },
      reference: "Daniel 6",
      bookSlug: "daniel", chapter: 6,
      summary: {
        en: "Jealous officials trick the king into signing a law that makes praying to God a crime punishable by death. Daniel keeps praying anyway, is thrown to the lions overnight, and is found the next morning completely unharmed — protected, he says, because he was found innocent before God.",
      },
    },
    {
      slug: "the-good-samaritan",
      title: { en: "The Good Samaritan", ta: "நல்ல சமாரியன்", hi: "भला सामरी" },
      reference: "Luke 10:25–37",
      bookSlug: "luke", chapter: 10,
      summary: {
        en: "A man is beaten and left for dead on the road, and two religious men pass by without helping. It's a Samaritan — someone from a group his listeners looked down on — who stops, bandages his wounds, and pays for his care. Jesus tells the story to answer the question, \"who is my neighbor?\"",
      },
    },
    {
      slug: "the-prodigal-son",
      title: { en: "The Prodigal Son", ta: "செலவழித்த மகன்", hi: "उड़ाऊ पुत्र" },
      reference: "Luke 15:11–32",
      bookSlug: "luke", chapter: 15,
      summary: {
        en: "A younger son takes his inheritance early, wastes it all, and comes home starving and ashamed, rehearsing an apology. Before he can finish it, his father — who has been watching the road — runs to meet him, embraces him, and throws a celebration, because \"this son of mine was dead, and is alive again.\"",
      },
    },
    {
      slug: "feeding-the-5000",
      title: { en: "Feeding the Five Thousand", ta: "ஐயாயிரம் பேருக்கு உணவளித்தல்", hi: "पांच हज़ार को भोजन" },
      reference: "John 6:1–14",
      bookSlug: "john", chapter: 6,
      summary: {
        en: "A crowd of thousands follows Jesus into the hills with nothing to eat. A boy offers five small loaves and two fish — and Jesus gives thanks, breaks the bread, and it's enough not only to feed everyone, but to fill twelve baskets with what's left over.",
      },
    },
    {
      slug: "the-resurrection",
      title: { en: "The Resurrection", ta: "உயிர்த்தெழுதல்", hi: "पुनरुत्थान" },
      reference: "Luke 24:1–12",
      bookSlug: "luke", chapter: 24,
      summary: {
        en: "Three days after the crucifixion, women arrive at the tomb at dawn to anoint Jesus' body, and find the stone rolled away and the tomb empty. \"Why do you seek the living among the dead?\" an angel asks them. \"He is not here; he has risen.\"",
      },
    },
  ]);

  ns.data = {
    BIBLE_VERSION,
    BIBLE_BOOKS,
    VERSE_POOL,
    STORIES,
    fetchChapter,
    pickRandomVerse,
  };
})(window.DV);
