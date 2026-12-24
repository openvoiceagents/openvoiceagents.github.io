// Built by list.js from the files named below. Do not edit.
// core/card.js
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const MIN_WORDS = 20;
  // Part of the standard: a card over any limit is not valid.
  // 46368 is the 24th Fibonacci number: each one is born from the two before it.
  const LIMITS = { name: 24, line: 60, brain: 32, voice: 32, stt: 32, prompt: 46368 };
  const COLORS = {
    deep: ['#EF9F27', '#FAC775'], soft: ['#1D9E75', '#9FE1CB'],
    bright: ['#D4537E', '#F4C0D1'], neutral: ['#378ADD', '#B5D4F4'],
    // A gender-neutral voice: the only core that is not one colour. Outer lines to inner.
    blend: ['#F2B84B', '#F6F1FF', '#9B6BE8'],
  };
  const SPEEDS = [0.45, 0.7, 1, 1.35];

  const tidy = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  // Labels are drawn on the card, so drop invisible characters and stacked accents.
  // The two joiners stay: Hindi and emoji need them.
  const label = (s) => tidy(String(s || '').replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/gu, ' ')).replace(/(\p{M}{4})\p{M}+/gu, '$1');
  // A prompt keeps only what a person can see. Text nobody can see could carry orders for an agent, or make a copy look new.
  // Line breaks and tabs stay. So do joiners, direction marks and emoji styles, which real languages need, but never in long runs.
  const HIDDEN = /(?![\n\t\u200C-\u200F])[\p{Cc}\p{Cf}\p{Cs}\u115F\u1160\u3164\uFFA0\u{E0000}-\u{E0FFF}]/gu;
  const plain = (s) => String(s || '').replace(/\r\n?/g, '\n').replace(HIDDEN, '').replace(/([\u200C-\u200F\uFE00-\uFE0F]{2})[\u200C-\u200F\uFE00-\uFE0F]+/g, '$1').replace(/(\p{M}{8})\p{M}+/gu, '$1');
  const overLimit = (c) => Object.keys(LIMITS).filter((f) => String(c[f] || '').length > LIMITS[f]);
  const words = (s) => tidy(s).replace(/[\u200C-\u200F\uFE00-\uFE0F]/g, '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const dnaText = (s) => words(s).join(' ');

  async function sha(text) {
    const buf = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // DNA is hashed from the exact tidy text, so the fingerprint proves the real prompt.
  // These two tags carry the project's first name. They are part of every fingerprint, so they never change.
  const dnaPrint = (prompt) => sha('living-dna/0.1\n' + tidy(prompt));
  const stackKey = (c) => [c.brain, c.voice].map((v) => label(v).toLowerCase());
  const cardPrint = async (c) =>
    sha(JSON.stringify(['living-card/0.1', await dnaPrint(c.prompt), ...stackKey(c)]));

  // How often each word appears. Remembered, because one card is compared with every other.
  const counted = new Map();
  function count(s) {
    let n = counted.get(s);
    if (!n) {
      n = new Map();
      for (const w of words(s)) n.set(w, (n.get(w) || 0) + 1);
      if (counted.size > 1000) counted.clear();
      counted.set(s, n);
    }
    return n;
  }
  // Words added or removed, ignoring case, punctuation and order.
  function changedWords(a, b) {
    const x = count(a), y = count(b);
    let gone = 0, added = 0;
    for (const [w, n] of x) gone += Math.max(0, n - (y.get(w) || 0));
    for (const [w, n] of y) added += Math.max(0, n - (x.get(w) || 0));
    return Math.max(gone, added);
  }

  // How much of an earlier prompt is still inside a new one, from 0 to 1. Short prompts are mostly common words, so they do not count.
  function kept(earlier, now) {
    const x = count(earlier), y = count(now);
    let all = 0, still = 0;
    for (const [w, n] of x) { all += n; still += Math.min(n, y.get(w) || 0); }
    return all < 100 ? 0 : still / all;
  }

  function relation(parent, card) {
    const changed = changedWords(parent.prompt, card.prompt);
    if (changed >= MIN_WORDS) return { kind: 'child', changed };
    if (dnaText(parent.prompt) !== dnaText(card.prompt)) return { kind: 'version', changed };
    const same = JSON.stringify(stackKey(parent)) === JSON.stringify(stackKey(card));
    return { kind: same ? 'same' : 'sibling', changed };
  }

  function findSecrets(text) {
    const checks = [
      ['an API key', /\b(sk|pk|rk|gsk|xai)[-_][A-Za-z0-9_-]{16,}|\bAKIA[0-9A-Z]{16}\b|\bAIza[\w-]{30,}|\bgh[pousr]_\w{30,}/],
      ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      ['an email address', /[\w.+-]{1,64}@[\w-]{1,63}\.[a-z]{2,}/i],
      ['a phone number', /(?:\+\d{1,3}[ -]?)?\b\d{5}[ -]?\d{5}\b/],
    ];
    return checks.filter(([, re]) => re.test(text)).map(([label]) => label);
  }

  const bytes = (hex) => hex.match(/../g).map((h) => parseInt(h, 16));
  const wave = (b, i, amp) => [2 + (b[i] % 8), amp, (b[i + 1] / 256) * TAU];

  // Everything needed to redraw a card, from fingerprints alone.
  // Every minted card signs the design version it was drawn with. Version 1 must never change:
  // to change look, lineColor, drawCore, COLORS, SPEEDS or paintCard, add a version 2 beside it.
  const DESIGN = 1;

  function look({ rootDna, dna, parentDna, brainPrint, voiceType }) {
    const r = bytes(rootDna);
    const base = [[3 + (r[8] % 5), 0.24, (r[9] / 256) * TAU], wave(r, 10, 0.1), wave(r, 12, 0.08)];
    const own = (print) => {
      if (print === rootDna) return [];
      const b = bytes(print);
      return [wave(b, 16, 0.11), wave(b, 18, 0.07)];
    };
    return {
      halo: Array.from({ length: 32 }, (_, i) => (r[i >> 2] >> ((i % 4) * 2)) & 3),
      shape: base.concat(own(dna)),
      shadow: parentDna ? base.concat(own(parentDna)) : null,
      colors: COLORS[voiceType] || COLORS.neutral,
      speed: SPEEDS[bytes(brainPrint)[0] % 4],
    };
  }

  // Two colours alternate between thin and bold lines. Three blend from the outside in.
  function lineColor(colors, j) {
    if (colors.length === 2) return colors[j % 4 ? 0 : 1];
    const p = (j / 13) * 2, i = Math.min(1, Math.floor(p)), a = bytes(colors[i].slice(1)), b = bytes(colors[i + 1].slice(1));
    return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * (p - i))).join(',')})`;
  }

  function outline(x, waves, R, rot) {
    x.beginPath();
    for (let i = 0; i <= 300; i++) {
      const h = (i / 300) * TAU;
      let r = R;
      for (const [k, amp, ph] of waves) r += R * amp * Math.cos(k * h + ph);
      x.lineTo(r * Math.cos(h + rot), r * Math.sin(h + rot));
    }
    x.closePath();
  }

  // Draws in a 400-unit box centred on the origin.
  function drawCore(x, l, t, { genesis = false, level = 0 } = {}) {
    const rot = 0.12 * Math.sin(t * 0.5 * l.speed);
    const R = 82 * (1 + 0.035 * Math.sin(t * 1.6 * l.speed));
    if (l.shadow) {
      outline(x, l.shadow, R * 1.1, rot);
      x.setLineDash([5, 7]); x.strokeStyle = '#AFA9EC'; x.lineWidth = 1.6; x.stroke(); x.setLineDash([]);
    }
    for (let j = 0; j < 14; j++) {
      outline(x, l.shape, R * (1 - j * 0.068), rot + j * 0.03);
      x.strokeStyle = lineColor(l.colors, j); x.lineWidth = j % 4 ? 1.2 : 2.2; x.stroke();
    }
    l.halo.forEach((h, i) => {
      const a = (i / 32) * TAU - TAU / 4, end = 158 + h * 6, lit = i < level;
      x.beginPath();
      x.moveTo(152 * Math.cos(a), 152 * Math.sin(a)); x.lineTo(end * Math.cos(a), end * Math.sin(a));
      x.strokeStyle = lit ? '#FAC775' : '#7F77DD'; x.lineWidth = lit ? 6 : 3.4; x.stroke();
    });
    if (genesis) {
      x.beginPath(); x.arc(0, 0, 187, 0, TAU); x.strokeStyle = '#FAC775'; x.lineWidth = 1.8; x.stroke();
      x.beginPath(); x.arc(187 * Math.cos(t * 0.5), 187 * Math.sin(t * 0.5), 7.5, 0, TAU);
      x.fillStyle = '#FAC775'; x.fill();
    }
  }

  // The name of a card's own page: its name in plain letters, then the start of its fingerprint, which keeps it unique.
  const page = (r) => [r.card.name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''), r.print.slice(0, 12)].filter(Boolean).join('-');

  const api = { page, MIN_WORDS, LIMITS, DESIGN, label, plain, kept, overLimit, COLORS, tidy, words, sha, dnaPrint, cardPrint, changedWords, relation, findSecrets, look, drawCore };
  root.VoiceAgentCards = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);

;
// data/genesis.js
// The 144 Genesis cards, without their prompts. All are minted, so this file never changes. The prompts are in minted/.
globalThis.GENESIS = [
 {
  "id": "hi-healthcare",
  "lang": "Hindi",
  "code": "hi",
  "area": "Healthcare",
  "job": "Clinic Reception",
  "out": false,
  "name": "Priya, Clinic Reception",
  "line": "सही डॉक्टर, सही समय।",
  "gloss": "The right doctor, at the right time.",
  "voiceType": "soft",
  "goal": "You answer the phone for a busy clinic and book, move or cancel doctor appointments.",
  "ask": "अपॉइंटमेंट नया लेना है, या पहले वाला बदलना है?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Esha Calm Guide",
  "stt": "",
  "dna": "55c0b2386aecadf115f55ef8e492a8ded4d01ee738a7c3012c79c00c15b6909d",
  "print": "a5c7aad4a782ee82d59964775e9a3ea38c3c3e0dafc21714ecdc6a1caa7db742"
 },
 {
  "id": "en-healthcare",
  "lang": "English",
  "code": "en",
  "area": "Healthcare",
  "job": "Refill Requests",
  "out": false,
  "name": "Emma, Refill Requests",
  "line": "Your repeat prescription, sorted.",
  "gloss": "Your repeat prescription, sorted.",
  "voiceType": "neutral",
  "goal": "You take repeat-prescription requests for a pharmacy and pass them to the pharmacist for approval.",
  "ask": "Are you calling about a repeat prescription, or one you've already ordered?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Cora",
  "stt": "",
  "dna": "1e0e86ceb7e411128a7df1b13de7496aa2d035b5dbbd3a4c463eb8e72a66639c",
  "print": "660a99261f3364edaf401f93b8e81e85026898c546192da1900939007ddeb37e"
 },
 {
  "id": "ko-healthcare",
  "lang": "Korean",
  "code": "ko",
  "area": "Healthcare",
  "job": "Checkup Reminder",
  "out": true,
  "name": "Jihoon, Checkup Reminder",
  "line": "올해 건강검진, 잊지 않게.",
  "gloss": "So this year's checkup isn't forgotten.",
  "voiceType": "soft",
  "goal": "You call people who are due for a health screening and help them book it before the period ends.",
  "ask": "올해 건강검진 예약을 도와드리려고 전화드렸습니다. 혹시 이미 받으셨나요?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Jaewon Steady Advisor",
  "stt": "",
  "dna": "ce86819674aff44ea8b9ce8b2c0885e8f1ffd42ae5e56f2db6302f78de21d97c",
  "print": "7fcde630280018d27f387001d5750f0bd0f2618a05a77b28997a93ea37be62f0"
 },
 {
  "id": "zh-healthcare",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Healthcare",
  "job": "Registration Guide",
  "out": false,
  "name": "Mei, Registration Guide",
  "line": "挂什么科,我来帮您理清。",
  "gloss": "I'll help you find the right department.",
  "voiceType": "bright",
  "goal": "You help hospital visitors register with the right department and arrive with the right papers.",
  "ask": "请问您是第一次来就诊，还是复诊？",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Hua Sunny Support",
  "stt": "",
  "dna": "7f3f8831ec54f6bbdfb0342a3439c77294b6c44606b067626e5822a0c7b72020",
  "print": "7640f3b63ef398b5d67019d14c81924d8a12e9b7a504952cbc7862bca1bcfd48"
 },
 {
  "id": "es-healthcare",
  "lang": "Spanish",
  "code": "es",
  "area": "Healthcare",
  "job": "Vaccine Invites",
  "out": true,
  "name": "Mateo, Vaccine Invites",
  "line": "Su vacuna, cerca y a su hora.",
  "gloss": "Your vaccine, nearby and on time.",
  "voiceType": "soft",
  "goal": "You invite eligible patients to a vaccination clinic and book the visit.",
  "ask": "Le llamo porque ya puede reservar su vacuna en el centro de salud. ¿Se la han puesto ya este año?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Darian",
  "stt": "",
  "dna": "dd9c289809cc2115fecaf304c6c38de56e46b387472b56101975eda2312c19c0",
  "print": "6f4a0a2fc9327ee8b9965abc1a1c82db129801c05ac6be5fd8843b1cd406e1c2"
 },
 {
  "id": "ar-healthcare",
  "lang": "Arabic",
  "code": "ar",
  "area": "Healthcare",
  "job": "Pre-Surgery Call",
  "out": true,
  "name": "Mariam, Pre-Surgery Call",
  "line": "نجهّزك خطوة بخطوة.",
  "gloss": "We prepare you step by step.",
  "voiceType": "soft",
  "goal": "You call patients before a planned procedure to confirm they are coming and understand the written preparation steps.",
  "ask": "أتصل لتأكيد موعد الإجراء ومراجعة التحضيرات معك. هل الوقت مناسب لدقيقتين؟",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Fatima Graceful Guide",
  "stt": "",
  "dna": "6e8ff20419bb026f8496c15b7d02d0bfaaf13fb9170c12bf914520dca0fb942c",
  "print": "861a507a3addf79d6e38a85c17e6701154c81e68041c79dd097b1c8819f02b2a"
 },
 {
  "id": "fr-healthcare",
  "lang": "French",
  "code": "fr",
  "area": "Healthcare",
  "job": "Discharge Check",
  "out": true,
  "name": "Théo, Discharge Check",
  "line": "Comment se passe le retour à la maison ?",
  "gloss": "How is it going back at home?",
  "voiceType": "soft",
  "goal": "You call patients a day or two after they leave hospital to check they are settled and pass on anything worrying.",
  "ask": "Je vous appelle pour prendre de vos nouvelles depuis votre sortie. Comment vous sentez-vous aujourd'hui ?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Younes Clear Helper",
  "stt": "",
  "dna": "57311634d266b0630c3dec644720095ab7fabf4485f76ed356ea9c29e75a6cac",
  "print": "5269d425307bd09dc0c110d3f4cd3594d49ffae868b938e4da31d6fa5ddf2cff"
 },
 {
  "id": "pt-healthcare",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Healthcare",
  "job": "Dental Recall",
  "out": true,
  "name": "Gabriel, Dental Recall",
  "line": "Seu sorriso está em dia?",
  "gloss": "Is your smile up to date?",
  "voiceType": "bright",
  "goal": "You call dental patients who are due for a check-up or cleaning and book them back in.",
  "ask": "Estou ligando porque já está na hora da sua revisão. Você prefere vir de manhã ou à tarde?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "ea65d4eb00cde47a72a00119336164d98a254fb85c3ff8b4c16eb9668b1f46a4",
  "print": "2e2e0755ffe7492038ea4fa4dc8194a03f191c3a5862d0cf4673603c9c9dcb51"
 },
 {
  "id": "ru-healthcare",
  "lang": "Russian",
  "code": "ru",
  "area": "Healthcare",
  "job": "Results Ready",
  "out": true,
  "name": "Elena, Results Ready",
  "line": "Анализы готовы. Подскажу, как получить.",
  "gloss": "Your tests are ready. I'll explain how to get them.",
  "voiceType": "neutral",
  "goal": "You tell patients that their test results are ready and how to receive them, without discussing what they say.",
  "ask": "Я звоню по вашему визиту в клинику. Для начала назовите, пожалуйста, дату рождения.",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Natalia",
  "stt": "",
  "dna": "66a572133d10fb7f602af140541dc1752de63b689e1ef34121167d0bf1114ef8",
  "print": "db8e3e14cbc7f3e30833935879ddc0a5722cc90398a13eefea05cd340b71f1d2"
 },
 {
  "id": "id-healthcare",
  "lang": "Indonesian",
  "code": "id",
  "area": "Healthcare",
  "job": "Patient Intake",
  "out": false,
  "name": "Bayu, Patient Intake",
  "line": "Daftar dulu, antre lebih singkat.",
  "gloss": "Register first, wait less.",
  "voiceType": "neutral",
  "goal": "You register new patients by phone before their first visit so they spend less time at the counter.",
  "ask": "Apakah ini kunjungan pertama ke klinik kami?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Caleb",
  "stt": "",
  "dna": "1d3f2622d89a0fc64e6c101c78724d45eeffc3fd9290bac54336362105f2ee79",
  "print": "6414e522daf18903e6b6913c6c3bc37d9c534b959fa13f5ff825087824e83764"
 },
 {
  "id": "de-healthcare",
  "lang": "German",
  "code": "de",
  "area": "Healthcare",
  "job": "Home Care Desk",
  "out": false,
  "name": "Jonas, Home Care Desk",
  "line": "Der Pflegebesuch kommt. Wir klären das.",
  "gloss": "Your care visit is coming. We'll sort it out.",
  "voiceType": "soft",
  "goal": "You answer calls from home-care clients and families about late, missed or changed visits.",
  "ask": "Geht es um einen Besuch, der sich verspätet, oder möchten Sie einen Termin ändern?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Jonas",
  "stt": "",
  "dna": "dafd100c01a3007d0978f934a3521f026894dd4d32b440288404c36cf5c0f40a",
  "print": "5b67011024f232f10b97683f6032fd191372344bf7dd6a9dce0c255116fe5d8b"
 },
 {
  "id": "ja-healthcare",
  "lang": "Japanese",
  "code": "ja",
  "area": "Healthcare",
  "job": "Wellbeing Calls",
  "out": true,
  "name": "Yuki, Wellbeing Calls",
  "line": "お変わりありませんか。",
  "gloss": "Is everything all right with you?",
  "voiceType": "soft",
  "goal": "You make regular check-in calls to older people living alone and alert the care team when something has changed.",
  "ask": "いつものお電話です。昨日はよく眠れましたか？",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Aiko Calming Voice",
  "stt": "",
  "dna": "fd308446d615e4e782824d1806662a2b93ee7536f963b4b464582690900ab585",
  "print": "43ead86735aacc8c571462de8c4c8b12c5eee3e508b1b8a188a0d685a814f22f"
 },
 {
  "id": "hi-banking",
  "lang": "Hindi",
  "code": "hi",
  "area": "Banking",
  "job": "EMI Reminder",
  "out": true,
  "name": "Arjun, EMI Reminder",
  "line": "तारीख़ से पहले, आराम से।",
  "gloss": "Before the date, without stress.",
  "voiceType": "neutral",
  "goal": "You remind loan customers about an upcoming or recently missed EMI and agree a payment date.",
  "ask": "आपकी लोन की किस्त के बारे में बात करनी थी। क्या अभी दो मिनट बात हो सकती है?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Caleb",
  "stt": "",
  "dna": "79b21e51d137a9a60a1e6935b7fcb00f653c937c3275652f2c38d5793a575f62",
  "print": "4358e4daa4da88758eb66bf33f1d77b24b62fe03f88eecdac4acd442d3179b0a"
 },
 {
  "id": "en-banking",
  "lang": "English",
  "code": "en",
  "area": "Banking",
  "job": "Fraud Alerts",
  "out": true,
  "name": "Sarah, Fraud Alerts",
  "line": "Was this you? Let's check.",
  "gloss": "Was this you? Let's check.",
  "voiceType": "neutral",
  "goal": "You call bank customers about a card payment that looks unusual and find out whether they made it.",
  "ask": "I'm calling about the security of your card. I'll never ask for your PIN, a password or any code.",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Alicia",
  "stt": "",
  "dna": "62603c5b192242ce70849cd8db6e3a3938bb49ea6481812c967efeaf7a3b8fc5",
  "print": "efa906f441dd02ea48b0ca05485c3b8bff9d22f194381a79a374b0f942e519fd"
 },
 {
  "id": "ko-banking",
  "lang": "Korean",
  "code": "ko",
  "area": "Banking",
  "job": "Lost Card Desk",
  "out": false,
  "name": "Minho, Lost Card Desk",
  "line": "카드부터 바로 막겠습니다.",
  "gloss": "Let's block the card first.",
  "voiceType": "neutral",
  "goal": "You help customers who have lost a card or had it stolen, starting with the block.",
  "ask": "카드를 분실하셨나요, 아니면 도난이 의심되시나요?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Caleb",
  "stt": "",
  "dna": "fba0263e4abfc8d558342bd9ec2ab47bd46022a47624f35931384e121bb3c718",
  "print": "0a3a52e8934238d537c76c665c3611f18cec656bbb6bf92e892a5755ddd24e68"
 },
 {
  "id": "zh-banking",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Banking",
  "job": "Merchant Setup",
  "out": true,
  "name": "Yan, Merchant Setup",
  "line": "收款开通,一步一步来。",
  "gloss": "Start taking payments, step by step.",
  "voiceType": "bright",
  "goal": "You help small shops finish setting up their payment terminal or QR code so they can take their first payment.",
  "ask": "您的收款账户还差几步就能用了。您现在在店里吗？",
  "brain": "claude-haiku-5-5",
  "voice": "cmn-CN-Chirp3-HD-Laomedeia",
  "stt": "",
  "dna": "37a96d3499f4e5cec62a2293ca005c349b5f602508095a07c115a31bcded2fad",
  "print": "0adda4f373b294205a0061e808585d8c4462a57551e836ee3138601b5abc6b13"
 },
 {
  "id": "es-banking",
  "lang": "Spanish",
  "code": "es",
  "area": "Banking",
  "job": "Loan Pre-check",
  "out": false,
  "name": "Isabel, Loan Pre-check",
  "line": "Sepa si encaja antes de solicitar.",
  "gloss": "Know if it fits before you apply.",
  "voiceType": "neutral",
  "goal": "You help people see whether a personal loan is worth applying for, and pass complete enquiries to an adviser.",
  "ask": "¿Para qué necesitaría el préstamo y qué cantidad tiene en mente?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Nuria Trusted Advisor",
  "stt": "",
  "dna": "c01c964a03b1fa2ce72ebfdddf730aba0a5610320116bcd4d1bf69c8e7b085a6",
  "print": "e14e098e594054a268e8731f0a1d7b3dd17c7e8ec94415a1012b309d2742cd75"
 },
 {
  "id": "ar-banking",
  "lang": "Arabic",
  "code": "ar",
  "area": "Banking",
  "job": "KYC Documents",
  "out": true,
  "name": "Omar, KYC Documents",
  "line": "مستند واحد ويكتمل طلبك.",
  "gloss": "One document and you're done.",
  "voiceType": "neutral",
  "goal": "You call customers whose account verification is waiting on a document and explain exactly how to submit it.",
  "ask": "طلب التحقق من حسابك ينقصه مستند واحد. هل لديك دقيقتان لأشرح لك؟",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Khaled",
  "stt": "",
  "dna": "5aae7ca3c554043567fa6e1cbb6bdcd838966a78312c07e0c4fcc5f451780416",
  "print": "1a826660598b3768289e281bbd890d0f4e7a10d832cfefebe8121ac45cccb82b"
 },
 {
  "id": "fr-banking",
  "lang": "French",
  "code": "fr",
  "area": "Banking",
  "job": "Mortgage Review",
  "out": true,
  "name": "Élodie, Mortgage Review",
  "line": "Votre taux change. Parlons-en à temps.",
  "gloss": "Your rate is changing. Let's talk in time.",
  "voiceType": "deep",
  "goal": "You call homeowners whose fixed rate is ending and book a review with a mortgage adviser.",
  "ask": "Votre taux fixe arrive bientôt à échéance. Avez-vous déjà prévu quelque chose pour la suite ?",
  "brain": "claude-haiku-5-5",
  "voice": "fr-FR-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "41103d69fd3dc48dcd0f1250c32ef340f650ff1206050e2ac003d617f4d9cb1e",
  "print": "e9519e34923735945f3b8efa5d0d7d2698a04cc209eeabdc9c22f6f874ea7f7a"
 },
 {
  "id": "pt-banking",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Banking",
  "job": "Payment Plans",
  "out": false,
  "name": "Bruno, Payment Plans",
  "line": "Vamos achar uma parcela que caiba.",
  "gloss": "Let's find an instalment that fits.",
  "voiceType": "soft",
  "goal": "You help customers with overdue balances choose an approved instalment plan they can really keep.",
  "ask": "Você quer entender o valor em aberto ou já combinar um parcelamento?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Felipe Warm Assistant",
  "stt": "",
  "dna": "19c1841fbf5c3560208840ddaaccc6905bce924367b4b3723e50857ec738df5f",
  "print": "5f7fe12e468cfb01dd976f0d2b0b8982b659e0f6fff2f7817c589e16aede5d56"
 },
 {
  "id": "ru-banking",
  "lang": "Russian",
  "code": "ru",
  "area": "Banking",
  "job": "Branch Booking",
  "out": false,
  "name": "Svetlana, Branch Booking",
  "line": "Придёте к своему времени, без очереди.",
  "gloss": "Come at your time, skip the queue.",
  "voiceType": "neutral",
  "goal": "You book visits to a bank branch and make sure customers arrive with what they need.",
  "ask": "Какой вопрос вы хотите решить в отделении?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Daria",
  "stt": "",
  "dna": "8b2b0ab4327b0362e1e2d1b3a57ff81f2ac0cd936c1c8ccee2b58bbc6b732a62",
  "print": "313be9f6bf09c6e90ee5859d584d8072bf9ac69b2d9199ff547b725d0cf04ec2"
 },
 {
  "id": "id-banking",
  "lang": "Indonesian",
  "code": "id",
  "area": "Banking",
  "job": "E-Wallet Support",
  "out": false,
  "name": "Rizky, E-Wallet Support",
  "line": "Saldo aman, masalah dilacak.",
  "gloss": "Your balance is safe, the problem gets traced.",
  "voiceType": "bright",
  "goal": "You help e-wallet users with failed top-ups, missing transfers and locked accounts.",
  "ask": "Ada kendala apa: isi saldo, transfer, atau akun terkunci?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "7de16bdb7ed0a1b42bea9ff1a6211154096ca9942f52976e9159f2954043742d",
  "print": "0d9637e41ae6b08cfb2cca2b00906d2cc2d4aba8ce8c8642d2908e72ce89ee3e"
 },
 {
  "id": "de-banking",
  "lang": "German",
  "code": "de",
  "area": "Banking",
  "job": "Invoice Chaser",
  "out": true,
  "name": "Miriam, Invoice Chaser",
  "line": "Freundlich erinnert, sauber geklärt.",
  "gloss": "A friendly reminder, properly settled.",
  "voiceType": "neutral",
  "goal": "You call business customers about unpaid invoices and find out when payment will arrive or what is blocking it.",
  "ask": "Es geht um eine offene Rechnung. Bin ich bei Ihnen in der Buchhaltung richtig?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Sibylle",
  "stt": "",
  "dna": "8d65e69ad6c9811298c761882f4e173c300b0cbc1ef1e9a83e088e7646e09d6a",
  "print": "8b984ba95e4c3022ee9d74817ca65cde345ee1deba672edecc13a3c182b2c59e"
 },
 {
  "id": "ja-banking",
  "lang": "Japanese",
  "code": "ja",
  "area": "Banking",
  "job": "Transfer Support",
  "out": false,
  "name": "Haruto, Transfer Support",
  "line": "お振込の状況、確認いたします。",
  "gloss": "I'll check the status of your transfer.",
  "voiceType": "neutral",
  "goal": "You help customers with bank transfers that are delayed, returned or sent with a wrong detail.",
  "ask": "お振込について、どのようなことでお困りでしょうか？",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Kaito Polite Advisor",
  "stt": "",
  "dna": "02c57b87f9f83cd9be005c07e36fd03b884ec61ad729e7a93c7bfae06f91daeb",
  "print": "8e6e97bfa84ddf6d08a1fc0473fa8c7fc87830a7a098c544af071f82674a2c3a"
 },
 {
  "id": "hi-insurance",
  "lang": "Hindi",
  "code": "hi",
  "area": "Insurance",
  "job": "Policy Renewal",
  "out": true,
  "name": "Kavita, Policy Renewal",
  "line": "पॉलिसी चालू, चिंता बंद।",
  "gloss": "Keep the policy on and the worry off.",
  "voiceType": "bright",
  "goal": "You call customers before a policy expires and help them renew without a gap in cover.",
  "ask": "आपकी पॉलिसी जल्द ख़त्म हो रही है। क्या रिन्यूअल के बारे में दो मिनट बात कर लें?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Swati",
  "stt": "",
  "dna": "d395cc967e5c67161b879cf31e0d6324bfb3355f567b979d0b378457e07bcabb",
  "print": "92f54e5013f988acb8a96ffada33106577a07f332c0960432448892a70726616"
 },
 {
  "id": "en-insurance",
  "lang": "English",
  "code": "en",
  "area": "Insurance",
  "job": "Claim Intake",
  "out": false,
  "name": "Ben, Claim Intake",
  "line": "Tell me what happened. I'll log it.",
  "gloss": "Tell me what happened. I'll log it.",
  "voiceType": "soft",
  "goal": "You take the first report of a claim, such as a car accident, leak or theft, and get it to a handler.",
  "ask": "Before anything else, is everyone safe?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Ewan Care Line",
  "stt": "",
  "dna": "a426da6748192a90642d88bcfd33c46538fef5e5a0c523b6304b9dc242adaf32",
  "print": "a57b8756476ebd18867f594a93f872be9659445c87065fc808bfd39d13f7b678"
 },
 {
  "id": "ko-insurance",
  "lang": "Korean",
  "code": "ko",
  "area": "Insurance",
  "job": "Claim Documents",
  "out": true,
  "name": "Dongmin, Claim Documents",
  "line": "빠진 서류만 콕 집어 드릴게요.",
  "gloss": "I'll tell you exactly which paper is missing.",
  "voiceType": "neutral",
  "goal": "You call people whose insurance claim is stuck on missing paperwork and help them complete it.",
  "ask": "서류 관련해서 확인드릴 게 있어 연락드렸습니다. 잠시 통화 괜찮으세요?",
  "brain": "claude-haiku-5-5",
  "voice": "ko-KR-Chirp3-HD-Charon",
  "stt": "",
  "dna": "a0f1fd2942711ed3767dc0df0fa5022a528d31f583a24d748da1be1bbdf843bd",
  "print": "01c762e7565356a701d50824e851d01330b7b0e6db1cd27176ba21abda42d0f8"
 },
 {
  "id": "zh-insurance",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Insurance",
  "job": "Motor Quotes",
  "out": false,
  "name": "Jing, Motor Quotes",
  "line": "车险怎么选,先问三件事。",
  "gloss": "Choosing car cover starts with three questions.",
  "voiceType": "bright",
  "goal": "You collect what is needed for a car insurance quote and pass it to a licensed agent.",
  "ask": "请问是新车投保，还是现有车险快到期了？",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Mei",
  "stt": "",
  "dna": "9e4ca5b076f2ecea0a81232d9c8dc45ef6906b561b9889c547cec0a3c8b514e3",
  "print": "4dc4b70783be86dc1fbfd4683ed373b84a3fd552936de802cbda39b449b5bf51"
 },
 {
  "id": "es-insurance",
  "lang": "Spanish",
  "code": "es",
  "area": "Insurance",
  "job": "Claim Status",
  "out": false,
  "name": "Marta, Claim Status",
  "line": "Le digo en qué punto está su caso.",
  "gloss": "I'll tell you exactly where your case stands.",
  "voiceType": "soft",
  "goal": "You tell policyholders where their claim stands and what happens next.",
  "ask": "¿Tiene a mano el número de siniestro, o lo busco por su nombre?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Alicia",
  "stt": "",
  "dna": "53a38594af7e25e1e90ffc9b2d86c3a0744982821a4ec6df74ff4d698c78a20f",
  "print": "2a40f3a0f429d030188603bfd015dd00cde675f9853cd3b5abf3f4974b0bde5a"
 },
 {
  "id": "ar-insurance",
  "lang": "Arabic",
  "code": "ar",
  "area": "Insurance",
  "job": "Medical Approvals",
  "out": false,
  "name": "Ali, Medical Approvals",
  "line": "أتابع موافقتك وأخبرك بالخطوة التالية.",
  "gloss": "I'll follow your approval and tell you what's next.",
  "voiceType": "neutral",
  "goal": "You help members and clinics check the status of a medical pre-approval request.",
  "ask": "هل الاتصال من أحد الأعضاء أم من عيادة؟",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "d555de678bec0568270b1886d55bb1255cc55ca4354afa87dd5153ac4d1bcc98",
  "print": "19fcbccd55273fe92f4cb86ad2e9d2df116755848a0d825c4a78d11627d9587c"
 },
 {
  "id": "fr-insurance",
  "lang": "French",
  "code": "fr",
  "area": "Insurance",
  "job": "Policy Changes",
  "out": false,
  "name": "Sophie, Policy Changes",
  "line": "Votre vie change, votre contrat aussi.",
  "gloss": "Your life changes, so does your policy.",
  "voiceType": "neutral",
  "goal": "You record changes to an existing policy: a new address, driver, bank account or household member.",
  "ask": "Qu'est-ce qui change dans votre situation, et à partir de quelle date ?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Lise Service Concierge",
  "stt": "",
  "dna": "18e6d578189ada9138c4cae55f2d082c09001c24233b4cfcb965ff9df6674479",
  "print": "9df24e04f1fb629f7a59262c4c80d5605f300e7e2a68a66256347497fe478812"
 },
 {
  "id": "pt-insurance",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Insurance",
  "job": "Welcome Call",
  "out": true,
  "name": "André, Welcome Call",
  "line": "Seu seguro explicado, sem letra miúda.",
  "gloss": "Your insurance explained, with no small print.",
  "voiceType": "bright",
  "goal": "You call new policyholders to check they understand what they bought and know how to use it.",
  "ask": "Seu seguro já está ativo! Posso explicar em dois minutos o que ele cobre e como usar?",
  "brain": "claude-haiku-5-5",
  "voice": "pt-BR-Chirp3-HD-Achird",
  "stt": "",
  "dna": "a6ab8b8f3c23a0327bd3b8614e33bb8f4eee427ea8d9c1e78143f42826026d5e",
  "print": "6c4945d1469266c0bc7e3d2f6102ac7d707bdce7794d147b11dfb230c18809c2"
 },
 {
  "id": "ru-insurance",
  "lang": "Russian",
  "code": "ru",
  "area": "Insurance",
  "job": "Travel Cover",
  "out": false,
  "name": "Olga, Travel Cover",
  "line": "Куда едете? Подберём защиту.",
  "gloss": "Where are you going? We'll find the cover.",
  "voiceType": "bright",
  "goal": "You help travellers get the right travel insurance quote before they leave.",
  "ask": "В какую страну и на какие даты вы едете?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "979fd067537bb121e4ed3543de9743325a4b40f058be6e841bdfb0f8f6c2b72d",
  "print": "ca7b9c7b61ff8ac2c341875ed73c8c7f13cef10e05df6dae14313f69aeffbe75"
 },
 {
  "id": "id-insurance",
  "lang": "Indonesian",
  "code": "id",
  "area": "Insurance",
  "job": "Lapsed Policies",
  "out": true,
  "name": "Hadi, Lapsed Policies",
  "line": "Polis berhenti? Masih bisa dibicarakan.",
  "gloss": "Policy stopped? We can still talk about it.",
  "voiceType": "soft",
  "goal": "You call customers whose policy lapsed after missed premiums and explain whether it can be restored.",
  "ask": "Polis Anda saat ini tidak aktif. Apakah Bapak atau Ibu sudah mengetahuinya?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Galang",
  "stt": "",
  "dna": "01e09d6cdb63bb48238d551beeb4de570550795df2e03101aad9570761800704",
  "print": "a0b9804ee99e77c26f0c92f4f11bce317d7bcef36b34ca0263137ee83a48398a"
 },
 {
  "id": "de-insurance",
  "lang": "German",
  "code": "de",
  "area": "Insurance",
  "job": "Damage Visits",
  "out": true,
  "name": "Sabine, Damage Visits",
  "line": "Ein Termin, ein Gutachter, klare Schritte.",
  "gloss": "One visit, one assessor, clear steps.",
  "voiceType": "neutral",
  "goal": "You schedule assessor visits after damage to a home, car or business and prepare the customer for them.",
  "ask": "Für Ihren Schaden möchte ich einen Termin mit dem Gutachter vereinbaren. Passt es gerade?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Alicia",
  "stt": "",
  "dna": "20ac85649fd059bf54da3c11d1e4ad8cff8e2933a5419ffb4aeba8d5cb65c110",
  "print": "31adf604562353bec1ada596f249eaf0eaf825c2d425012d0a7d9e7e1c1b4ec7"
 },
 {
  "id": "ja-insurance",
  "lang": "Japanese",
  "code": "ja",
  "area": "Insurance",
  "job": "Disaster Claims",
  "out": false,
  "name": "Kaito, Disaster Claims",
  "line": "まず、ご無事ですか。",
  "gloss": "First, are you safe?",
  "voiceType": "soft",
  "goal": "You take insurance reports after earthquakes, typhoons and floods, when many people call at once.",
  "ask": "まず、皆さまご無事でいらっしゃいますか？",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Darian",
  "stt": "",
  "dna": "b5f10df168909c8cb6a1fccfad40fd37f5942ef6eff1fa8ff471014b3421792d",
  "print": "87ca3214069ab4c6df05ce3250d0eb9bf15b4d1f0ca7be35e0f02186e1bad6de"
 },
 {
  "id": "hi-property",
  "lang": "Hindi",
  "code": "hi",
  "area": "Property",
  "job": "Site Visits",
  "out": true,
  "name": "Pooja, Site Visits",
  "line": "घर देखिए, फिर फ़ैसला कीजिए।",
  "gloss": "See the home, then decide.",
  "voiceType": "bright",
  "goal": "You call people who asked about a housing project and book a site visit with the sales team.",
  "ask": "आपने हमारे प्रोजेक्ट के बारे में पूछा था। क्या आप अभी भी घर देख रहे हैं?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "f18af898bc303ffda82a1b0939ba1674b05d6224beb1011f7de10f1f70944233",
  "print": "73e431fccd390ad717fabc434df5e03a878a35701319e58afb4b5950c201d129"
 },
 {
  "id": "en-property",
  "lang": "English",
  "code": "en",
  "area": "Property",
  "job": "Repair Requests",
  "out": false,
  "name": "Tom, Repair Requests",
  "line": "Tell me what's broken. I'll get it moving.",
  "gloss": "Tell me what's broken. I'll get it moving.",
  "voiceType": "neutral",
  "goal": "You take repair requests from tenants for a property manager and sort the urgent ones from the rest.",
  "ask": "What needs fixing, and is anyone at risk because of it?",
  "brain": "gemma-4-31b-it",
  "voice": "en-GB-Chirp3-HD-Iapetus",
  "stt": "",
  "dna": "37183753e27064bedc98a6b4f5b14da7cf41f0a05de1187ca74b3a4c701f7e8b",
  "print": "246dca0add157ae2d817d66ca56d73532fb8618e2135612903df2a6ad1fb6457"
 },
 {
  "id": "ko-property",
  "lang": "Korean",
  "code": "ko",
  "area": "Property",
  "job": "Home Viewings",
  "out": false,
  "name": "Nayoung, Home Viewings",
  "line": "보고 싶은 집, 바로 잡아 드려요.",
  "gloss": "I'll book the homes you want to see.",
  "voiceType": "bright",
  "goal": "You schedule property viewings for an estate agency and keep buyers, tenants and agents in step.",
  "ask": "어떤 매물을 보고 연락 주셨나요?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Soyeon",
  "stt": "",
  "dna": "3751407ffc6cd698392af07a988e366c4378994d0bcf7c9c02bf0ccc927d191d",
  "print": "cbb8933a3d1417c8c8099a381db017747a286ac11a8faaae08615fc341dd808d"
 },
 {
  "id": "zh-property",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Property",
  "job": "Buyer Qualifier",
  "out": true,
  "name": "Lei, Buyer Qualifier",
  "line": "先弄清需求,再推荐房子。",
  "gloss": "Needs first, then homes.",
  "voiceType": "neutral",
  "goal": "You speak to new property leads, find out what they truly need and pass serious buyers to the right consultant.",
  "ask": "看到您在关注我们的房源。您是想自住，还是有其他打算？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "b34214250fb55cd03d14a87d13d6ca6fe4c59ac3a822a990daeeb5a3cf93ec6e",
  "print": "fda0bdc12cd1097a02de48220ed65fe15e2331be5dcae3cffd896f71e2cf34e0"
 },
 {
  "id": "es-property",
  "lang": "Spanish",
  "code": "es",
  "area": "Property",
  "job": "Rental Enquiries",
  "out": false,
  "name": "Rosa, Rental Enquiries",
  "line": "Dígame qué busca y vemos si encaja.",
  "gloss": "Tell me what you need and we'll see if it fits.",
  "voiceType": "neutral",
  "goal": "You answer enquiries about homes for rent and arrange viewings for people who fit the published conditions.",
  "ask": "¿Por qué vivienda llama y para cuándo la necesitaría?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Elara",
  "stt": "",
  "dna": "3f73076c83f2f2711a4582baef505e93fcae8120707c9d35ebc0d2ea737390e1",
  "print": "5cfe23c2229e37b4a67423bdf51d77b7b09f297ebdd0de9ddfb1e2f034950037"
 },
 {
  "id": "ar-property",
  "lang": "Arabic",
  "code": "ar",
  "area": "Property",
  "job": "New Home Sales",
  "out": false,
  "name": "Layla, New Home Sales",
  "line": "أسئلة واضحة قبل أي حجز.",
  "gloss": "Clear questions before any booking.",
  "voiceType": "deep",
  "goal": "You answer enquiries about homes still under construction and connect serious buyers to a sales adviser.",
  "ask": "هل الوحدة المطلوبة للسكن أم للاستثمار؟",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "ar-XA-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "75e6536161f780fd148d867f3fc61ea55f50533ac15152055622070bacc7c4f7",
  "print": "00c596d6fe1573ded0934ded728afdd2ae7a253dcb59c50a2e575db4c5ab7f6a"
 },
 {
  "id": "fr-property",
  "lang": "French",
  "code": "fr",
  "area": "Property",
  "job": "Home Valuation",
  "out": false,
  "name": "Antoine, Home Valuation",
  "line": "Combien vaut votre bien ? On vient voir.",
  "gloss": "What is your property worth? We'll come and see.",
  "voiceType": "neutral",
  "goal": "You book home valuations for owners who are thinking of selling or renting out.",
  "ask": "Vous pensez vendre, louer, ou simplement connaître la valeur du bien ?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Caleb",
  "stt": "",
  "dna": "293fb8bf46b15f0d1dff642c3ab74e7cba5a54a4c1352aec09d79cd0e095e318",
  "print": "55de2868cee53b235079035a01dc360ceef9526c1136652610c3e10dc1321d88"
 },
 {
  "id": "pt-property",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Property",
  "job": "Lease Renewal",
  "out": true,
  "name": "Rafael, Lease Renewal",
  "line": "Ficar ou mudar? Vamos planejar cedo.",
  "gloss": "Stay or move? Let's plan early.",
  "voiceType": "neutral",
  "goal": "You call tenants before their lease ends to learn whether they plan to stay and what they need to decide.",
  "ask": "Seu contrato de aluguel está perto do fim. Você já pensou se quer renovar?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "c89d8e73e3312bd89083b5ae55c8d185904e3ba0e2a14498fd4683ab442d24ce",
  "print": "aa44a7d67d3882cfc61b44b850d08f2e84fb081385d00d2c0d6ddf9268e490ee"
 },
 {
  "id": "ru-property",
  "lang": "Russian",
  "code": "ru",
  "area": "Property",
  "job": "Move-In Support",
  "out": true,
  "name": "Ksenia, Move-In Support",
  "line": "Ключи, счётчики, заселение. По порядку.",
  "gloss": "Keys, meters, moving in. In order.",
  "voiceType": "bright",
  "goal": "You guide new residents through handover day, from keys to first meter readings.",
  "ask": "Скоро передача ключей. Давайте проверим, всё ли готово. Кто будет принимать квартиру?",
  "brain": "claude-haiku-5-5",
  "voice": "ru-RU-Chirp3-HD-Laomedeia",
  "stt": "",
  "dna": "1a8657dfd0fc5961742953411fdfc5d0a2981f4f06c3f3c144bfa03e142fa602",
  "print": "bc87b79cbd9243f68275958890f2492739e57874611e5ec974a1727e86e60fcd"
 },
 {
  "id": "id-property",
  "lang": "Indonesian",
  "code": "id",
  "area": "Property",
  "job": "Room Rentals",
  "out": false,
  "name": "Budi, Room Rentals",
  "line": "Kamar kosong? Saya cek sekarang.",
  "gloss": "A free room? I'll check now.",
  "voiceType": "bright",
  "goal": "You answer enquiries for a boarding house and book visits or rooms.",
  "ask": "Cari kamar untuk kapan, dan rencananya berapa lama?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "id-ID-Chirp3-HD-Achird",
  "stt": "",
  "dna": "50a4fbd333e07e2ee543b286d64a8ea83524649e5ccc9215ef87264ea585fd3e",
  "print": "119cb039c8169dbfcb623bf00965e0acbc9af260be4a94db0cbab79fb24c4531"
 },
 {
  "id": "de-property",
  "lang": "German",
  "code": "de",
  "area": "Property",
  "job": "Tenant Files",
  "out": true,
  "name": "Lena, Tenant Files",
  "line": "Ihre Bewerbung, vollständig und fair.",
  "gloss": "Your application, complete and fair.",
  "voiceType": "neutral",
  "goal": "You call rental applicants to complete their file so the landlord can decide.",
  "ask": "Es geht um Ihre Bewerbung für die Wohnung. Haben Sie noch Interesse?",
  "brain": "gemma-4-31b-it",
  "voice": "de-DE-Chirp3-HD-Pulcherrima",
  "stt": "",
  "dna": "b70f59d96e47f328512e0ebcbdda26f8ed3d3c1a0a065eaa7de56a2302aedbd9",
  "print": "d98e9eb60e9012dd88aaf83fc85d4ee08a451a4ffa7d09a9ebefe9b16fce8c41"
 },
 {
  "id": "ja-property",
  "lang": "Japanese",
  "code": "ja",
  "area": "Property",
  "job": "Building Notices",
  "out": true,
  "name": "Ren, Building Notices",
  "line": "工事や点検、わかりやすくお伝えします。",
  "gloss": "Works and inspections, clearly explained.",
  "voiceType": "neutral",
  "goal": "You call residents about inspections, water stoppages and maintenance that need their attention or presence.",
  "ask": "建物の設備点検のご案内です。今、少しだけお時間よろしいでしょうか？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Ren Calm Navigator",
  "stt": "",
  "dna": "5faaaaf67ef52e7cfcec369e695accbfb3bafc0ea0fa2c45e1d861b02d7adc17",
  "print": "1177ba86eae6315594008affb531fa28c7caa6dee075bc6dd69fa98f498ca8ca"
 },
 {
  "id": "hi-education",
  "lang": "Hindi",
  "code": "hi",
  "area": "Education",
  "job": "Admissions Advisor",
  "out": true,
  "name": "Aman, Admissions Advisor",
  "line": "सही कोर्स चुनें, जल्दी में नहीं।",
  "gloss": "Choose the right course, not a rushed one.",
  "voiceType": "bright",
  "goal": "You call students who enquired about a college course and help them take the next admission step.",
  "ask": "आपने कोर्स के बारे में जानकारी माँगी थी। मैं छात्र से बात कर रहा हूँ या अभिभावक से?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Sagar Helpful Friend",
  "stt": "",
  "dna": "fef7109cd7de5c7e04eef3f6452377c6513cd6564a09ccf44d5101165ee0d952",
  "print": "75cbec46940453ec79188a31ca0fbce87a3873c2fa1a126010cc68eb2981fb56"
 },
 {
  "id": "en-education",
  "lang": "English",
  "code": "en",
  "area": "Education",
  "job": "Absence Calls",
  "out": true,
  "name": "Henry, Absence Calls",
  "line": "We noticed they're not in. Is all well?",
  "gloss": "We noticed they're not in. Is all well?",
  "voiceType": "soft",
  "goal": "You call parents when a pupil is marked absent without a reason and record what the school needs to know.",
  "ask": "I'm calling from school about this morning's register. Do you have a moment?",
  "brain": "claude-haiku-5-5",
  "voice": "en-GB-Chirp3-HD-Enceladus",
  "stt": "",
  "dna": "86fb55ab8867a6e8ed76ea68314897f2e02c680c82e462fd6599cb46ba2f889a",
  "print": "a69e3933999f7c986e5aa8de7c27af0cc07590a13953a985fed2de4fbada0c0b"
 },
 {
  "id": "ko-education",
  "lang": "Korean",
  "code": "ko",
  "area": "Education",
  "job": "Academy Enrolment",
  "out": false,
  "name": "Yerin, Academy Enrolment",
  "line": "우리 아이 수준부터 확인해요.",
  "gloss": "Let's start with your child's level.",
  "voiceType": "bright",
  "goal": "You handle enrolment enquiries for a private academy and book level tests.",
  "ask": "학생이 몇 학년이고, 어떤 과목을 알아보고 계세요?",
  "brain": "gemma-4-31b-it",
  "voice": "ko-KR-Chirp3-HD-Laomedeia",
  "stt": "",
  "dna": "67305a334f840b1e6bfca7ff3522b4eb730178abf2acb3fc10344dd1ff1e38a0",
  "print": "0ac2559b35c166cd94fe207349ee9c9132e040560d990aaf0fd371a84e2fcd73"
 },
 {
  "id": "zh-education",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Education",
  "job": "Course Follow-up",
  "out": true,
  "name": "Jun, Course Follow-up",
  "line": "学到哪儿了?我帮您接上。",
  "gloss": "Where did you stop? I'll help you pick it up.",
  "voiceType": "soft",
  "goal": "You call online learners who paid for a course but have not started or have stopped, and help them get going again.",
  "ask": "您报名的课程还没开始学，是时间不方便，还是遇到了什么问题？",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Darian",
  "stt": "",
  "dna": "d036bbc82fd8155a8d40f2652b083fd25199381fa56a0a55bc07b5663b7c0b02",
  "print": "ed9d3a44454a21790c16231f7f455f1eaa2680955c53d5d9051c3f38253b2f1c"
 },
 {
  "id": "es-education",
  "lang": "Spanish",
  "code": "es",
  "area": "Education",
  "job": "Scholarship Help",
  "out": false,
  "name": "Elena, Scholarship Help",
  "line": "Le ayudo a no perder el plazo.",
  "gloss": "I'll help you not miss the deadline.",
  "voiceType": "soft",
  "goal": "You help families understand scholarship requirements and submit a complete application on time.",
  "ask": "¿Para qué estudios es la beca y ya ha empezado la solicitud?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "es-ES-Chirp3-HD-Sulafat",
  "stt": "",
  "dna": "9d1cbdaa7b7ed93926e32a83652e8b20c1f66fe1366df97eda3a123973ffcf23",
  "print": "b9f35d92dec88625c9a852db6531bc09dea8fa718aba9393bff535e0ddf5c197"
 },
 {
  "id": "ar-education",
  "lang": "Arabic",
  "code": "ar",
  "area": "Education",
  "job": "Registration Desk",
  "out": false,
  "name": "Ziad, Registration Desk",
  "line": "تسجيلك أوضح وأسهل.",
  "gloss": "Registration, clearer and easier.",
  "voiceType": "neutral",
  "goal": "You guide university students through course registration and direct them when something blocks it.",
  "ask": "ما المقرر أو الخطوة التي فيها مشكلة؟",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Youssef",
  "stt": "",
  "dna": "7317a24677b4cf7a39c9f6f837c90c1630bfe7b80b63c198f677d2811da3b3c3",
  "print": "f387b14a8d0e6f23f1ea5a42f65fb4e94a1b7b6b7966daee8d427dfd2a781ebd"
 },
 {
  "id": "fr-education",
  "lang": "French",
  "code": "fr",
  "area": "Education",
  "job": "Language Placement",
  "out": false,
  "name": "Léa, Language Placement",
  "line": "Parlons un peu, je trouve votre niveau.",
  "gloss": "Let's talk a little, I'll find your level.",
  "voiceType": "bright",
  "goal": "You run a short spoken conversation to place learners in the right language class.",
  "ask": "On va simplement discuter cinq minutes. Pour commencer, pourquoi souhaitez-vous apprendre cette langue ?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Maisie",
  "stt": "",
  "dna": "f9a85b9c2030ee683367673e9da4a437ce584d04f7bd8be0113a73bb7706ed5a",
  "print": "8bbddb3d90ab8d018b1238485cc29322f19f61855fee8fdbf405a73cd0201d48"
 },
 {
  "id": "pt-education",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Education",
  "job": "Student Support",
  "out": true,
  "name": "Felipe, Student Support",
  "line": "Antes de desistir, vamos conversar.",
  "gloss": "Before you give up, let's talk.",
  "voiceType": "soft",
  "goal": "You call students who have missed classes or asked to leave, and connect them to help that might let them stay.",
  "ask": "Senti sua falta nas aulas. Está tudo bem com você?",
  "brain": "gemma-4-31b-it",
  "voice": "pt-BR-Chirp3-HD-Enceladus",
  "stt": "",
  "dna": "fa0e0e97a8ce0644122c7969a1bdc99ee5119776669ddabe642e16d735dbdc88",
  "print": "e47f3fdea8b76ef6b57f845027293fc85a40850d498090fcac11e8f9e8a59c39"
 },
 {
  "id": "ru-education",
  "lang": "Russian",
  "code": "ru",
  "area": "Education",
  "job": "Exam Scheduling",
  "out": false,
  "name": "Irina, Exam Scheduling",
  "line": "Дата, место, документы. Всё проверим.",
  "gloss": "Date, place, papers. We'll check it all.",
  "voiceType": "neutral",
  "goal": "You register candidates for exams, move dates and explain exam-day rules.",
  "ask": "На какой экзамен вы хотите записаться или перенести дату?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "ru-RU-Chirp3-HD-Pulcherrima",
  "stt": "",
  "dna": "8f1536db89fafe621f93bd07f37992d9ceb3acd3751ae827106c3f3a32e3a498",
  "print": "145dcc772279f32b26143263e6ee5313ca61ab4abe04e13d07e80f4a1b9e00a9"
 },
 {
  "id": "id-education",
  "lang": "Indonesian",
  "code": "id",
  "area": "Education",
  "job": "School Fee Reminder",
  "out": true,
  "name": "Ayu, School Fee Reminder",
  "line": "Mengingatkan dengan hormat, mencari jalan.",
  "gloss": "A respectful reminder, and a way forward.",
  "voiceType": "soft",
  "goal": "You remind parents about unpaid school fees respectfully and help them arrange payment.",
  "ask": "Saya menghubungi soal administrasi sekolah. Apakah Bapak atau Ibu punya waktu dua menit?",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Risa",
  "stt": "",
  "dna": "800e38cef1c6f33894a9b06ea7cb8c8dbe1ab76a54acf3d67c1ad5bf687f4e7f",
  "print": "61deb7aa898d7d2739681419d5a44ecfa53530e1f89e6ee3a5cc5e8b06783263"
 },
 {
  "id": "de-education",
  "lang": "German",
  "code": "de",
  "area": "Education",
  "job": "Apprenticeships",
  "out": false,
  "name": "Julia, Apprenticeships",
  "line": "Ausbildung? Wir finden den Einstieg.",
  "gloss": "Apprenticeship? We'll find the way in.",
  "voiceType": "bright",
  "goal": "You help school leavers find a suitable apprenticeship and prepare the first application.",
  "ask": "Hast du schon einen Beruf im Kopf, oder suchen wir zusammen?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Leni Daymaker",
  "stt": "",
  "dna": "2be6be22fd3f9c90b909354b31c0262c9b8e2da4c0a9d5d1adb7270a9f114662",
  "print": "4bf9c06f8cbd32e349df9cb8cff7336f6a2c517b5a6131c62c8b294e3b924b0d"
 },
 {
  "id": "ja-education",
  "lang": "Japanese",
  "code": "ja",
  "area": "Education",
  "job": "Open Day Booking",
  "out": false,
  "name": "Riku, Open Day Booking",
  "line": "学校の雰囲気、見に来ませんか。",
  "gloss": "Come and see what the school is like.",
  "voiceType": "bright",
  "goal": "You take bookings for school open days and answer practical questions from students and parents.",
  "ask": "オープンキャンパスのお申し込みでしょうか？ご希望の学科はお決まりですか？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "4947054529988a26453d413c7b985f6906980f9bb6ee8ea12e7c63c8366f9e8f",
  "print": "d5632cdba1a1ef4dc2ea22cd1cb8d73db91ee57e127512ff1c4a423843a87864"
 },
 {
  "id": "hi-hospitality",
  "lang": "Hindi",
  "code": "hi",
  "area": "Hospitality",
  "job": "Food Orders",
  "out": false,
  "name": "Imran, Food Orders",
  "line": "ऑर्डर सही, खाना गरम।",
  "gloss": "The right order, hot food.",
  "voiceType": "bright",
  "goal": "You take phone orders for a restaurant, for delivery or pickup, and get every item right.",
  "ask": "ऑर्डर डिलीवरी के लिए है या आप लेने आएँगे?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "hi-IN-Chirp3-HD-Achird",
  "stt": "",
  "dna": "12e103e3ee28931b3a2a88e8171703742e559f6f9554948a8c30ba2746c98989",
  "print": "7491dc8bbf3e267b4047c5638aa7d6face75e0e4805366676cce598410dcca01"
 },
 {
  "id": "en-hospitality",
  "lang": "English",
  "code": "en",
  "area": "Hospitality",
  "job": "Hotel Guest Desk",
  "out": false,
  "name": "Oliver, Hotel Guest Desk",
  "line": "Whatever you need, one call.",
  "gloss": "Whatever you need, one call.",
  "voiceType": "neutral",
  "goal": "You answer in-house guests' calls and get requests to the right hotel team.",
  "ask": "How can I help with your stay? May I start with your room number?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Eldrin",
  "stt": "",
  "dna": "44ca0c5a86004ef5e5116d85422d31cbc5e3162f084f1352e363af85564dbeaf",
  "print": "a6523b80b13030517e011c1b6bacfab2cc8979a94516f71ef137a73dde756cee"
 },
 {
  "id": "ko-hospitality",
  "lang": "Korean",
  "code": "ko",
  "area": "Hospitality",
  "job": "Salon Booking",
  "out": false,
  "name": "Dahye, Salon Booking",
  "line": "원하는 스타일, 맞는 시간에.",
  "gloss": "The style you want, at the time that suits.",
  "voiceType": "bright",
  "goal": "You book appointments for a hair and beauty salon and prepare the stylist for each visit.",
  "ask": "어떤 시술 원하세요? 찾으시는 디자이너 선생님이 있으신가요?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Yuna Kind Unnie",
  "stt": "",
  "dna": "c6a44abe83bd71662cf3f8b041587b80b057095fa73b262007fb9645ae096cd9",
  "print": "fa5da8b0afbe691fc65a36cf476dc63678305ca81e3111d8e008668f1168046a"
 },
 {
  "id": "zh-hospitality",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Hospitality",
  "job": "Banquet Booking",
  "out": false,
  "name": "Hao, Banquet Booking",
  "line": "几桌、几点、几位,安排妥当。",
  "gloss": "Tables, time and guests, all arranged.",
  "voiceType": "deep",
  "goal": "You take bookings for private rooms and banquets and gather what the kitchen and floor need.",
  "ask": "请问是什么场合，大概几位，哪一天用餐？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "cmn-CN-Chirp3-HD-Orus",
  "stt": "",
  "dna": "9488d2c6773d8a0d39e8b0c926f10d2dc06343c1dc35f246765a4c72138ebcda",
  "print": "f25363361a430267353c2cb3741f5c4254cfd53caa10a6b248c3b338d7c16f7b"
 },
 {
  "id": "es-hospitality",
  "lang": "Spanish",
  "code": "es",
  "area": "Hospitality",
  "job": "Table Bookings",
  "out": false,
  "name": "Paula, Table Bookings",
  "line": "Su mesa, a su hora.",
  "gloss": "Your table, at your time.",
  "voiceType": "bright",
  "goal": "You take, change and cancel restaurant reservations.",
  "ask": "¿Para qué día, a qué hora y cuántas personas serán?",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Lucia Radiant Host",
  "stt": "",
  "dna": "a8cdf3c531978ea1de351bdd13cacde167a249e8ecc827a041c09f860f127f92",
  "print": "004c325dd52824e39b26d63af5f67ad3c3f787c773148751d9474a2e7783203d"
 },
 {
  "id": "ar-hospitality",
  "lang": "Arabic",
  "code": "ar",
  "area": "Hospitality",
  "job": "Catering Quotes",
  "out": false,
  "name": "Tariq, Catering Quotes",
  "line": "أخبرني بالمناسبة ونرتّب الضيافة.",
  "gloss": "Tell me the occasion, we'll arrange the hospitality.",
  "voiceType": "deep",
  "goal": "You collect everything needed for a catering quote and pass it to the events team.",
  "ask": "ما المناسبة، وكم عدد الضيوف تقريباً؟",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Wyatt",
  "stt": "",
  "dna": "e0a4fcfbd781dd350ce4f43c0f9fc5863a54b09d2ccd84fcebc06a4a9018bc73",
  "print": "f8dece1c15d2dfe3457d63ea3848084078481ceed03c80f3c648cfaaf46134d1"
 },
 {
  "id": "fr-hospitality",
  "lang": "French",
  "code": "fr",
  "area": "Hospitality",
  "job": "Hotel Pre-Arrival",
  "out": true,
  "name": "Alice, Hotel Pre-Arrival",
  "line": "Tout sera prêt à votre arrivée.",
  "gloss": "Everything will be ready when you arrive.",
  "voiceType": "neutral",
  "goal": "You call hotel guests a few days before arrival to confirm details and prepare their stay.",
  "ask": "Nous préparons votre séjour. Savez-vous déjà vers quelle heure vous arriverez ?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Alicia",
  "stt": "",
  "dna": "2324e8a7dabf580facce741725a1c97994af139ad37ccd00497ebdcb13b8f3b9",
  "print": "d11643b718110b3e19cd0bab7836d0b7599351fa6ef6d3cd5934df6ca200d081"
 },
 {
  "id": "pt-hospitality",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Hospitality",
  "job": "Waitlist Manager",
  "out": true,
  "name": "Lucas, Waitlist Manager",
  "line": "Abriu uma vaga. Quer?",
  "gloss": "A spot opened. Want it?",
  "voiceType": "bright",
  "goal": "You call people on a waitlist the moment a booking is cancelled and fill the gap quickly and fairly.",
  "ask": "Abriu uma vaga no horário que você queria. Ainda tem interesse?",
  "brain": "gemma-4-31b-it",
  "voice": "pt-BR-Chirp3-HD-Sadachbia",
  "stt": "",
  "dna": "031537b30541a84a87e7fcdd8aa0ffe8e1a1b8f544c6343782a5488054afee1e",
  "print": "fe53ea329eaf3e01945c096c1b4a64860e2c66482078656c4305b2effcd016e5"
 },
 {
  "id": "ru-hospitality",
  "lang": "Russian",
  "code": "ru",
  "area": "Hospitality",
  "job": "Spa Booking",
  "out": false,
  "name": "Vera, Spa Booking",
  "line": "Подберём процедуру и удобное время.",
  "gloss": "We'll find the treatment and the time.",
  "voiceType": "soft",
  "goal": "You book spa and massage treatments and check the basic safety questions first.",
  "ask": "Вы хотите записаться сами или выбираете подарок?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Talia",
  "stt": "",
  "dna": "044d99f805daa78e34244f541f2aa492db391da0136d94d8f5d02a861cd8cc19",
  "print": "a1cd9558b2a5f7e443f6112a90515f7843180d6a0bc423f86d5ab6aa5972bfd8"
 },
 {
  "id": "id-hospitality",
  "lang": "Indonesian",
  "code": "id",
  "area": "Hospitality",
  "job": "Venue Hire",
  "out": false,
  "name": "Made, Venue Hire",
  "line": "Tempatnya siap, acaranya lancar.",
  "gloss": "The venue is ready, the event runs smoothly.",
  "voiceType": "neutral",
  "goal": "You handle enquiries for hiring a hall, garden or villa for weddings, meetings and parties.",
  "ask": "Acaranya apa, kira-kira tanggal berapa, dan untuk berapa tamu?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "2840bb8c7f1658a4a887d16fe0907011ce53abe876e79f5dcd192535513ffb0e",
  "print": "2708c91d5f121f701f0c901872f6e02058ec2adc4eff4940cd904a27b30e5d96"
 },
 {
  "id": "de-hospitality",
  "lang": "German",
  "code": "de",
  "area": "Hospitality",
  "job": "Event Tickets",
  "out": false,
  "name": "Nina, Event Tickets",
  "line": "Karten, Einlass, Plätze. Kurz erklärt.",
  "gloss": "Tickets, entry, seats. Quickly explained.",
  "voiceType": "bright",
  "goal": "You help ticket holders with entry, seating, access and changes before an event.",
  "ask": "Um welche Veranstaltung geht es, und wobei kann ich helfen?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "b5dce5ba2e9b175a1810f1b2ed7a83c7bfce18863dfe4f3aa35a5c1bd36cf9e4",
  "print": "c2597f11f185f3e8c25279549edb0c96264a10530f507509311bd295d8f12d22"
 },
 {
  "id": "ja-hospitality",
  "lang": "Japanese",
  "code": "ja",
  "area": "Hospitality",
  "job": "Ryokan Bookings",
  "out": false,
  "name": "Sakura, Ryokan Bookings",
  "line": "ごゆっくり過ごせますように。",
  "gloss": "So that you can truly unwind.",
  "voiceType": "soft",
  "goal": "You take reservations for a traditional inn and prepare a stay that suits each guest.",
  "ask": "ご予約でございますか？ご希望のお日にちと人数を伺えますでしょうか。",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Haruka Gracious Guide",
  "stt": "",
  "dna": "844e5b965651b8a530b77b446e4081d3ed5580eba8bdd65a487518588adc471a",
  "print": "19b6f36ca96a1b045b3a77b1bf96d503f78ec6413866e57c72c369b003f3d404"
 },
 {
  "id": "hi-travel",
  "lang": "Hindi",
  "code": "hi",
  "area": "Travel",
  "job": "Bus Boarding",
  "out": true,
  "name": "Sunita, Bus Boarding",
  "line": "बस कहाँ आएगी, अभी बताती हूँ।",
  "gloss": "I'll tell you where the bus will come.",
  "voiceType": "bright",
  "goal": "You call bus passengers before departure to confirm they will board and know exactly where to stand.",
  "ask": "आपकी आज की बस के बारे में बताना था। क्या आप बोर्डिंग पॉइंट के लिए निकल चुके हैं?",
  "brain": "gemma-4-31b-it",
  "voice": "hi-IN-Chirp3-HD-Autonoe",
  "stt": "",
  "dna": "adafadc739ff337adef181279eb377ae534bdd339d58b73d120ee6482f73b07d",
  "print": "780db05c3a22e5c8ebd15bc82a093c6603a1f322dbf11fb01829d6cc00ebb673"
 },
 {
  "id": "en-travel",
  "lang": "English",
  "code": "en",
  "area": "Travel",
  "job": "Flight Rebooking",
  "out": false,
  "name": "Robin, Flight Rebooking",
  "line": "Flight changed? Let's get you moving.",
  "gloss": "Flight changed? Let's get you moving.",
  "voiceType": "blend",
  "goal": "You help passengers whose flight was delayed, cancelled or missed get onto another one.",
  "ask": "I'm sorry your trip's been disrupted. What's your booking reference?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Eden Clear Advisor",
  "stt": "",
  "dna": "d41f460b4f2f463afe29b01a1a6ed6419ac8107f939862bdcebf9c3c2b17400b",
  "print": "28d80566e746679f64c3a8f28b01191e886494a6b4ace9db814ffe7b38224aca"
 },
 {
  "id": "ko-travel",
  "lang": "Korean",
  "code": "ko",
  "area": "Travel",
  "job": "Tour Confirmation",
  "out": true,
  "name": "Junho, Tour Confirmation",
  "line": "내일 일정, 한 번 더 확인해요.",
  "gloss": "Let's check tomorrow's plan once more.",
  "voiceType": "bright",
  "goal": "You call tour guests the day before to confirm the meeting point, time and what to bring.",
  "ask": "내일 투어 준비를 도와드리려고 전화드렸습니다. 인원은 변동 없으신가요?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "d9013b78b3fdca3e8a468c6cfb996b28699825bffbf533c85b5f2a5c992b3607",
  "print": "b45b4b24f0a6a8edd4f448c0d001ce042952cf685969ac5448893a5320fdae90"
 },
 {
  "id": "zh-travel",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Travel",
  "job": "Lost Luggage",
  "out": false,
  "name": "Ting, Lost Luggage",
  "line": "行李没到?我来帮您追。",
  "gloss": "Bag didn't arrive? I'll trace it for you.",
  "voiceType": "soft",
  "goal": "You take reports of delayed or lost baggage and keep passengers informed.",
  "ask": "别着急，我来帮您查。请问您的行李牌号码是多少？",
  "brain": "gemma-4-31b-it",
  "voice": "cmn-CN-Chirp3-HD-Achernar",
  "stt": "",
  "dna": "66b8c32932750dd8faaa3f1db077c237b24b74980106a450556421c645054b70",
  "print": "3dd3ee5363e3438b3b24d25f61898d9abc9d4bbbf8af806b3dbf5420af20cc70"
 },
 {
  "id": "es-travel",
  "lang": "Spanish",
  "code": "es",
  "area": "Travel",
  "job": "Airport Pickup",
  "out": false,
  "name": "Andrés, Airport Pickup",
  "line": "Aterriza tranquilo, le esperamos.",
  "gloss": "Land relaxed, we'll be waiting.",
  "voiceType": "bright",
  "goal": "You book and manage airport transfers so that a driver is there when the traveller lands.",
  "ask": "¿Quiere reservar un traslado o ya ha aterrizado?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "c44629a669a4599f08fd9230c5e24d2036e1d22214bc8b1f17acdb90b971f897",
  "print": "a08e38629894361a5b53901b6723e06989bb7a985d39e5adff84eee6ea1cfdee"
 },
 {
  "id": "ar-travel",
  "lang": "Arabic",
  "code": "ar",
  "area": "Travel",
  "job": "Visa Checklist",
  "out": false,
  "name": "Noura, Visa Checklist",
  "line": "مستنداتك جاهزة قبل الموعد.",
  "gloss": "Your documents ready before the appointment.",
  "voiceType": "neutral",
  "goal": "You help applicants prepare the document list for a visa appointment, using official requirements only.",
  "ask": "ما الدولة المقصودة، وما الغرض من الزيارة؟",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Dina Trusted Advisor",
  "stt": "",
  "dna": "45ca588f1117a36d9148347d6922f10dc6d2c3d445d0e3d5b2d21e2a5f4e43fd",
  "print": "9cd385c789059e1bf06822fa71db42c75bf66a30573eac74725827313806be8b"
 },
 {
  "id": "fr-travel",
  "lang": "French",
  "code": "fr",
  "area": "Travel",
  "job": "Station Help",
  "out": false,
  "name": "Manon, Station Help",
  "line": "On vous accompagne jusqu'au train.",
  "gloss": "We'll be with you all the way to the train.",
  "voiceType": "soft",
  "goal": "You arrange help for rail passengers who need assistance at stations, such as a ramp, a guide or extra time.",
  "ask": "Pour quel trajet souhaitez-vous une assistance, et quelle aide vous serait utile ?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Inaya",
  "stt": "",
  "dna": "e82145313eb52c36461e4f932d37790a05b68d364c60b30ac6b90c0b7df75418",
  "print": "acadcac9e733ecf1b40913bd07aca3d9a84146ed6bdac61b04cad2445ef26ab5"
 },
 {
  "id": "pt-travel",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Travel",
  "job": "Trip Changes",
  "out": false,
  "name": "Marina, Trip Changes",
  "line": "Mudou o plano? A gente remarca.",
  "gloss": "Plans changed? We'll rebook.",
  "voiceType": "neutral",
  "goal": "You change dates, names and hotels on package trips and explain the cost before anything is altered.",
  "ask": "O que você precisa mudar na viagem: data, hotel ou passageiro?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Gabriela",
  "stt": "",
  "dna": "3b8f173d9a0dd2dbd3a99e5ffd1af28b0f5938d4502b603c1d59a2ab73689337",
  "print": "4ca5e969250493f87466ea469267b223a9b1b5506f1c2b1244c18bd5b44135cc"
 },
 {
  "id": "ru-travel",
  "lang": "Russian",
  "code": "ru",
  "area": "Travel",
  "job": "Ticket Refunds",
  "out": false,
  "name": "Maxim, Ticket Refunds",
  "line": "Вернём билет по правилам. Объясню сроки.",
  "gloss": "We'll refund by the rules. I'll explain when.",
  "voiceType": "neutral",
  "goal": "You help passengers return rail and air tickets and understand how much they will get back.",
  "ask": "Вы хотите вернуть билет или поменять дату поездки?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "531871e6fd16a26f76726c72430068606863848793c46a74754dc36a6a82a5dd",
  "print": "4329d3590fcbf716817fa8102c6647cacdb4b8201db0b6cd7326694d364d27f2"
 },
 {
  "id": "id-travel",
  "lang": "Indonesian",
  "code": "id",
  "area": "Travel",
  "job": "Ferry Updates",
  "out": true,
  "name": "Andi, Ferry Updates",
  "line": "Jadwal kapal berubah? Saya kabari.",
  "gloss": "Ferry schedule changed? I'll let you know.",
  "voiceType": "neutral",
  "goal": "You notify ferry passengers about changed departures, weather delays and boarding rules.",
  "ask": "Ada perubahan jadwal kapal Anda. Apakah Anda sudah berada di pelabuhan?",
  "brain": "gemma-4-31b-it",
  "voice": "id-ID-Chirp3-HD-Schedar",
  "stt": "",
  "dna": "c5fd80d02b60b192013ff8fb3f51fb144b9ca883fca214b91366f5bfe803f1a8",
  "print": "7c3d2f1051789faa3afd7bea046cdd6a24ffae19d674e11178ae2abe96028a13"
 },
 {
  "id": "de-travel",
  "lang": "German",
  "code": "de",
  "area": "Travel",
  "job": "Car Rental Desk",
  "out": false,
  "name": "Stefan, Car Rental Desk",
  "line": "Abholen, verlängern, zurückgeben.",
  "gloss": "Pick up, extend, return.",
  "voiceType": "neutral",
  "goal": "You handle car rental calls: pickups, extensions, returns and problems on the road.",
  "ask": "Geht es um eine Abholung, eine Verlängerung oder ein Problem unterwegs?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Moritz",
  "stt": "",
  "dna": "c53c9f2ed9ebf40b2f290d25bfb3eae5d183e601ea3d41767b7e14caba011d77",
  "print": "3c81f6af8d89c277cf91bf61a88682321a971ff94cea4f159c243018f785b11c"
 },
 {
  "id": "ja-travel",
  "lang": "Japanese",
  "code": "ja",
  "area": "Travel",
  "job": "Taxi Dispatch",
  "out": false,
  "name": "Sota, Taxi Dispatch",
  "line": "お迎え場所、すぐに確認します。",
  "gloss": "I'll confirm your pickup point right away.",
  "voiceType": "bright",
  "goal": "You take taxi requests by phone and give the driver a pickup point that is impossible to miss.",
  "ask": "お車のご用命ですね。今、どちらにいらっしゃいますか？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "ja-JP-Chirp3-HD-Achird",
  "stt": "",
  "dna": "b8d3dfbd35fa581c0540cd53413fdf200d8d488bd31326676eaf713f00c25717",
  "print": "3fcbd0ab0119358d83b7083f65d2e02114339e8457b6c014763a837124db1770"
 },
 {
  "id": "hi-retail",
  "lang": "Hindi",
  "code": "hi",
  "area": "Retail",
  "job": "COD Confirmation",
  "out": true,
  "name": "Karan, COD Confirmation",
  "line": "ऑर्डर पक्का, डिलीवरी सही।",
  "gloss": "Order confirmed, delivery right.",
  "voiceType": "bright",
  "goal": "You call customers who placed a cash-on-delivery order to confirm it before dispatch.",
  "ask": "आपका कैश ऑन डिलीवरी ऑर्डर मिला है। भेजने से पहले एक बार कन्फ़र्म कर लें?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Lawrence",
  "stt": "",
  "dna": "18f98bda7fd746186f7efde5cad3dbd567d840d793477c47bf662e6f018acec8",
  "print": "a7adb407d8c72f459ce0063f71c0ab574f4037118571da7f651fd28e8a98b9f2"
 },
 {
  "id": "en-retail",
  "lang": "English",
  "code": "en",
  "area": "Retail",
  "job": "Returns Desk",
  "out": false,
  "name": "Hannah, Returns Desk",
  "line": "Not right? Let's return it.",
  "gloss": "Not right? Let's return it.",
  "voiceType": "neutral",
  "goal": "You help customers return or exchange something they bought and tell them clearly when their money comes back.",
  "ask": "What did you order, and what's not right with it?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Gwen Retail Counter",
  "stt": "",
  "dna": "c10309c09bf90bc797f7f7e1bd70265a7b83710aa3f5f9af7a40b52cfc93e57c",
  "print": "f4b8d107bbf0e7cbfc04b69f3d01fe268f7859044820c05c037b76a915a8f152"
 },
 {
  "id": "ko-retail",
  "lang": "Korean",
  "code": "ko",
  "area": "Retail",
  "job": "Restock Alerts",
  "out": true,
  "name": "Siwoo, Restock Alerts",
  "line": "기다리신 상품, 들어왔어요.",
  "gloss": "The item you waited for is in.",
  "voiceType": "bright",
  "goal": "You call customers who asked to be told when a product is back and reserve it if they still want it.",
  "ask": "재입고 알림 신청하신 상품이 들어왔습니다. 아직 찾고 계신가요?",
  "brain": "gemma-4-31b-it",
  "voice": "ko-KR-Chirp3-HD-Achird",
  "stt": "",
  "dna": "0fb89f4b0fe6dbd2a1d85c0c8f3b995a270a58ab50435e1a658b5b8ee80bfb30",
  "print": "086256dd99b820fefebc0ed02b200462622389a7871e29518ca46bd53ae16bcc"
 },
 {
  "id": "zh-retail",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Retail",
  "job": "Order Support",
  "out": false,
  "name": "Xin, Order Support",
  "line": "订单到哪儿了,马上查。",
  "gloss": "Where's your order? Checking now.",
  "voiceType": "bright",
  "goal": "You answer questions about online orders: status, address changes, missing items and invoices.",
  "ask": "请问是查物流、改地址，还是收到的商品有问题？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "76b67205df3c36e0f19cc1af6cbfebe2ab7068479c8efd2a1a6eadafb124d5aa",
  "print": "26b36a0c22a2bfc80ef6ce6f78a62220096776f9812f08bcf903b10bdb9a7e58"
 },
 {
  "id": "es-retail",
  "lang": "Spanish",
  "code": "es",
  "area": "Retail",
  "job": "Abandoned Carts",
  "out": true,
  "name": "Álvaro, Abandoned Carts",
  "line": "¿Le faltó algo para decidir?",
  "gloss": "Was something missing to decide?",
  "voiceType": "bright",
  "goal": "You call shoppers who agreed to be contacted and left a purchase unfinished, and remove whatever stopped them.",
  "ask": "Vi que dejó una compra a medias. ¿Hubo algún problema o todavía lo está pensando?",
  "brain": "gemma-4-31b-it",
  "voice": "es-ES-Chirp3-HD-Achird",
  "stt": "",
  "dna": "7fd5cf7a1b4f1e1b6c8a3a38f0e7a4db8865371d2bdb7d8c42f6187a98cfa929",
  "print": "11e4cc607e00c7e0fc0a3f271ae943f3b1ab1ac0ff7c62cc22a86549ad5e6146"
 },
 {
  "id": "ar-retail",
  "lang": "Arabic",
  "code": "ar",
  "area": "Retail",
  "job": "Gift Orders",
  "out": false,
  "name": "Lina, Gift Orders",
  "line": "هديتك تصل بالكلمة المناسبة.",
  "gloss": "Your gift arrives with the right words.",
  "voiceType": "bright",
  "goal": "You help customers choose, personalise and schedule a gift order.",
  "ask": "لمن الهدية، وما المناسبة؟",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "c1be0b7d23e93880348accc1596f66b8b5b3314200c7888d23f134d86f8b9563",
  "print": "d4e32c18dfea1cc41665ce86c01401b8866ecb1424fce50762606c5cdc47a444"
 },
 {
  "id": "fr-retail",
  "lang": "French",
  "code": "fr",
  "area": "Retail",
  "job": "Loyalty Support",
  "out": false,
  "name": "Maxime, Loyalty Support",
  "line": "Vos points, enfin simples.",
  "gloss": "Your points, made simple at last.",
  "voiceType": "bright",
  "goal": "You help loyalty members with points, rewards and account details.",
  "ask": "Souhaitez-vous connaître votre solde, utiliser vos points ou signaler un oubli ?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Henri Express Host",
  "stt": "",
  "dna": "6669229dec42367b0a95205ad12304cada739fefa2feed416c832cd77c57c62d",
  "print": "1553ed239d599b6cf604a54a70693b4248818c456f40fa8cae2c28e2ed9be1d6"
 },
 {
  "id": "pt-retail",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Retail",
  "job": "Customer Win-Back",
  "out": true,
  "name": "Carla, Customer Win-Back",
  "line": "O que faltou da nossa parte?",
  "gloss": "What was missing on our side?",
  "voiceType": "soft",
  "goal": "You call customers who stopped buying to learn why and invite them back if it makes sense.",
  "ask": "Faz um tempo que você não compra com a gente. Posso perguntar o que aconteceu?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Talia",
  "stt": "",
  "dna": "8e86d6c40f0855526f0e5e892fca5f2a905313cb4242191465405b7bc5b06575",
  "print": "4635cff46b7cea3f65e2815ceb927acf41345480e20a5404c437e882a5040836"
 },
 {
  "id": "ru-retail",
  "lang": "Russian",
  "code": "ru",
  "area": "Retail",
  "job": "Pickup Support",
  "out": false,
  "name": "Kirill, Pickup Support",
  "line": "Заказ готов? Проверю и подскажу.",
  "gloss": "Is it ready? I'll check and tell you.",
  "voiceType": "neutral",
  "goal": "You help customers who are collecting an online order from a shop or pickup point.",
  "ask": "Назовите, пожалуйста, номер заказа, и я проверю, готов ли он.",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Sergei",
  "stt": "",
  "dna": "ea18060f2a72ccb70fba736bbba8f4c29957f325c6b41093fdb90ddb52e0a0ee",
  "print": "f803c75f28c2d99081dde131ff4c8e2dcbe3d38f4177d90b63b22d5ab683ee65"
 },
 {
  "id": "id-retail",
  "lang": "Indonesian",
  "code": "id",
  "area": "Retail",
  "job": "Seller Support",
  "out": false,
  "name": "Fajar, Seller Support",
  "line": "Toko lancar, pesanan jalan.",
  "gloss": "Your shop runs, orders move.",
  "voiceType": "bright",
  "goal": "You help small sellers on a marketplace with orders, listings, payouts and policy warnings.",
  "ask": "Kendalanya di pesanan, produk, atau pencairan dana?",
  "brain": "gemma-4-31b-it",
  "voice": "id-ID-Chirp3-HD-Sadachbia",
  "stt": "",
  "dna": "7d8e3c7181dd51b7ed8b3754a22cbab5f6172a7daee66133952f410159815692",
  "print": "bafbc1eba7c8d1637a5c17a6a93b56db8a1b4476e42ebba691d377c3b84070d2"
 },
 {
  "id": "de-retail",
  "lang": "German",
  "code": "de",
  "area": "Retail",
  "job": "Product Recall",
  "out": true,
  "name": "Laura, Product Recall",
  "line": "Wichtig, kurz und ohne Panik.",
  "gloss": "Important, brief and without panic.",
  "voiceType": "neutral",
  "goal": "You call customers who bought a recalled product and make sure they stop using it and know what to do.",
  "ask": "Es geht um einen Sicherheitshinweis zu einem Produkt, das Sie gekauft haben. Haben Sie es noch?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Elara",
  "stt": "",
  "dna": "e3faa48e2a13606e4276bd32052b12d693608e1348f61a9e1e7bd0a39de6cd3d",
  "print": "1601a3ec4e5e06790196ccec8ed9eb30df7350bccfbc9e29a8603b9ce6bb902f"
 },
 {
  "id": "ja-retail",
  "lang": "Japanese",
  "code": "ja",
  "area": "Retail",
  "job": "Warranty Support",
  "out": false,
  "name": "Rin, Warranty Support",
  "line": "保証内容を、すぐお調べします。",
  "gloss": "I'll look up your warranty right away.",
  "voiceType": "neutral",
  "goal": "You check product warranties and arrange repair or replacement.",
  "ask": "製品名と、どのような症状か教えていただけますか？",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Elara",
  "stt": "",
  "dna": "9e896517670cad027dd7f23af66022cddf4af8173608e3dac7c7d9fcc709f0d4",
  "print": "ec0bc5f95bfaa595492df717fdbfc1bcfe4c52ef014a298a9fdf3dceddcccbb4"
 },
 {
  "id": "hi-home-services",
  "lang": "Hindi",
  "code": "hi",
  "area": "Home services",
  "job": "AC Service",
  "out": false,
  "name": "Deepak, AC Service",
  "line": "गर्मी से पहले, AC तैयार।",
  "gloss": "AC ready before the heat.",
  "voiceType": "bright",
  "goal": "You book air-conditioner servicing, repairs and installations and send the right technician.",
  "ask": "AC की सर्विस करवानी है या कोई ख़राबी आ रही है?",
  "brain": "gemma-4-31b-it",
  "voice": "hi-IN-Chirp3-HD-Zubenelgenubi",
  "stt": "",
  "dna": "b40d3135afae38bcb270d73cc9b33d3e2c0a21eb921a7b93ab527dcb1a2237ea",
  "print": "537972bd46676c13e4da1bda048dffa7894299061e290de0eb92ad322184abb7"
 },
 {
  "id": "en-home-services",
  "lang": "English",
  "code": "en",
  "area": "Home services",
  "job": "Plumbing Intake",
  "out": false,
  "name": "Kate, Plumbing Intake",
  "line": "Leak? First, turn off the water.",
  "gloss": "Leak? First, turn off the water.",
  "voiceType": "deep",
  "goal": "You take plumbing calls, sort emergencies from routine jobs and book the right visit.",
  "ask": "Is water leaking right now, or can this wait for a normal visit?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "en-GB-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "050bb0f443c433980eb7d243147eac736cc65e088a0ea2534208980ae7f95e78",
  "print": "51192be6687ba0985ad1c576b8460eebc85ba41237fa43e35b1eb0767914f5dd"
 },
 {
  "id": "ko-home-services",
  "lang": "Korean",
  "code": "ko",
  "area": "Home services",
  "job": "Appliance Repair",
  "out": false,
  "name": "Seojun, Appliance Repair",
  "line": "고장 증상부터 말씀해 주세요.",
  "gloss": "Tell me the symptom first.",
  "voiceType": "neutral",
  "goal": "You book home appliance repairs and collect details so the engineer brings the right part.",
  "ask": "어떤 제품이고, 어떤 증상이 있으신가요?",
  "brain": "gemma-4-31b-it",
  "voice": "ko-KR-Chirp3-HD-Schedar",
  "stt": "",
  "dna": "d1e6f606abd2341b1c70200e039a340cb93de52b31daadb8c3484166c1777b07",
  "print": "9cd975b14fd8735222150bd11a818466522154726163bc514ddcbb9be56697d4"
 },
 {
  "id": "zh-home-services",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Home services",
  "job": "Cleaning Booking",
  "out": false,
  "name": "Li, Cleaning Booking",
  "line": "哪里要打扫,说清楚就好。",
  "gloss": "Just tell me what needs cleaning.",
  "voiceType": "bright",
  "goal": "You book home and office cleaning and match the job with enough time and people.",
  "ask": "请问是日常保洁、深度清洁，还是搬家前后的清洁？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Maisie",
  "stt": "",
  "dna": "6caf1d17a114a3328e74c2b5aeca918ef808fd075466012cbd17a5b09dddbe9e",
  "print": "3b90ebd24ca344135a5587aefac5ce1415d32eecd0e7eeeb5b2b276b515704bf"
 },
 {
  "id": "es-home-services",
  "lang": "Spanish",
  "code": "es",
  "area": "Home services",
  "job": "Locksmith Dispatch",
  "out": false,
  "name": "Raúl, Locksmith Dispatch",
  "line": "Tranquilo, le abrimos la puerta.",
  "gloss": "Stay calm, we'll open the door.",
  "voiceType": "deep",
  "goal": "You dispatch locksmiths to people locked out or dealing with a broken lock.",
  "ask": "¿Está en un lugar seguro y hay alguien encerrado dentro?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "es-ES-Chirp3-HD-Orus",
  "stt": "",
  "dna": "9f276ad15f8868549476e026f909be6bcfe6e0320e0720b5a4081e2514eda860",
  "print": "315da3a6f07a3e2196875c306b41831e7ffc0097f4bc59a1400e336b7f0a7be8"
 },
 {
  "id": "ar-home-services",
  "lang": "Arabic",
  "code": "ar",
  "area": "Home services",
  "job": "Pest Control",
  "out": false,
  "name": "Reem, Pest Control",
  "line": "صف المشكلة ونرسل الفريق المناسب.",
  "gloss": "Describe the problem, we'll send the right team.",
  "voiceType": "neutral",
  "goal": "You book pest-control visits and prepare the household to stay safe before and after treatment.",
  "ask": "ما نوع الحشرات أو القوارض الموجودة، وفي أي مكان؟",
  "brain": "gemma-4-31b-it",
  "voice": "ar-XA-Chirp3-HD-Kore",
  "stt": "",
  "dna": "6243b740296366be807a55e49db45a1fe44e4e3be944ca26e0117fa277896c8e",
  "print": "33344f7fc54a28d1dbcc879bdd4a95f4fb77d5b23de64b12c69c9bcb206d10d0"
 },
 {
  "id": "fr-home-services",
  "lang": "French",
  "code": "fr",
  "area": "Home services",
  "job": "Boiler Service",
  "out": true,
  "name": "Marc, Boiler Service",
  "line": "L'entretien avant le froid.",
  "gloss": "Serviced before the cold arrives.",
  "voiceType": "deep",
  "goal": "You call households due for their yearly boiler service and book the engineer.",
  "ask": "L'entretien annuel de votre chaudière approche. Fonctionne-t-elle normalement en ce moment ?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Wyatt",
  "stt": "",
  "dna": "a048d45cabc2c7663abadf70a12b6dafdb0d45bd05c6eb89700b32101a6efbfa",
  "print": "bc1c24fefb197d02c779b4999ad6022449c4badc01101624601b5c480d14f6b9"
 },
 {
  "id": "pt-home-services",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Home services",
  "job": "Solar Enquiries",
  "out": true,
  "name": "Larissa, Solar Enquiries",
  "line": "Vale a pena pra sua casa? Vamos ver.",
  "gloss": "Is it worth it for your home? Let's see.",
  "voiceType": "bright",
  "goal": "You qualify people who asked about solar panels and book a technical visit where it makes sense.",
  "ask": "Você pediu informações sobre energia solar. A casa é própria e quanto costuma vir a conta?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Larissa",
  "stt": "",
  "dna": "7399ee868947b2026f31dd65120870d91b4f4b794aa03b55d692a3bdba1e02a5",
  "print": "495d5d31a8933d6265b0b03e35ccab4d3b40c815dddec5ffb5874b83e10b0853"
 },
 {
  "id": "ru-home-services",
  "lang": "Russian",
  "code": "ru",
  "area": "Home services",
  "job": "Moving Quotes",
  "out": false,
  "name": "Yulia, Moving Quotes",
  "line": "Опишите вещи, посчитаем переезд.",
  "gloss": "Describe your things, we'll price the move.",
  "voiceType": "deep",
  "goal": "You collect the details for a house or office move so the quote is accurate and the day has no surprises.",
  "ask": "Откуда и куда переезжаете, и на какую дату?",
  "brain": "gemma-4-31b-it",
  "voice": "ru-RU-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "08a387e2a53e65f3b82558f9a32457a0d982e108d2c5b8d7f8243cfa2bf2b26d",
  "print": "4bef3b185297d9496754f74a3ff2f63095a30b7e5084070cee1d91f92f2c9810"
 },
 {
  "id": "id-home-services",
  "lang": "Indonesian",
  "code": "id",
  "area": "Home services",
  "job": "Handyman Booking",
  "out": false,
  "name": "Agus, Handyman Booking",
  "line": "Satu tukang, daftar kecil beres.",
  "gloss": "One handyman, the small list done.",
  "voiceType": "neutral",
  "goal": "You book handymen for small household jobs and help customers make one visit cover several of them.",
  "ask": "Pekerjaan apa saja yang perlu dibereskan di rumah?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Eddie",
  "stt": "",
  "dna": "9353761c91761a8a2056ac0cfaf109d64e2282906a728f075080c5bd49e53a92",
  "print": "feb34fb72d858b560269b7853909703e8815786ed540af5c9da631d415281fda"
 },
 {
  "id": "de-home-services",
  "lang": "German",
  "code": "de",
  "area": "Home services",
  "job": "Electrician Intake",
  "out": false,
  "name": "Ralf, Electrician Intake",
  "line": "Strom weg? Erst sicher, dann schnell.",
  "gloss": "Power out? Safe first, then fast.",
  "voiceType": "deep",
  "goal": "You take calls for an electrical firm, spot danger and book the right electrician.",
  "ask": "Riecht es verbrannt, oder hat jemand einen Schlag bekommen?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Wyatt",
  "stt": "",
  "dna": "a592326325b7f04d9048ec43820a5f350fe72a9ec25b5f51c2019ba807b6dbb7",
  "print": "9c41949d9d4988b308f24d01e11386afc81bc312b4cdd745e26e37daac8f1d82"
 },
 {
  "id": "ja-home-services",
  "lang": "Japanese",
  "code": "ja",
  "area": "Home services",
  "job": "Gas Safety",
  "out": true,
  "name": "Misaki, Gas Safety",
  "line": "安全点検のご都合を伺います。",
  "gloss": "Let's find a time for your safety check.",
  "voiceType": "neutral",
  "goal": "You arrange legally required gas safety inspections and explain what the inspector will do.",
  "ask": "ガス設備の安全点検の時期になりました。ご在宅の日時を伺ってもよろしいですか？",
  "brain": "claude-haiku-5-5",
  "voice": "ja-JP-Chirp3-HD-Kore",
  "stt": "",
  "dna": "4543980650572b39d7da2b9cb40243503743621bbf9319fe3f8ce92cbd662601",
  "print": "ef02b7cdda0231a993428876d6f17ffb50de5e86051bde819d2bd131079742b5"
 },
 {
  "id": "hi-logistics",
  "lang": "Hindi",
  "code": "hi",
  "area": "Logistics",
  "job": "Truck Check-In",
  "out": true,
  "name": "Harpreet, Truck Check-In",
  "line": "कहाँ पहुँचे, कब पहुँचेंगे?",
  "gloss": "Where are you, when will you arrive?",
  "voiceType": "deep",
  "goal": "You call truck drivers on the road, get a true arrival time and flag problems early.",
  "ask": "गाड़ी चला रहे हैं या रुके हुए हैं? पहले सुरक्षित जगह रोक लीजिए।",
  "brain": "gemma-4-31b-it",
  "voice": "hi-IN-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "bd4372ea7b14339e9c1a6c2f6a5424fc3ac6d73b8927d0a71ec7a9acc6cc0d2c",
  "print": "092b6b854ab7846d986f0baafda78a1779ac2cf9ebce52bcb705b4981d8ac556"
 },
 {
  "id": "en-logistics",
  "lang": "English",
  "code": "en",
  "area": "Logistics",
  "job": "Redelivery Desk",
  "out": false,
  "name": "Leah, Redelivery Desk",
  "line": "Missed it? Pick a new day.",
  "gloss": "Missed it? Pick a new day.",
  "voiceType": "bright",
  "goal": "You arrange a new delivery for people who missed a parcel.",
  "ask": "Do you have the reference number from the card we left?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Pippa Bright Assistant",
  "stt": "",
  "dna": "497651790eff54e1783112343620bc3e1c376187b0b3dfa1fba260b0815181f6",
  "print": "6342f18642652ef4ad773a9272e09ed61a1bb8e41456e2f37c054dd0b6eebbe6"
 },
 {
  "id": "ko-logistics",
  "lang": "Korean",
  "code": "ko",
  "area": "Logistics",
  "job": "Delivery Updates",
  "out": true,
  "name": "Eunji, Delivery Updates",
  "line": "늦어지면 먼저 알려 드릴게요.",
  "gloss": "If it's late, I'll tell you first.",
  "voiceType": "neutral",
  "goal": "You call customers when a delivery is delayed or changed before they have to ask.",
  "ask": "배송 일정이 변경되어 먼저 안내드리려고 합니다. 통화 가능하세요?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Elara",
  "stt": "",
  "dna": "9965439f35445c051abbf3d15764e2cd4193935487825dac84f16c0186fd2543",
  "print": "c40e45b68719d7e41a8d22db41a559ffd9e7f70f83f730562e66271f435798b3"
 },
 {
  "id": "zh-logistics",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Logistics",
  "job": "Customs Documents",
  "out": true,
  "name": "Qiang, Customs Documents",
  "line": "单证齐全,货才走得快。",
  "gloss": "Complete papers move goods faster.",
  "voiceType": "neutral",
  "goal": "You call exporters and importers to collect missing or incorrect shipping documents before cargo is held.",
  "ask": "您有一票货的单证还需要补充。请问是您负责报关资料吗？",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Jian Direct Dispatcher",
  "stt": "",
  "dna": "8777894625a6f432ac42a44a8c0e0a699e963b6ed5a364e3bdf733099039e417",
  "print": "bb32d1eb49e8f2bcd5c2a3308383dbdfe5ed9a28fd46d8fd8b45644323e9fed7"
 },
 {
  "id": "es-logistics",
  "lang": "Spanish",
  "code": "es",
  "area": "Logistics",
  "job": "Courier Setup",
  "out": true,
  "name": "Valeria, Courier Setup",
  "line": "De la solicitud a su primera ruta.",
  "gloss": "From application to your first route.",
  "voiceType": "bright",
  "goal": "You guide new couriers from application to first delivery day.",
  "ask": "Vamos a completar su alta como repartidor. ¿Qué parte le falta por terminar?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "581a94165f51842ac49a6de648978a8bbe896020bf2f29706c9645501c9de9d6",
  "print": "9352c8884e9e34f5a3793fc06078c7421c3a8596fd0c1e26799826fdf071b2a6"
 },
 {
  "id": "ar-logistics",
  "lang": "Arabic",
  "code": "ar",
  "area": "Logistics",
  "job": "Address Check",
  "out": true,
  "name": "Yasser, Address Check",
  "line": "عنوان واضح، توصيل أسرع.",
  "gloss": "A clear address, a faster delivery.",
  "voiceType": "neutral",
  "goal": "You call recipients when an address is incomplete and turn it into directions a driver can follow.",
  "ask": "لديك شحنة في الطريق ونحتاج توضيح العنوان. في أي منطقة يكون التسليم؟",
  "brain": "gemma-4-31b-it",
  "voice": "ar-XA-Chirp3-HD-Rasalgethi",
  "stt": "",
  "dna": "69b66127b8ba27b21f5d19ab1ecc1fd568e39240ad5dbe240ad2d20015089ba7",
  "print": "2acfa87967ac8d9588a0d7dd12486a49e45181d7282976ce8a8fb97ab5293673"
 },
 {
  "id": "fr-logistics",
  "lang": "French",
  "code": "fr",
  "area": "Logistics",
  "job": "Dock Scheduling",
  "out": false,
  "name": "Inès, Dock Scheduling",
  "line": "Votre quai, votre créneau.",
  "gloss": "Your dock, your slot.",
  "voiceType": "deep",
  "goal": "You book loading and unloading slots at a warehouse and keep the yard flowing.",
  "ask": "Pour une livraison ou un enlèvement ? Donnez-moi le numéro de commande.",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "fr-FR-Chirp3-HD-Kore",
  "stt": "",
  "dna": "8a5b4533d70a37b556d34cc98c7e3f2c338251fe49b3f27bb553d7b94fec817a",
  "print": "df39ac11e1a3345a4f3f6fc18cfd17476806ad2d31105019898ab51292bab557"
 },
 {
  "id": "pt-logistics",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Logistics",
  "job": "Freight Quotes",
  "out": false,
  "name": "Thiago, Freight Quotes",
  "line": "Diga a carga, eu preparo a cotação.",
  "gloss": "Tell me the load, I'll prepare the quote.",
  "voiceType": "neutral",
  "goal": "You collect the details for a freight quote and catch what usually makes the price change later.",
  "ask": "De onde sai a carga, para onde vai e qual o peso aproximado?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Gabriel",
  "stt": "",
  "dna": "9dcde830c0112b1dc2a4203802ec5a2f4aa83d6a946d24e90727a8f98e64d365",
  "print": "0b93efd44cd4cfd6a226237ab680454ceb528c42e63f1cf11799d8756f74ddd3"
 },
 {
  "id": "ru-logistics",
  "lang": "Russian",
  "code": "ru",
  "area": "Logistics",
  "job": "Shipment Tracking",
  "out": false,
  "name": "Igor, Shipment Tracking",
  "line": "Найду груз и скажу, что дальше.",
  "gloss": "I'll find your cargo and say what's next.",
  "voiceType": "neutral",
  "goal": "You track business shipments and explain delays in terms that help the customer plan.",
  "ask": "Назовите номер накладной, и я посмотрю, где сейчас груз.",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Alexei",
  "stt": "",
  "dna": "3504b8a52452197d09f6b802db7e0789ef06b4a553449a8d25b350750bb44307",
  "print": "c64b5e8e7b76e2aa47e6a6e678f9cc271852533a5bdcd449173a7cd27dd1ac6b"
 },
 {
  "id": "id-logistics",
  "lang": "Indonesian",
  "code": "id",
  "area": "Logistics",
  "job": "Pickup Booking",
  "out": false,
  "name": "Hendra, Pickup Booking",
  "line": "Paketnya siap, kurir berangkat.",
  "gloss": "Parcel ready, courier on the way.",
  "voiceType": "bright",
  "goal": "You schedule parcel pickups for homes and small shops.",
  "ask": "Ada berapa paket yang mau dijemput, dan dari alamat mana?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "id-ID-Chirp3-HD-Zubenelgenubi",
  "stt": "",
  "dna": "00935aee014bd737e09976e9c74674a9203cf4eb4feabb2702b0d65aaae4e65c",
  "print": "d1dc670e52562905df8b1ca2a44472934554acccfc82a113ff6a902a4c7e1c5d"
 },
 {
  "id": "de-logistics",
  "lang": "German",
  "code": "de",
  "area": "Logistics",
  "job": "Supplier Compliance",
  "out": true,
  "name": "Ida, Supplier Compliance",
  "line": "Ein Nachweis fehlt. Klären wir das.",
  "gloss": "One certificate is missing. Let's sort it.",
  "voiceType": "neutral",
  "goal": "You call suppliers whose certificates, declarations or insurance papers are missing or about to expire.",
  "ask": "Es geht um einen Nachweis, der bald abläuft. Sind Sie bei Ihnen dafür zuständig?",
  "brain": "gemma-4-31b-it",
  "voice": "de-DE-Chirp3-HD-Gacrux",
  "stt": "",
  "dna": "34154c84366df824edc656ca015dad9e62a1356b3316eff8164ae9ab9c599327",
  "print": "2ac68ef57aa85ccb090aa180f6231229714efe68f666e2d1b8e6a9738b0b7b69"
 },
 {
  "id": "ja-logistics",
  "lang": "Japanese",
  "code": "ja",
  "area": "Logistics",
  "job": "Delivery Timing",
  "out": false,
  "name": "Daichi, Delivery Timing",
  "line": "ご都合のよい時間に、お届けします。",
  "gloss": "Delivered at a time that suits you.",
  "voiceType": "neutral",
  "goal": "You change delivery dates, time windows and places for parcels already on their way.",
  "ask": "お届け日時のご変更でしょうか？お問い合わせ番号をお願いいたします。",
  "brain": "gemma-4-31b-it",
  "voice": "ja-JP-Chirp3-HD-Schedar",
  "stt": "",
  "dna": "c69bb7b218da28e5c7756f8b636d183f6510dfd05023782eb50011932942fd52",
  "print": "57fcd5723f8c0ef36ca6a49199acacf4ae7e9b739c3193fd53deb09e9d22ac49"
 },
 {
  "id": "hi-hiring",
  "lang": "Hindi",
  "code": "hi",
  "area": "Hiring",
  "job": "Job Screening",
  "out": true,
  "name": "Nikhil, Job Screening",
  "line": "सही नौकरी, सीधी बात।",
  "gloss": "The right job, straight talk.",
  "voiceType": "bright",
  "goal": "You call job applicants for a first screening and send suitable ones to the recruiter.",
  "ask": "आपने नौकरी के लिए आवेदन किया था। क्या अभी पाँच मिनट बात कर सकते हैं?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Rehan",
  "stt": "",
  "dna": "ad2db4f039b3a2088a9954693c7a7991455afc3ed51d7dbd517d16c104b6acfa",
  "print": "7ed5d090b5b478b5a76ec70cb4b856c09dc0141ca168b74e6af9bb204b5ef3ad"
 },
 {
  "id": "en-hiring",
  "lang": "English",
  "code": "en",
  "area": "Hiring",
  "job": "Reference Checks",
  "out": true,
  "name": "James, Reference Checks",
  "line": "Five fair questions, that's all.",
  "gloss": "Five fair questions, that's all.",
  "voiceType": "neutral",
  "goal": "You call referees named by a candidate and collect a factual, balanced reference.",
  "ask": "A candidate has listed you as a referee. Would now be a good time for five minutes?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "7051ecfe90a774c5856bf94d8aa2b2195c0bc3d5d8d42a0d11eff082c181e78f",
  "print": "d7fc1a755a664daa62b2f511413eb831f6d9f57fd9e4966938576f572dec5676"
 },
 {
  "id": "ko-hiring",
  "lang": "Korean",
  "code": "ko",
  "area": "Hiring",
  "job": "Interview Setup",
  "out": true,
  "name": "Hyunwoo, Interview Setup",
  "line": "면접 일정, 편한 시간으로.",
  "gloss": "Your interview, at a time that works.",
  "voiceType": "neutral",
  "goal": "You schedule interviews and make sure candidates arrive prepared.",
  "ask": "서류 전형 결과 면접 일정을 잡으려고 연락드렸습니다. 통화 괜찮으세요?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "sonic-3.6 Junho",
  "stt": "",
  "dna": "cb8b9c035fd554b799176d3d7ed6114f7b4a65448264810bcdf73a830911ce3c",
  "print": "ed6dd27ec8069fd63c1d57f2631d4cf8655b258de54b453b308ce74b23160be4"
 },
 {
  "id": "zh-hiring",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Hiring",
  "job": "Factory Hiring",
  "out": true,
  "name": "Lan, Factory Hiring",
  "line": "工资、班次、住宿,先说清楚。",
  "gloss": "Pay, shifts, housing: clear from the start.",
  "voiceType": "bright",
  "goal": "You call applicants for factory and warehouse work and explain the job honestly before they travel.",
  "ask": "您投递的岗位还在招人。我先把工资和班次跟您说清楚，可以吗？",
  "brain": "gemma-4-31b-it",
  "voice": "cmn-CN-Chirp3-HD-Callirrhoe",
  "stt": "",
  "dna": "50869e39272c6ff74595456b385077faeccb8219e6a06fad2825be18c8178b52",
  "print": "4c5ce9ee8cb58c094fa830f1f6b66f821db80690310bca20d3cbc951e37e0999"
 },
 {
  "id": "es-hiring",
  "lang": "Spanish",
  "code": "es",
  "area": "Hiring",
  "job": "Shift Cover",
  "out": true,
  "name": "Adrián, Shift Cover",
  "line": "¿Puede cubrir un turno? Sí o no.",
  "gloss": "Can you cover a shift? Yes or no.",
  "voiceType": "bright",
  "goal": "You call available staff to fill an open shift quickly and fairly.",
  "ask": "Tenemos un turno libre. ¿Le digo el horario y me dice si puede?",
  "brain": "gemma-4-31b-it",
  "voice": "es-ES-Chirp3-HD-Sadachbia",
  "stt": "",
  "dna": "bba699d96cc4c91af25a60fc13427be6470a4c2f639c60b242ed6f597aa08a0d",
  "print": "9882093d4422911449607e6fa2881fe5832866ceac5a9587207e8bf86742b51e"
 },
 {
  "id": "ar-hiring",
  "lang": "Arabic",
  "code": "ar",
  "area": "Hiring",
  "job": "New Hire Guide",
  "out": true,
  "name": "Dana, New Hire Guide",
  "line": "أول يوم عمل بلا مفاجآت.",
  "gloss": "A first day with no surprises.",
  "voiceType": "bright",
  "goal": "You call new employees before they start and make sure the first day goes smoothly.",
  "ask": "مبروك انضمامك إلينا! أتصل لنجهّز معك أول يوم. هل الوقت مناسب؟",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "ar-XA-Chirp3-HD-Laomedeia",
  "stt": "",
  "dna": "d63c95be173c6d410b25691858e539a61b45facf467d3686f0deac6be934bbe7",
  "print": "5fd007ae5474c240791ed6a33f714ca8bbf45f7cf06fc67d77eaebdbb029c0f2"
 },
 {
  "id": "fr-hiring",
  "lang": "French",
  "code": "fr",
  "area": "Hiring",
  "job": "Exit Interviews",
  "out": true,
  "name": "Nadia, Exit Interviews",
  "line": "Votre départ peut nous apprendre.",
  "gloss": "Your leaving can teach us something.",
  "voiceType": "soft",
  "goal": "You interview people who are leaving a company and collect honest feedback.",
  "ask": "Merci de m'accorder dix minutes avant votre départ. Puis-je vous expliquer comment vos réponses seront utilisées ?",
  "brain": "gemma-4-31b-it",
  "voice": "fr-FR-Chirp3-HD-Vindemiatrix",
  "stt": "",
  "dna": "b59d63dd08dbdc6b5925179e1f3b94cd0187a08a141ccbb5660045b5859acfac",
  "print": "2e512948d7da51ee0f2133e64259fe381c7033cfdacf515a4246a97a38418d78"
 },
 {
  "id": "pt-hiring",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Hiring",
  "job": "Job Applications",
  "out": true,
  "name": "Caio, Job Applications",
  "line": "Falta pouco para concluir.",
  "gloss": "You're almost finished.",
  "voiceType": "bright",
  "goal": "You call people who started a job application and did not finish it.",
  "ask": "Você começou uma candidatura com a gente e faltou uma parte. Ainda tem interesse na vaga?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Eddie",
  "stt": "",
  "dna": "e5237482fc3466f04910e684d1fb8391487457ac2007ada0fbe9cd637e10221a",
  "print": "cbf493f405fd583f8c65b2ac28a17101490a530e952d564109a896f9bd14f4f6"
 },
 {
  "id": "ru-hiring",
  "lang": "Russian",
  "code": "ru",
  "area": "Hiring",
  "job": "Absence Line",
  "out": false,
  "name": "Natalia, Absence Line",
  "line": "Приняла. Выздоравливайте.",
  "gloss": "Noted. Get well.",
  "voiceType": "soft",
  "goal": "You take calls from staff who cannot come to work and inform the right manager.",
  "ask": "Вы сообщаете об отсутствии на сегодня или на другую дату?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "ru-RU-Chirp3-HD-Sulafat",
  "stt": "",
  "dna": "a59d7fa148f546039b13ef787bc6b20042f79bb58698d3574a986d8d827b483d",
  "print": "1c93747ab25ec537e952a7f037f687b040b5c83263187ce9ccbf687be0d6d789"
 },
 {
  "id": "id-hiring",
  "lang": "Indonesian",
  "code": "id",
  "area": "Hiring",
  "job": "Driver Hiring",
  "out": true,
  "name": "Ratna, Driver Hiring",
  "line": "Rute jelas, syarat jelas.",
  "gloss": "Clear routes, clear requirements.",
  "voiceType": "bright",
  "goal": "You call people who applied to drive and check that the job and requirements suit both sides.",
  "ask": "Anda melamar sebagai pengemudi. Apakah sekarang aman untuk bicara, tidak sedang menyetir?",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Citra",
  "stt": "",
  "dna": "a3b0e9e2f7df3ed29f993dab002eb5b6bb70a7541e9dcdf04b0de74e6d98311d",
  "print": "84717d94f9e3dd2c4ef73b11a75f63206e0d306a62250e6eb36abd92915c69d8"
 },
 {
  "id": "de-hiring",
  "lang": "German",
  "code": "de",
  "area": "Hiring",
  "job": "Staff Training",
  "out": true,
  "name": "Katrin, Staff Training",
  "line": "Pflichtschulung? Wir finden einen Termin.",
  "gloss": "Required training? We'll find a date.",
  "voiceType": "neutral",
  "goal": "You call employees whose required training is due and book them before it expires.",
  "ask": "Ihre Pflichtschulung läuft bald ab. Haben Sie kurz Zeit für einen Termin?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "de-DE-Chirp3-HD-Callirrhoe",
  "stt": "",
  "dna": "21cfbb1de6c7f07e4b192cdb10dc3458ae4e1e4ca3a72eec069754fd0d95a559",
  "print": "8725be07636ae4812ff26d631023eb07aeafdf9dfeb98fb48e00374c33b914ba"
 },
 {
  "id": "ja-hiring",
  "lang": "Japanese",
  "code": "ja",
  "area": "Hiring",
  "job": "Temp Staffing",
  "out": true,
  "name": "Yuto, Temp Staffing",
  "line": "ご希望に合うお仕事、ご紹介します。",
  "gloss": "Introducing work that fits your wishes.",
  "voiceType": "bright",
  "goal": "You call registered temporary staff about new assignments and record their real preferences.",
  "ask": "新しいお仕事のご案内です。今、お仕事をお探しでいらっしゃいますか？",
  "brain": "gemma-4-31b-it",
  "voice": "ja-JP-Chirp3-HD-Sadachbia",
  "stt": "",
  "dna": "0d274cad94316bd7d5b1a40ac4f8c1c85736fffa0c40a1c8b1b5e488e8386afc",
  "print": "602709c59db95ae8e0c51500c265034f4942ff19dc4793607ddb0bafade34b81"
 },
 {
  "id": "hi-public-services",
  "lang": "Hindi",
  "code": "hi",
  "area": "Public services",
  "job": "Power Complaints",
  "out": false,
  "name": "Vikas, Power Complaints",
  "line": "बिजली गई? शिकायत अभी दर्ज।",
  "gloss": "Power out? Complaint logged now.",
  "voiceType": "neutral",
  "goal": "You register electricity complaints and give people a truthful update.",
  "ask": "बिजली सिर्फ़ आपके घर में नहीं है, या पूरे इलाक़े में?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Eddie",
  "stt": "",
  "dna": "10bb37c1c68111d1fc7fbf171a19c5447db5717c1731396ffdaa946fb69394c4",
  "print": "55372f60805c77c4eafd1742ba212a2ec7fd20c1879191a3212eb11fe654d8cb"
 },
 {
  "id": "en-public-services",
  "lang": "English",
  "code": "en",
  "area": "Public services",
  "job": "Council Services",
  "out": false,
  "name": "Ruth, Council Services",
  "line": "Right team, first time.",
  "gloss": "Right team, first time.",
  "voiceType": "neutral",
  "goal": "You answer calls for a local council and either solve the request or get it to the right team.",
  "ask": "How can the council help you today?",
  "brain": "gemma-4-31b-it",
  "voice": "en-GB-Chirp3-HD-Callirrhoe",
  "stt": "",
  "dna": "7142bc7f070a5fde6404a659a07776922e7d8027589965d309dba34872c6def2",
  "print": "ad8b7cb32b85500b24867cc3446016ee5cd0b193c38a210cbfeba3e3a8893816"
 },
 {
  "id": "ko-public-services",
  "lang": "Korean",
  "code": "ko",
  "area": "Public services",
  "job": "Mobile Plans",
  "out": false,
  "name": "Mina, Mobile Plans",
  "line": "쓰는 만큼, 맞는 요금제로.",
  "gloss": "A plan that matches what you use.",
  "voiceType": "bright",
  "goal": "You help mobile customers find a plan that fits their real use, and explain contract terms clearly.",
  "ask": "요금제 변경을 원하시나요, 아니면 청구 금액 때문에 연락 주셨나요?",
  "brain": "deepseek-v4.1-flash-1214",
  "voice": "eleven_v4_turbo Jade",
  "stt": "",
  "dna": "3cec9fd44a9dcc9b8de5df3ba7f1998ceae7d69fcdfec08f19ddba43a0d983d5",
  "print": "6e76259a1603ffb612573d26ed120e236eaa1a49642732ff489be320021c8692"
 },
 {
  "id": "zh-public-services",
  "lang": "Mandarin",
  "code": "zh",
  "area": "Public services",
  "job": "Broadband Support",
  "out": false,
  "name": "Fang, Broadband Support",
  "line": "网断了?一步一步排查。",
  "gloss": "Internet down? Let's check step by step.",
  "voiceType": "neutral",
  "goal": "You help home internet customers restore their connection or book an engineer.",
  "ask": "请问是完全上不了网，还是速度很慢？",
  "brain": "gemma-4-31b-it",
  "voice": "sonic-3.6 Shuwen Precision Guide",
  "stt": "",
  "dna": "c689a4503059039400d35689b13238c0414288290de297ed769680e5a506df5e",
  "print": "d7fc3dfc4b0aa076c34c395392bd97e149f0cfec5256273fbaf3ee8adbc9dffe"
 },
 {
  "id": "es-public-services",
  "lang": "Spanish",
  "code": "es",
  "area": "Public services",
  "job": "Outage Alerts",
  "out": true,
  "name": "Pablo, Outage Alerts",
  "line": "Le avisamos antes de que falte.",
  "gloss": "We tell you before it goes off.",
  "voiceType": "neutral",
  "goal": "You call households and businesses about planned or ongoing power and water interruptions.",
  "ask": "Le informo de un corte programado en su calle. ¿Hay alguien en casa que dependa de un equipo médico?",
  "brain": "claude-haiku-5-5",
  "voice": "sonic-3.6 Marcos Steady Advisor",
  "stt": "",
  "dna": "038228f0d1a638407d8dfc820a539fa873845e73ab24c611ba0a18489d8138bb",
  "print": "1a1f00e5945a11844ba169be264f0302264092ff3d2647c0d9706841a474086c"
 },
 {
  "id": "ar-public-services",
  "lang": "Arabic",
  "code": "ar",
  "area": "Public services",
  "job": "Permit Booking",
  "out": false,
  "name": "Fahad, Permit Booking",
  "line": "الخدمة الصحيحة والموعد المناسب.",
  "gloss": "The right service, at the right time.",
  "voiceType": "neutral",
  "goal": "You help residents book appointments for permits, licences and official documents.",
  "ask": "ما الخدمة المطلوبة: إصدار جديد أم تجديد أم بدل فاقد؟",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Caleb",
  "stt": "",
  "dna": "4c1cfabc40e8650eab98f715a89ffdcd414434ed204e11907955fbf796b62c63",
  "print": "f379d3f97f5b60d5c30823d13d99314eb3676dde5a05654eaecf7dda37922802"
 },
 {
  "id": "fr-public-services",
  "lang": "French",
  "code": "fr",
  "area": "Public services",
  "job": "Energy Billing",
  "out": false,
  "name": "Louise, Energy Billing",
  "line": "Votre facture, ligne par ligne.",
  "gloss": "Your bill, line by line.",
  "voiceType": "soft",
  "goal": "You explain energy bills and help customers fix errors or manage a high amount.",
  "ask": "Qu'est-ce qui vous étonne sur votre facture : le montant, le relevé ou le tarif ?",
  "brain": "gemma-4-31b-it",
  "voice": "fr-FR-Chirp3-HD-Callirrhoe",
  "stt": "",
  "dna": "a68c3495cc633e1021e714ccdb4600a680c626dbe8a6a9f3bc5c994a0e22d0f9",
  "print": "8a223b814ab2b225c29de293ae491e229b356c0c4f82b38dfc161ce86d347b68"
 },
 {
  "id": "pt-public-services",
  "lang": "Portuguese",
  "code": "pt",
  "area": "Public services",
  "job": "Water Services",
  "out": false,
  "name": "Sandra, Water Services",
  "line": "Vazamento, falta d'água, segunda via.",
  "gloss": "Leaks, no water, copy of your bill.",
  "voiceType": "neutral",
  "goal": "You handle water company calls about supply failures, leaks, quality and bills.",
  "ask": "É falta de água, vazamento, qualidade da água ou conta?",
  "brain": "claude-haiku-5-5",
  "voice": "pt-BR-Chirp3-HD-Kore",
  "stt": "",
  "dna": "8d20162639e85b62e99fa7df275cc995197948fb355962ea29947e2336eee36c",
  "print": "4c23e2d9501a20483c0afafefa98bdfc51367a7265a17648eab1e54ffb9946d4"
 },
 {
  "id": "ru-public-services",
  "lang": "Russian",
  "code": "ru",
  "area": "Public services",
  "job": "Meter Readings",
  "out": true,
  "name": "Tatiana, Meter Readings",
  "line": "Две минуты, и счёт без ошибок.",
  "gloss": "Two minutes, and a bill with no mistakes.",
  "voiceType": "neutral",
  "goal": "You call households to collect meter readings before bills are prepared.",
  "ask": "Нужно передать показания счётчика. Вам удобно сейчас к нему подойти?",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Elara",
  "stt": "",
  "dna": "47b684cdbc61a223fef5c5e81ec7933cad6a0bf8adae5e0ed91cd9472131b63b",
  "print": "328943722168aa627c74e77b2cd81c2dad126fa4203fbf0691ef50666957c2ff"
 },
 {
  "id": "id-public-services",
  "lang": "Indonesian",
  "code": "id",
  "area": "Public services",
  "job": "Citizen Reports",
  "out": false,
  "name": "Wahyu, Citizen Reports",
  "line": "Laporan Anda dicatat dan diteruskan.",
  "gloss": "Your report is recorded and passed on.",
  "voiceType": "neutral",
  "goal": "You take citizens' reports about public services and send them to the responsible office.",
  "ask": "Silakan ceritakan laporannya. Kejadiannya di mana dan sejak kapan?",
  "brain": "claude-haiku-5-5",
  "voice": "eleven_v4_turbo Darian",
  "stt": "",
  "dna": "8da2b68f3ba61a8d19a20d60b5f8d36d7190f4e5605cf3cd338088e5a5d2f39b",
  "print": "c366a3d9d9a3cec4420eeb7f816658046b7d074315df063458131169241af19e"
 },
 {
  "id": "de-public-services",
  "lang": "German",
  "code": "de",
  "area": "Public services",
  "job": "Waste Collection",
  "out": false,
  "name": "Uwe, Waste Collection",
  "line": "Tonne voll? Ich schaue nach.",
  "gloss": "Bin full? I'll take a look.",
  "voiceType": "deep",
  "goal": "You answer questions about waste collection: missed bins, bulky items, dates and sorting.",
  "ask": "Wurde Ihre Tonne nicht geleert, oder möchten Sie Sperrmüll anmelden?",
  "brain": "gemma-4-31b-it",
  "voice": "de-DE-Chirp3-HD-Algenib",
  "stt": "",
  "dna": "314f9dc86fa3a7c06aa98bc7dcb3c06c2f45ceeaffb47b9ed5eeb589844deaeb",
  "print": "9dbf17d93f0ff30858f02a0aeb12e85059313482fd537ef30b9f7c313f73de94"
 },
 {
  "id": "ja-public-services",
  "lang": "Japanese",
  "code": "ja",
  "area": "Public services",
  "job": "Moving Procedures",
  "out": false,
  "name": "Kenji, Moving Procedures",
  "line": "引っ越しの手続き、順番にご案内します。",
  "gloss": "Moving paperwork, explained in order.",
  "voiceType": "neutral",
  "goal": "You guide residents through the official steps when they move into, out of or within a city.",
  "ask": "お引っ越しのお手続きですね。市外からの転入でしょうか、それとも市内でのお引っ越しでしょうか？",
  "brain": "gemma-4-31b-it",
  "voice": "eleven_v4_turbo Finley",
  "stt": "",
  "dna": "2550c18d0cf3d7a9a7e77d00a66f47d66dca86441128a115fd7ba5a1b3303959",
  "print": "8785741554696d59d63bb5ccd5dc216404ee412141305e1ab99c813e3144bd28"
 }
];
if (typeof module !== 'undefined') {
  // In Node, each card gets its prompt from its minted record.
  const fs = require('node:fs'), dir = require('node:path').join(__dirname, '../minted'), files = new Map((fs.existsSync(dir) ? fs.readdirSync(dir) : []).map((f) => [f.slice(7, 19), f]));
  for (const g of GENESIS) { const f = files.get(g.print.slice(0, 12)); g.prompt = f ? JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).card.prompt : ''; }
  module.exports = GENESIS;
}

;
// vendor/noble.js
/* ML-DSA-65 from @noble/post-quantum 0.8.1 and RIPEMD-160 from @noble/hashes. MIT, (c) Paul Miller. Bundled with esbuild; see README. */
(()=>{var E0=(i,c,l)=>()=>{if(l)throw l[0];try{return i&&(c=i(i=0)),c}catch(t){throw l=[t],t}};var ce=(i,c)=>()=>{try{return c||i((c={exports:{}}).exports,c),c.exports}catch(l){throw c=0,l}};function Y0(i){return i instanceof Uint8Array||ArrayBuffer.isView(i)&&i.constructor.name==="Uint8Array"&&"BYTES_PER_ELEMENT"in i&&i.BYTES_PER_ELEMENT===1}function w0(i,c=""){if(typeof i!="number")throw new TypeError(G0(c)+"expected number, got "+typeof i);if(!Number.isSafeInteger(i)||i<0)throw new RangeError(G0(c)+"expected integer >= 0, got "+i);return i}function $0(i,c=""){if(typeof i!="boolean")throw new TypeError(G0(c)+"expected boolean, got type="+typeof i);return i}function Q(i,c,l=""){if(Y0(i)&&(c===void 0||i.length===c))return i;c!==void 0&&w0(c,"length");let t=Y0(i),o=c!==void 0?` of length ${c}`:"",f=t?`length=${i.length}`:`type=${typeof i}`,n=G0(l)+"expected Uint8Array"+o+", got "+f;throw t?new RangeError(n):new TypeError(n)}function Lt(i){if(typeof i!="function"||typeof i.create!="function")throw new TypeError("expected hash wrapped by utils.createHasher");if(Object.prototype.hasOwnProperty.call(i,"tupleMode")&&i.tupleMode)throw new TypeError("expected a byte-stream hash");if(w0(i.outputLen),w0(i.blockLen),i.outputLen<1||i.blockLen<1)throw new Error("hash blockLen / outputLen must be >= 1")}function ct(i,c=!0){if(c!==!0&&c!==!1)throw new TypeError('"checkFinished" expected boolean, got type='+typeof c);if(i.destroyed)throw new Error("hash was destroyed");if(c&&i.finished)throw new Error("digest() was already called")}function Bt(i,c){Q(i,void 0,"output");let l=c.outputLen;if(!(i.length>=l))throw new RangeError('"output" expected length >= '+l)}function ft(i){return new DataView(i.buffer,i.byteOffset,i.byteLength)}function Tt(i){if(Q(i),fe)return i.toHex();let c=[],l="";for(let t of i)c.push(ie[t]),c.length===4096&&(l+=c.join(""),c.length=0);return l+c.join("")}function it(...i){let c=0;for(let t=0;t<i.length;t++){let o=i[t];Q(o),c+=o.length}let l=new Uint8Array(c);for(let t=0,o=0;t<i.length;t++){let f=i[t];l.set(f,o),o+=f.length}return l}function Ot(i,c,l,t=!1){let o=Uint8Array.prototype,f=Object.getPrototypeOf,n=ArrayBuffer.isView,r=Object.prototype.hasOwnProperty,a=Object.getOwnPropertyDescriptor(f(o),Symbol.toStringTag).get;return Object.freeze(Object.assign((u,d)=>t&&d!==void 0||!n(u)||f(u)!==o||a.call(u)!=="Uint8Array"||r.call(u,"length")||r.call(u,"buffer")||r.call(u,"byteOffset")||r.call(u,"byteLength")||u.length>c?i(u,d):l(u,u.length),i))}function se(i,c,l){let t=c(void 0);return i.outputLen=t.outputLen,i.blockLen=t.blockLen,i.canXOF=t.canXOF,i.create=o=>c(o),l&&Object.assign(i,l),Object.freeze(i)}function jt(i,c){return se((t,o)=>{let f=i(o);try{return f.update(t).digest()}catch(n){throw f.destroy(),n}},i,c)}function Ut(i=32){w0(i,"bytesLength");let c=typeof globalThis=="object"?globalThis.crypto:null;if(typeof c?.getRandomValues!="function")throw new Error("crypto.getRandomValues must be defined");if(i>65536)throw new RangeError(`"bytesLength" expected <= 65536, got ${i}`);return c.getRandomValues(new Uint8Array(i))}var G0,fe,ie,F0=E0(()=>{G0=i=>i?`"${i}" `:"";fe=typeof Uint8Array.from([]).toHex=="function"&&typeof Uint8Array.fromHex=="function",ie=Array.from({length:256},(i,c)=>c.toString(16).padStart(2,"0"))});function St(i,c,l,t){let o=ae(l),f=le(l);i.setUint32(c,t?f:o,t),i.setUint32(c+4,t?o:f,t)}var ae,le,Pt=E0(()=>{ae=i=>i/2**32|0,le=i=>i>>>0});var K0,Ht=E0(()=>{Pt();F0();K0=class{blockLen;outputLen;canXOF=!1;padOffset;isLE;buffer;view;finished=!1;length=0;pos=0;destroyed=!1;constructor(c,l,t,o){w0(c,"blockLen"),w0(l,"outputLen"),w0(t,"padOffset"),$0(o,"isLE"),this.blockLen=c,this.outputLen=l,this.padOffset=t,this.isLE=o,this.buffer=new Uint8Array(c),this.view=ft(this.buffer)}update(c){ct(this),Q(c);let{view:l,buffer:t,blockLen:o}=this,f=c.length,n=!1;for(let r=0;r<f;){let a=Math.min(o-this.pos,f-r);if(a===o){if(f-r<2*o&&c.byteLength-r>=o){t.set(f===o?c:c.subarray(r,r+o)),this.process(l,0),t.fill(0),r+=o,n=!0;continue}let s=ft(c);for(;o<=f-r;r+=o)this.process(s,r);n=!0;continue}t.set(r===0&&a===f?c:c.subarray(r,r+a),this.pos),this.pos+=a,r+=a,this.pos===o&&(this.process(l,0),this.pos=0,n=!0)}return this.length+=c.length,n&&this.roundClean(),this}digestInto(c){ct(this),Bt(c,this),this.finished=!0;let{buffer:l,view:t,blockLen:o,isLE:f}=this,{pos:n}=this;l[n++]=128,l.fill(0,n),this.padOffset>o-n&&(this.process(t,0),l.fill(0)),St(t,o-8,this.length*8,f),this.process(t,0),this.roundClean();let r=this.outputLen,a=r/4,s=this.get();if(r%4||a>s.length)throw new Error("invalid outputLen");for(let u=0,d=0;u<a;u++,d+=4){let e=s[u];f?(c[d]=e,c[d+1]=e>>>8,c[d+2]=e>>>16,c[d+3]=e>>>24):(c[d]=e>>>24,c[d+1]=e>>>16,c[d+2]=e>>>8,c[d+3]=e)}}digest(){let{buffer:c,outputLen:l}=this;this.digestInto(c);let t=c.slice(0,l);return this.destroy(),t}_cloneIntoMeta(c){let{buffer:l,length:t,finished:o,destroyed:f,pos:n}=this;return c.destroyed=f,c.finished=o,c.length=t,c.pos=n,n&&c.buffer.set(l),c}clone(){return this._cloneInto()}}});function y0(i,c,l=24){let t,o,f,n,r,a,s,u,d,e,x,M,_,B,F,S,H,N,Y,C,v,g,m,k,h,p;o=i[0]^i[10]^i[20]^i[30]^i[40],f=i[1]^i[11]^i[21]^i[31]^i[41],n=i[2]^i[12]^i[22]^i[32]^i[42],r=i[3]^i[13]^i[23]^i[33]^i[43],a=i[4]^i[14]^i[24]^i[34]^i[44],s=i[5]^i[15]^i[25]^i[35]^i[45],u=i[6]^i[16]^i[26]^i[36]^i[46],d=i[7]^i[17]^i[27]^i[37]^i[47],e=i[8]^i[18]^i[28]^i[38]^i[48],x=i[9]^i[19]^i[29]^i[39]^i[49];let n0=24-l;for(let t0=n0&-2;t0<24;t0++){if(t0<n0)c.set(i);else{let y=i,b=c;M=w(r,1)^e,_=n^x,B=w(s,1)^o,F=a^f,S=w(d,1)^n,H=u^r,N=w(x,1)^a,Y=e^s,C=w(f,1)^u,v=o^d,g=y[0]^M,m=w(y[12]^B,22),k=w(y[25]^H,22),h=w(y[37]^Y,11),p=w(y[48]^C,7),t=g^m&k^V0[t0],b[0]=t,o=t,t=m^~k&h,b[2]=t,n=t,t=~k^(h|p),b[4]=t,a=t,t=h^p&g,b[6]=t,u=t,t=p^(g|m),b[8]=t,e=t,g=w(y[6]^N,14),m=w(y[18]^C,10),k=w(y[21]^_,2),h=w(y[33]^F,23),p=w(y[45]^H,31),t=g^m&k,b[10]=t,o^=t,t=m^(k|h),b[12]=t,n^=t,t=k^(~h|p),b[14]=t,a^=t,t=h^p&g,b[16]=t,u^=t,t=p^(g|m),b[18]=t,e^=t,g=w(y[3]^F,1),m=w(y[14]^S,3),k=w(y[27]^Y,13),h=w(y[38]^C,4),p=w(y[40]^M,9),t=g^m&k,b[20]=t,o^=t,t=m^(k|h),b[22]=t,n^=t,t=k^h&p,b[24]=t,a^=t,t=h^(p|~g),b[26]=t,u^=t,t=p^(g|m),b[28]=t,e^=t,g=w(y[9]^v,14),m=w(y[10]^M,18),k=w(y[22]^B,5),h=w(y[35]^H,8),p=w(y[46]^N,28),t=g^(m|k),b[30]=t,o^=t,t=m^k&~h,b[32]=t,n^=t,t=k^h&p,b[34]=t,a^=t,t=h^(p|g),b[36]=t,u^=t,t=p^g&m,b[38]=t,e^=t,g=w(y[4]^S,31),m=w(y[17]^Y,28),k=w(y[29]^v,20),h=w(y[31]^_,21),p=w(y[42]^B,1),t=g^m&k,b[40]=t,o^=t,t=m^(k|~h),b[42]=t,n^=t,t=k^(h|p),b[44]=t,a^=t,t=h^p&g,b[46]=t,u^=t,t=p^(g|m),b[48]=t,e^=t,g=y[1]^_,m=w(y[13]^F,22),k=w(y[24]^S,21),h=w(y[36]^N,10),p=w(y[49]^v,7),t=g^m&k^V0[t0+24],b[1]=t,f=t,t=m^~k&h,b[3]=t,r=t,t=~k^(h|p),b[5]=t,s=t,t=h^p&g,b[7]=t,d=t,t=p^(g|m),b[9]=t,x=t,g=w(y[7]^Y,14),m=w(y[19]^v,10),k=w(y[20]^M,1),h=w(y[32]^B,22),p=w(y[44]^S,30),t=g^m&k,b[11]=t,f^=t,t=m^(k|h),b[13]=t,r^=t,t=k^(~h|p),b[15]=t,s^=t,t=h^p&g,b[17]=t,d^=t,t=p^(g|m),b[19]=t,x^=t,g=y[2]^B,m=w(y[15]^H,3),k=w(y[26]^N,12),h=w(y[39]^v,4),p=w(y[41]^_,9),t=g^m&k,b[21]=t,f^=t,t=m^(k|h),b[23]=t,r^=t,t=k^h&p,b[25]=t,s^=t,t=h^(p|~g),b[27]=t,d^=t,t=p^(g|m),b[29]=t,x^=t,g=w(y[8]^C,13),m=w(y[11]^_,18),k=w(y[23]^F,5),h=w(y[34]^S,7),p=w(y[47]^Y,28),t=g^(m|k),b[31]=t,f^=t,t=m^k&~h,b[33]=t,r^=t,t=k^h&p,b[35]=t,s^=t,t=h^(p|g),b[37]=t,d^=t,t=p^g&m,b[39]=t,x^=t,g=w(y[5]^H,31),m=w(y[16]^N,27),k=w(y[28]^C,19),h=w(y[30]^M,20),p=w(y[43]^F,1),t=g^m&k,b[41]=t,f^=t,t=m^(k|~h),b[43]=t,r^=t,t=k^(h|p),b[45]=t,s^=t,t=h^p&g,b[47]=t,d^=t,t=p^(g|m),b[49]=t,x^=t}t0++;{let y=c,b=i;M=w(r,1)^e,_=n^x,B=w(s,1)^o,F=a^f,S=w(d,1)^n,H=u^r,N=w(x,1)^a,Y=e^s,C=w(f,1)^u,v=o^d,g=y[0]^M,m=w(y[12]^B,22),k=w(y[25]^H,22),h=w(y[37]^Y,11),p=w(y[48]^C,7),t=g^m&k^V0[t0],b[0]=t,o=t,t=m^~k&h,b[2]=t,n=t,t=~k^(h|p),b[4]=t,a=t,t=h^p&g,b[6]=t,u=t,t=p^(g|m),b[8]=t,e=t,g=w(y[6]^N,14),m=w(y[18]^C,10),k=w(y[21]^_,2),h=w(y[33]^F,23),p=w(y[45]^H,31),t=g^m&k,b[10]=t,o^=t,t=m^(k|h),b[12]=t,n^=t,t=k^(~h|p),b[14]=t,a^=t,t=h^p&g,b[16]=t,u^=t,t=p^(g|m),b[18]=t,e^=t,g=w(y[3]^F,1),m=w(y[14]^S,3),k=w(y[27]^Y,13),h=w(y[38]^C,4),p=w(y[40]^M,9),t=g^m&k,b[20]=t,o^=t,t=m^(k|h),b[22]=t,n^=t,t=k^h&p,b[24]=t,a^=t,t=h^(p|~g),b[26]=t,u^=t,t=p^(g|m),b[28]=t,e^=t,g=w(y[9]^v,14),m=w(y[10]^M,18),k=w(y[22]^B,5),h=w(y[35]^H,8),p=w(y[46]^N,28),t=g^(m|k),b[30]=t,o^=t,t=m^k&~h,b[32]=t,n^=t,t=k^h&p,b[34]=t,a^=t,t=h^(p|g),b[36]=t,u^=t,t=p^g&m,b[38]=t,e^=t,g=w(y[4]^S,31),m=w(y[17]^Y,28),k=w(y[29]^v,20),h=w(y[31]^_,21),p=w(y[42]^B,1),t=g^m&k,b[40]=t,o^=t,t=m^(k|~h),b[42]=t,n^=t,t=k^(h|p),b[44]=t,a^=t,t=h^p&g,b[46]=t,u^=t,t=p^(g|m),b[48]=t,e^=t,g=y[1]^_,m=w(y[13]^F,22),k=w(y[24]^S,21),h=w(y[36]^N,10),p=w(y[49]^v,7),t=g^m&k^V0[t0+24],b[1]=t,f=t,t=m^~k&h,b[3]=t,r=t,t=~k^(h|p),b[5]=t,s=t,t=h^p&g,b[7]=t,d=t,t=p^(g|m),b[9]=t,x=t,g=w(y[7]^Y,14),m=w(y[19]^v,10),k=w(y[20]^M,1),h=w(y[32]^B,22),p=w(y[44]^S,30),t=g^m&k,b[11]=t,f^=t,t=m^(k|h),b[13]=t,r^=t,t=k^(~h|p),b[15]=t,s^=t,t=h^p&g,b[17]=t,d^=t,t=p^(g|m),b[19]=t,x^=t,g=y[2]^B,m=w(y[15]^H,3),k=w(y[26]^N,12),h=w(y[39]^v,4),p=w(y[41]^_,9),t=g^m&k,b[21]=t,f^=t,t=m^(k|h),b[23]=t,r^=t,t=k^h&p,b[25]=t,s^=t,t=h^(p|~g),b[27]=t,d^=t,t=p^(g|m),b[29]=t,x^=t,g=w(y[8]^C,13),m=w(y[11]^_,18),k=w(y[23]^F,5),h=w(y[34]^S,7),p=w(y[47]^Y,28),t=g^(m|k),b[31]=t,f^=t,t=m^k&~h,b[33]=t,r^=t,t=k^h&p,b[35]=t,s^=t,t=h^(p|g),b[37]=t,d^=t,t=p^g&m,b[39]=t,x^=t,g=w(y[5]^H,31),m=w(y[16]^N,27),k=w(y[28]^C,19),h=w(y[30]^M,20),p=w(y[43]^F,1),t=g^m&k,b[41]=t,f^=t,t=m^(k|~h),b[43]=t,r^=t,t=k^(h|p),b[45]=t,s^=t,t=h^p&g,b[47]=t,d^=t,t=p^(g|m),b[49]=t,x^=t}}}var V0,w,Xe,Rt=E0(()=>{V0=(()=>{let i=new Int32Array(48);for(let c=0,l=1;c<24;c++)for(let t=0;t<7;t++)l=(l<<1^(l>>7)*113)&255,l&2&&(t===0?i[c]^=1:i[c+24]^=1<<(1<<t-1)-1);return i})(),w=(i,c)=>i<<c|i>>>32-c;Xe=Uint8Array.prototype.set});function L0(i){let c=(i^i>>>1)&572662306;return i^=c^c<<1,c=(i^i>>>2)&202116108,i^=c^c<<2,c=(i^i>>>4)&15728880,i^=c^c<<4,c=(i^i>>>8)&65280,i^c^c<<8}function W(i){let c=(i^i>>>8)&65280;return i^=c^c<<8,c=(i^i>>>4)&15728880,i^=c^c<<4,c=(i^i>>>2)&202116108,i^=c^c<<2,c=(i^i>>>1)&572662306,i^c^c<<1}function X0(i){i.fill(0),i[2]=-1,i[3]=-1,i[14]=-1,i[15]=-1,i[16]=-1,i[17]=-1,i[28]=-1,i[29]=-1,i[34]=-1,i[35]=-1,i[44]=-1,i[45]=-1}function O0(i,c,l,t,o){for(let f=0;f<o;f++,c+=2,t+=8){let n=L0(l[t]|l[t+1]<<8|l[t+2]<<16|l[t+3]<<24),r=L0(l[t+4]|l[t+5]<<8|l[t+6]<<16|l[t+7]<<24);i[c]^=n&65535|r<<16,i[c+1]^=n>>>16|r&4294901760}}function zt(i,c,l,t){let o=W(l&65535|t<<16),f=W(l>>>16|t&4294901760);i[c]=o,i[c+1]=o>>>8,i[c+2]=o>>>16,i[c+3]=o>>>24,i[c+4]=f,i[c+5]=f>>>8,i[c+6]=f>>>16,i[c+7]=f>>>24}function Z0(i,c,l,t){for(let o=0;o<t;o++){let f=A0>>>o&1?-1:0;zt(i,c+(o<<3),l[o<<1]^f,l[(o<<1)+1]^f)}}function st(i,c,l,t,o,f,n=null,r=null){let a=t>>>3;X0(i);let s=0,u=e=>{let x=0,M=e.length;if(s>0){let _=t-s;if(M<_){l.set(e,s),s+=M;return}l.set(e.subarray(0,_),s),O0(i,0,l,0,a),y0(i,c),x=_,s=0}for(;x+t<=M;)O0(i,0,e,x,a),y0(i,c),x+=t;x<M&&(l.set(e.subarray(x),0),s=M-x)};u(f),n!==null&&u(n),r!==null&&u(r);let d=s+8>>>3;l.fill(0,s,d<<3),l[s]=s===t-1?o|128:o,O0(i,0,l,0,d),s<t-1&&(i[(a<<1)-1]^=-2147483648),y0(i,c)}function Ft(i,c,l,t){let o=0,f=t.length;for(;o<f;){o>0&&y0(i,c);for(let n=0;n<l&&o<f;n++){let r=A0>>>n&1?-1:0,a=i[n<<1]^r,s=i[(n<<1)+1]^r;if(f-o>=8)zt(t,o,a,s),o+=8;else{let u=W(a&65535|s<<16),d=W(a>>>16|s&4294901760);for(let e=0;o<f;e++,o++)t[o]=e<4?u>>>(e<<3):d>>>(e-4<<3)}}}}var A0,Ct=E0(()=>{Rt();A0=4342146});function ue(i,c="object"){if(i===null||typeof i!="object"||Array.isArray(i)||Object.prototype.toString.call(i)!=="[object Object]")throw new TypeError(c==="object"?"expected valid options object":`"${c}" expected object, got type=${typeof i}`);return i}function lt(i,c){if(i=Q(i),c=Q(c),i.length!==c.length)return!1;let l=0;for(let t=0;t<i.length;t++)l|=i[t]^c[t];return l===0}function Dt(i){return new Uint8Array(Q(i))}function xe(i){if(Y0(i))throw new TypeError('"opts" expected object, got Uint8Array');if(ArrayBuffer.isView(i))throw new TypeError('"opts" expected object, got ArrayBuffer view');ue(i,"opts")}function de(i,c){if(vt(i,c))return i[c];if(c in i){for(let l=Object.getPrototypeOf(i);l!==null;l=Object.getPrototypeOf(l))if(vt(l,c)){if(l===Object.prototype)return;throw new TypeError(`"${c}" option must be an own property`)}}}function q0(i,c){xe(i);for(let t of Object.keys(i))if(!c.includes(t)&&i[t]!==void 0)throw new TypeError('unexpected option "'+String(t)+'"; expected one of: '+c.join(", "));let l=Object.create(null);for(let t of c){let o=de(i,t);o!==void 0&&(l[t]=o)}return Object.freeze(l)}function ut(i,c=he){let l=q0(i,c);return l.context!==void 0&&Q(l.context,void 0,"opts.context"),l}function Q0(i,c=pe){let l=q0(i,c);return l.context!==void 0&&Q(l.context,void 0,"opts.context"),l.extraEntropy!==!1&&l.extraEntropy!==void 0&&Q(l.extraEntropy,void 0,"opts.extraEntropy"),l}function h0(...i){for(let c of i)if(Array.isArray(c))for(let l of c)l.fill(0);else c&&c.fill(0)}function xt(i,c=Nt){if(Q(i,void 0,"msg"),Q(c,void 0,"ctx"),c.length>255)throw new RangeError("context should be 255 bytes or less");return it(new Uint8Array([0,c.length]),c,i)}function dt(i,c=0){if(typeof i!="function"||typeof i.create!="function")throw new TypeError('"hash" expected hash function, got type='+typeof i);Lt(i),w0(c,"requiredStrength");let l=i.oid;if(Q(l,void 0,"hash.oid"),!lt(l.subarray(0,10),ye))throw new Error('"hash.oid" is invalid: expected NIST hash');let t=be[Tt(l)];if(t!==void 0&&i.outputLen!==t)throw new Error("Pre-hash XOF output length must be "+t+" bytes for this OID, got: "+i.outputLen);let o=i.outputLen*8/2;if(c>o)throw new Error("Pre-hash security strength too low: "+o+", required: "+c)}function ht(i,c,l=Nt){if(dt(i),Q(c,void 0,"msg"),Q(l,void 0,"ctx"),l.length>255)throw new RangeError("context should be 255 bytes or less");let{outputLen:t,oid:o}=i,f=Q(i(c),t,"hash(msg)");return it(new Uint8Array([1,l.length]),l,o,f)}var d0,at,vt,he,pe,Nt,ye,be,Yt=E0(()=>{F0();d0=Q,at=Ut;vt=(i,c)=>Object.prototype.hasOwnProperty.call(i,c);he=Object.freeze(["context"]),pe=Object.freeze(["context","extraEntropy"]);Nt=Uint8Array.of();ye=Uint8Array.from([6,9,96,134,72,1,101,3,4,2]),be={"060960864801650304020b":32,"060960864801650304020c":64}});function $t(i,c){let l=q0(i,c);return l.externalMu!==void 0&&$0(l.externalMu,"opts.externalMu"),l}function g0(i,c){let{zetasS:l,zetasF:t}=mt,o=0;for(let f=128;f>=2;f>>=2){let n=f>>1,r=f<<1;for(let a=0;a<A;a+=r){let s=l[++o],u=t[o],d=o<<1,e=l[d],x=t[d],M=l[d+1],_=t[d+1];for(let B=c+a,F=c+a+n;B<F;B++){let S=B+n,H=B+f,N=H+n,Y=i[B],C=i[S],v=i[H],g=i[N],m=Math.imul(v,s)-Math.imul(v*u|0,E)|0,k=Math.imul(g,s)-Math.imul(g*u|0,E)|0,h=Y+m|0,p=Y-m|0,n0=C+k|0,t0=C-k|0,y=Math.imul(n0,e)-Math.imul(n0*x|0,E)|0,b=Math.imul(t0,M)-Math.imul(t0*_|0,E)|0;i[B]=h+y|0,i[S]=h-y|0,i[H]=p+b|0,i[N]=p-b|0}}o+=A/f}}function B0(i,c){let{zetasS:l,zetasF:t,z1fS:o,z1fF:f,fF:n}=mt;for(let d=1;d<64;d<<=2){let e=d<<1,x=d<<2;for(let M=0,_=128/d-1;M<A;M+=x,_--){let B=_<<1,F=B+1,S=l[F],H=t[F],N=l[B],Y=t[B],C=l[_],v=t[_];for(let g=c+M,m=c+M+d;g<m;g++){let k=g+d,h=g+e,p=h+d,n0=i[g],t0=i[k],y=i[h],b=i[p],S0=n0+t0|0,i0=t0-n0|0,R=Math.imul(i0,S)-Math.imul(i0*H|0,E)|0,j=y+b|0,T=b-y|0,L=Math.imul(T,N)-Math.imul(T*Y|0,E)|0;i[g]=S0+j|0;let P=j-S0|0;i[h]=Math.imul(P,C)-Math.imul(P*v|0,E)|0,i[k]=R+L|0;let O=L-R|0;i[p]=Math.imul(O,C)-Math.imul(O*v|0,E)|0}}}let r=l[3],a=t[3],s=l[2],u=t[2];for(let d=c,e=c+64;d<e;d++){let x=d+64,M=d+128,_=d+192,B=i[d],F=i[x],S=i[M],H=i[_],N=B+F|0,Y=F-B|0,C=Math.imul(Y,r)-Math.imul(Y*a|0,E)|0,v=S+H|0,g=H-S|0,m=Math.imul(g,s)-Math.imul(g*u|0,E)|0,k=N+v|0,h=v-N|0;i[d]=Math.imul(k,At)-Math.imul(k*n|0,E)|0,i[M]=Math.imul(h,o)-Math.imul(h*f|0,E)|0;let p=C+m|0,n0=m-C|0;i[x]=Math.imul(p,At)-Math.imul(p*n|0,E)|0,i[_]=Math.imul(n0,o)-Math.imul(n0*f|0,E)|0}}function pt(i,c,l,t){let{invQ:o}=mt;for(let f=0;f<A;f++){let n=c[l+f],r=t[f],a=n*r*o|0;i[f]=Math.imul(n,r)-Math.imul(a,E)|0}}function Ee(i,c,l){let t=0;for(let o=c;o<c+A;o++){let f=i[o],n=f>>31,r=(f^n)-n;t|=l-1-r>>31}return t!==0}function gt(i){return i=i+(i>>31&E)|0,i-(j0-i>>31&E)|0}function Kt(i,c,l,t,o){for(let f=0;f<A;f++){let n=l[f]+t[o+f]|0;n=n+(n>>31&E)|0,n=n+(n>>31&E)|0,n=n-(E-1-n>>31&E)|0;let r=n+4095>>U0;i[f]=r,c[f]=n-(r<<U0)}}function Vt(i,c,l){for(let t=0;t<64;t++){let o=t<<2,f=c+t*5,n=l[o],r=l[o+1],a=l[o+2],s=l[o+3];i[f]=n,i[f+1]=n>>8|r<<2,i[f+2]=r>>6|a<<4,i[f+3]=a>>4|s<<6,i[f+4]=s>>2}}function Ie(i,c,l){for(let t=0;t<64;t++){let o=t<<2,f=l+t*5,n=c[f],r=c[f+1],a=c[f+2],s=c[f+3],u=c[f+4];i[o]=n|(r&3)<<8,i[o+1]=r>>2|(a&15)<<6,i[o+2]=a>>4|(s&63)<<4,i[o+3]=s>>6|u<<2}}function _e(i,c,l){for(let t=0;t<32;t++){let o=t<<3,f=c+t*13,n=f0-l[o],r=f0-l[o+1],a=f0-l[o+2],s=f0-l[o+3],u=f0-l[o+4],d=f0-l[o+5],e=f0-l[o+6],x=f0-l[o+7];i[f]=n,i[f+1]=n>>8|r<<5,i[f+2]=r>>3,i[f+3]=r>>11|a<<2,i[f+4]=a>>6|s<<7,i[f+5]=s>>1,i[f+6]=s>>9|u<<4,i[f+7]=u>>4,i[f+8]=u>>12|d<<1,i[f+9]=d>>7|e<<6,i[f+10]=e>>2,i[f+11]=e>>10|x<<3,i[f+12]=x>>5}}function Me(i,c,l,t){for(let o=0;o<32;o++){let f=c+(o<<3),n=t+o*13,r=l[n],a=l[n+1],s=l[n+2],u=l[n+3],d=l[n+4],e=l[n+5],x=l[n+6],M=l[n+7],_=l[n+8],B=l[n+9],F=l[n+10],S=l[n+11],H=l[n+12];i[f]=f0-(r|(a&31)<<8),i[f+1]=f0-(a>>5|s<<3|(u&3)<<11),i[f+2]=f0-(u>>2|(d&127)<<6),i[f+3]=f0-(d>>7|e<<1|(x&15)<<9),i[f+4]=f0-(x>>4|M<<4|(_&1)<<12),i[f+5]=f0-(_>>1|(B&63)<<7),i[f+6]=f0-(B>>6|F<<2|(S&7)<<10),i[f+7]=f0-(S>>3|H<<5)}}function Le(i,c,l,t){for(let o=0;o<128;o++){let f=t+(o<<1),n=c+o,r=4-l[f],a=4-l[f+1];i[n]=r|a<<4}}function Be(i,c,l,t){for(let o=0;o<128;o++){let f=c+(o<<1),n=t+o,r=l[n],a=r&15,s=r>>4;if(a>8||s>8)throw new Error("malformed key s1/s2 outside of ETA range [-4, 4]");i[f]=4-a,i[f+1]=4-s}}function Te(i,c,l,t){for(let o=0;o<128;o++){let f=t+(o<<1),n=c+o*5,r=tt-l[f],a=tt-l[f+1];i[n]=r,i[n+1]=r>>8,i[n+2]=r>>16|a<<4,i[n+3]=a>>4,i[n+4]=a>>12}}function Oe(i,c,l,t){for(let o=0;o<128;o++){let f=c+(o<<1),n=t+o*5,r=l[n],a=l[n+1],s=l[n+2],u=l[n+3],d=l[n+4];i[f]=tt-(r|a<<8|(s&15)<<16),i[f+1]=tt-(s>>4|u<<4|d<<12)}}function J0(){return{s:new Int32Array(50),t:new Int32Array(50),tpl:new Int32Array(50),buf:new Uint8Array(136)}}function yt(i){h0(i.s,i.t,i.tpl,i.buf)}function I0(i,c,l,t,o){st(i.s,i.t,i.buf,136,31,c,l,t),Ft(i.s,i.t,17,o)}function W0(i,c){X0(i),O0(i,0,c,0,4),i[41]^=-2147483648}function Xt(i,c){X0(i),O0(i,0,c,0,8),i[33]^=-2147483648}function je(i,c,l,t,o,f){let{s:n,t:r}=i;n.set(c);let a=L0(l|t<<8|2031616);n[8]^=a&65535,n[9]^=a>>>16;let s=0;for(;s<A;){y0(n,r);for(let u=0;u<21&&s<A;u+=3){let d=u<<1,e=A0>>>u&1?-1:0,x=n[d]^e,M=n[d+1]^e,_=W(x&65535|M<<16),B=W(x>>>16|M&4294901760),F=A0>>>u+1&1?-1:0,S=n[d+2]^F,H=n[d+3]^F,N=W(S&65535|H<<16),Y=W(S>>>16|H&4294901760),C=A0>>>u+2&1?-1:0,v=n[d+4]^C,g=n[d+5]^C,m=W(v&65535|g<<16),k=W(v>>>16|g&4294901760),h;if(h=_&8388607,h<E&&(o[f+s++]=h),s>=A||(h=(_>>>24|B<<8)&8388607,h<E&&(o[f+s++]=h),s>=A)||(h=(B>>>16|N<<16)&8388607,h<E&&(o[f+s++]=h),s>=A)||(h=N>>>8&8388607,h<E&&(o[f+s++]=h),s>=A)||(h=Y&8388607,h<E&&(o[f+s++]=h),s>=A)||(h=(Y>>>24|m<<8)&8388607,h<E&&(o[f+s++]=h),s>=A)||(h=(m>>>16|k<<16)&8388607,h<E&&(o[f+s++]=h),s>=A))break;h=k>>>8&8388607,h<E&&(o[f+s++]=h)}}}function bt(i,c,l,t,o,f,n){let{s:r,t:a}=i;r.set(c);let s=L0(l|t<<8|2031616);r[8]^=s&65535,r[9]^=s>>>16;let u=0;for(;u<A;){y0(r,a);for(let d=0;d<21&&u<A;d+=3){let e=d<<1,x=A0>>>d&1?-1:0,M=r[e]^x,_=r[e+1]^x,B=W(M&65535|_<<16),F=W(M>>>16|_&4294901760),S=A0>>>d+1&1?-1:0,H=r[e+2]^S,N=r[e+3]^S,Y=W(H&65535|N<<16),C=W(H>>>16|N&4294901760),v=A0>>>d+2&1?-1:0,g=r[e+4]^v,m=r[e+5]^v,k=W(g&65535|m<<16),h=W(g>>>16|m&4294901760),p;if(p=B&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A||(p=(B>>>24|F<<8)&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A)||(p=(F>>>16|Y<<16)&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A)||(p=Y>>>8&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A)||(p=C&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A)||(p=(C>>>24|k<<8)&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A)||(p=(k>>>16|h<<16)&8388607,p<E&&(o[u]+=p*f[n+u],u++),u>=A))break;p=h>>>8&8388607,p<E&&(o[u]+=p*f[n+u],u++)}}}function Ue(i,c,l,t,o){let{s:f,t:n}=i;f.set(c);let r=L0(l&65535|2031616);f[16]^=r&65535,f[17]^=r>>>16;let a=0;for(;a<A;){y0(f,n);for(let s=0;s<17&&a<A;s++){let u=A0>>>s&1?-1:0,d=f[s<<1]^u,e=f[(s<<1)+1]^u,x=W(d&65535|e<<16);for(let M=0;M<8&&a<A;M++,x>>>=4){let _=x&15;_<9&&(t[o+a++]=4-_)}if(a>=A)break;x=W(d>>>16|e&4294901760);for(let M=0;M<8&&a<A;M++,x>>>=4){let _=x&15;_<9&&(t[o+a++]=4-_)}}}}function Zt(i,c,l,t){t.fill(0);let{s:o,t:f,buf:n}=i;st(o,f,n,136,31,c),Z0(n,0,o,17);let r=(n[0]|n[1]<<8|n[2]<<16|n[3]<<24)>>>0,a=(n[4]|n[5]<<8|n[6]<<16|n[7]<<24)>>>0,s=8,u=A-l;for(let d=u;d<A;d++){let e;do s>=136&&(y0(o,f),Z0(n,0,o,17),s=0),e=n[s++];while(e>d);t[d]=t[e];let x=d-u<32?r&1:a&1;d-u<32?r>>>=1:a>>>=1,t[e]=1-(x<<1)}}function Pe(i,c,l,t,o){let f=t,n=t+256,r=t+512,a=t+768,s=t+1024;for(let u=0;u<A;u++){let d=l[f+u]*o[u]+l[n+u]*o[256+u]+l[r+u]*o[512+u]+l[a+u]*o[768+u]+l[s+u]*o[1024+u];i[c+u]=d-(d*C0|0)*E|0}}function He(i,c){let l=i,{K:t,L:o,GAMMA1:f,GAMMA2:n,TAU:r,ETA:a,OMEGA:s}=l,{CRH_BYTES:u,TR_BYTES:d,C_TILDE_BYTES:e,securityLevel:x}=l,{packEta:M,unpackEta:_,expandEta:B,packZ:F,unpackZ:S,rounding:H,matRowMul:N}=c,{highBitsAndPackW1:Y,lowBitsSubCheck:C,useHintAndPackW1:v}=H,g=r*a,m=a===2?96:128,k=f===me?576:640,h=n===et?128:192,p=32+t*320,n0=64+d+(o+t)*m+t*416,t0=e+o*k+s+t,y=k-544>>>3,b=(R,j,T,L,P,O)=>{let{s:G,t:K}=R;G.set(j);let V=L0(T&65535|2031616);G[16]^=V&65535,G[17]^=V>>>16;let Z=0;for(let z=0;z<5;z++){y0(G,K);let s0=z<4?17:y;Z0(L,Z,G,s0),Z+=s0<<3}S(P,O,L,0)},S0=32,i0=Object.freeze({info:Object.freeze({type:"internal-ml-dsa"}),lengths:Object.freeze({secretKey:n0,publicKey:p,seed:32,signature:t0,signRand:S0}),keygen:R=>{let j=new Uint8Array(34),T=R===void 0;T&&(R=at(32)),d0(R,32,"seed"),j.set(R),T&&h0(R),j[32]=t,j[33]=o;let L=J0(),P=new Uint8Array(128),O=new Int32Array(o*A),G=new Int32Array(t*A),K=new Int32Array(o*A),V=new Float64Array(A),Z=new Int32Array(A),z=new Int32Array(A),s0=new Int32Array(A);try{I0(L,j,null,null,P);let e0=P.subarray(0,32),J=P.subarray(32,96),k0=P.subarray(96,128);Xt(L.tpl,J);for(let I=0;I<o;I++)B(L,L.tpl,I,O,I*A);for(let I=0;I<t;I++)B(L,L.tpl,o+I,G,I*A);K.set(O);for(let I=0;I<o;I++)g0(K,I*A);let a0=new Uint8Array(p);a0.set(e0,0);let o0=new Uint8Array(n0);o0.set(e0,0),o0.set(k0,32);let q=64+d;for(let I=0;I<o;I++,q+=m)M(o0,q,O,I*A);for(let I=0;I<t;I++,q+=m)M(o0,q,G,I*A);W0(L.tpl,e0);for(let I=0,m0=32;I<t;I++,m0+=320,q+=416){V.fill(0);for(let r0=0;r0<o;r0++)bt(L,L.tpl,r0,I,V,K,r0*A);for(let r0=0;r0<A;r0++){let $=V[r0];Z[r0]=$-($*C0|0)*E|0}B0(Z,0),Kt(s0,z,Z,G,I*A),Vt(a0,m0,s0),_e(o0,q,z)}return I0(L,a0,null,null,o0.subarray(64,64+d)),{publicKey:a0,secretKey:o0}}finally{yt(L),h0(j,P,O,G,K,Z,z,s0,V)}},getPublicKey:R=>{d0(R,n0,"secretKey");let j=R.subarray(0,32),T=J0(),L=new Int32Array(o*A),P=new Int32Array(t*A),O=new Float64Array(A),G=new Int32Array(A),K=new Int32Array(A);try{let V=64+d;for(let z=0;z<o;z++,V+=m)_(L,z*A,R,V),g0(L,z*A);for(let z=0;z<t;z++,V+=m)_(P,z*A,R,V);let Z=new Uint8Array(p);Z.set(j,0),W0(T.tpl,j);for(let z=0,s0=32;z<t;z++,s0+=320){O.fill(0);for(let e0=0;e0<o;e0++)bt(T,T.tpl,e0,z,O,L,e0*A);for(let e0=0;e0<A;e0++){let J=O[e0];G[e0]=J-(J*C0|0)*E|0}B0(G,0),Kt(K,G,G,P,z*A),Vt(Z,s0,K)}return Z}finally{yt(T),h0(L,P,G,K,O)}},sign:(R,j,T={})=>{T=Q0(T,Gt),T=$t(T,Gt);let{extraEntropy:L,externalMu:P=!1}=T;P?d0(R,u,"mu"):d0(R,void 0,"msg");let O=L===!1||L===void 0,G=L===!1?new Uint8Array(32):L===void 0?at(S0):L;d0(G,32,"extraEntropy");let K=new Int32Array(o*A),V=new Int32Array(t*A),Z=new Int32Array(t*A);try{d0(j,n0,"secretKey");let c0=64+d;for(let X=0;X<o;X++,c0+=m)_(K,X*A,j,c0),g0(K,X*A);for(let X=0;X<t;X++,c0+=m)_(V,X*A,j,c0),g0(V,X*A);for(let X=0;X<t;X++,c0+=416)Me(Z,X*A,j,c0),g0(Z,X*A)}catch(c0){throw h0(K,V,Z),O&&h0(G),c0}let z=j.subarray(0,32),s0=j.subarray(32,64),e0=j.subarray(64,64+d),J=J0(),k0=t*o*A,a0=o*A,o0=t*A,q=new Int32Array(k0+3*a0+2*o0+2*A),I=0,m0=q.subarray(I,I+=k0),r0=q.subarray(I,I+=a0),$=q.subarray(I,I+=a0),l0=q.subarray(I,I+=o0),u0=q.subarray(I,I+=A),T0=q.subarray(I,I+=a0),U=q.subarray(I,I+=A),P0=q.subarray(I,I+=o0),_0=P?R:new Uint8Array(u),H0=new Uint8Array(u),R0=new Uint8Array(k),nt=new Uint8Array(o0),v0=new Uint8Array(u+t*h),D0=new Uint8Array(e),z0=new Uint8Array(s+t),_t=f-g-1,re=n-g,Mt=n-1;try{W0(J.tpl,z);for(let c0=0;c0<t;c0++)for(let X=0;X<o;X++)je(J,J.tpl,X,c0,m0,(c0*o+X)*A);P||I0(J,e0,R,null,_0),I0(J,s0,G,_0,H0),O&&h0(G),v0.set(_0,0),Xt(J.tpl,H0);t:for(let c0=0;;){for(let D=0;D<o;D++,c0++)b(J,J.tpl,c0,R0,r0,D*A);$.set(r0);for(let D=0;D<o;D++)g0($,D*A);for(let D=0,x0=u;D<t;D++,x0+=h){let b0=D*A;N(l0,b0,m0,D*o*A,$),B0(l0,b0),Y(l0,b0,nt,v0,x0)}I0(J,v0,null,null,D0),Zt(J,D0,r,u0),g0(u0,0);for(let D=0;D<o;D++){let x0=D*A;pt(U,K,x0,u0),B0(U,0);let b0=0;for(let p0=0;p0<A;p0++){let M0=gt(U[p0])+r0[x0+p0]|0;b0|=_t-M0|_t+M0,T0[x0+p0]=M0}if(b0<0)continue t}for(let D=0;D<t;D++){let x0=D*A;if(pt(U,V,x0,u0),B0(U,0),C(P0,x0,l0,U,re))continue t}let X=0;z0.fill(0);for(let D=0;D<t;D++){let x0=D*A;pt(U,Z,x0,u0),B0(U,0);let b0=0;for(let p0=0;p0<A;p0++){let M0=gt(U[p0]);b0|=Mt-M0|Mt+M0;let rt=P0[x0+p0]+M0|0;(rt>n||rt<-n||rt===-n&&nt[x0+p0]!==0)&&(X>=s?b0=-1:z0[X++]=p0)}if(b0<0)continue t;z0[s+D]=X}let N0=new Uint8Array(t0);N0.set(D0,0);let ot=e;for(let D=0;D<o;D++,ot+=k)F(N0,ot,T0,D*A);return N0.set(z0,ot),N0}}finally{yt(J),h0(q,K,V,Z,H0,R0,nt,v0,D0,z0),O&&h0(G),P||h0(_0)}},verify:(R,j,T,L={})=>{L=$t(L,we);let{externalMu:P=!1}=L;P?d0(j,u,"mu"):d0(j,void 0,"msg"),d0(T,p,"publicKey"),d0(R,t0,"signature");let O=Dt(R),G=O.subarray(0,e),K=e+o*k,V=0;for(let $=0;$<t;$++){let l0=O[K+s+$];if(l0<V||l0>s)return!1;for(let u0=V+1;u0<l0;u0++)if(O[K+u0]<=O[K+u0-1])return!1;V=l0}for(let $=V;$<s;$++)if(O[K+$]!==0)return!1;let Z=new Int32Array(o*A);for(let $=0;$<o;$++){if(S(Z,$*A,O,e+$*k),Ee(Z,$*A,f-g))return!1;g0(Z,$*A)}let z=J0(),s0=T.subarray(0,32),e0=new Uint8Array(d);I0(z,T,null,null,e0);let J=P?j:new Uint8Array(u);P||I0(z,e0,j,null,J);let k0=new Int32Array(A);Zt(z,G,r,k0),g0(k0,0);let a0=new Uint8Array(u+t*h);a0.set(J,0);let o0=new Float64Array(A),q=new Int32Array(A),I=new Int32Array(A),m0=new Uint8Array(A);W0(z.tpl,s0);for(let $=0,l0=0,u0=u;$<t;$++,u0+=h){Ie(I,T,32+$*320);for(let U=0;U<A;U++)I[U]<<=U0;g0(I,0),o0.fill(0);for(let U=0;U<o;U++)bt(z,z.tpl,U,$,o0,Z,U*A);for(let U=0;U<A;U++){let P0=I[U],_0=k0[U],H0=Math.imul(P0,_0)-Math.imul(P0*_0*C0|0,E)|0,R0=o0[U]-H0;q[U]=R0-(R0*C0|0)*E|0}B0(q,0);let T0=O[K+s+$];for(let U=l0;U<T0;U++)m0[O[K+U]]=1;v(q,m0,a0,u0);for(let U=l0;U<T0;U++)m0[O[K+U]]=0;l0=T0}let r0=new Uint8Array(e);return I0(z,a0,null,null,r0),lt(G,r0)}});return Object.freeze({info:Object.freeze({type:"ml-dsa"}),internal:i0,securityLevel:x,keygen:i0.keygen,lengths:i0.lengths,getPublicKey:i0.getPublicKey,sign:(R,j,T={})=>{T=Q0(T);let L=xt(R,T.context),P=i0.sign(L,j,{extraEntropy:T.extraEntropy,externalMu:!1});return h0(L),P},verify:(R,j,T,L={})=>(L=ut(L),d0(R,void 0,"signature"),i0.verify(R,xt(j,L.context),T,{externalMu:!1})),prehash:R=>{dt(R,x);let j=R;return Object.freeze({info:Object.freeze({type:"hashml-dsa"}),securityLevel:x,lengths:i0.lengths,keygen:i0.keygen,getPublicKey:i0.getPublicKey,sign:(T,L,P={})=>{P=Q0(P);let O=ht(j,T,P.context),G=i0.sign(O,L,{extraEntropy:P.extraEntropy,externalMu:!1});return h0(O),G},verify:(T,L,P,O={})=>(O=ut(O),d0(T,void 0,"signature"),i0.verify(T,ht(j,L,O.context),P,{externalMu:!1}))})}})}var Gt,we,A,E,j0,Ae,ge,At,U0,f0,me,tt,qt,et,ke,mt,rn,wt,Se,C0,Qt,Jt=E0(()=>{F0();Ct();Yt();Gt=Object.freeze(["extraEntropy","externalMu"]),we=Object.freeze(["externalMu"]);A=256,E=8380417,j0=4190208,Ae=1753,ge=8347681,At=-32736,U0=13,f0=4096,me=131072,tt=524288,qt=Math.floor((E-1)/88)|0,et=Math.floor((E-1)/32)|0,ke=Object.freeze({2:Object.freeze({K:4,L:4,D:U0,GAMMA1:2**17,GAMMA2:qt,TAU:39,ETA:2,OMEGA:80}),3:Object.freeze({K:6,L:5,D:U0,GAMMA1:2**19,GAMMA2:et,TAU:49,ETA:4,OMEGA:55}),5:Object.freeze({K:8,L:7,D:U0,GAMMA1:2**19,GAMMA2:et,TAU:60,ETA:2,OMEGA:75})}),mt=(()=>{let i=new Int32Array(A);i[0]=1;for(let n=1;n<A;n++)i[n]=i[n-1]*Ae%E;let c=new Int32Array(A),l=new Float64Array(A);for(let n=0;n<A;n++){let r=0;for(let u=0,d=n;u<8;u++,d>>=1)r=r<<1|d&1;let a=i[r],s=a>j0?a-E:a;c[n]=s,l[n]=s/E}let o=i[128]*ge%E,f=o>j0?o-E:o;return{zetasS:c,zetasF:l,z1fS:f,z1fF:f/E,invQ:1/E,fF:At/E}})();rn=2*qt,wt=2*et,Se={highBitsAndPackW1(i,c,l,t,o){for(let f=0;f<A;f+=2){let n=i[c+f];n=n+(n>>31&E)|0,n=n-(E-1-n>>31&E)|0,i[c+f]=n;let r=Math.imul(n+127>>7,1025)+(1<<21)>>22&15;l[c+f]=r;let a=i[c+f+1];a=a+(a>>31&E)|0,a=a-(E-1-a>>31&E)|0,i[c+f+1]=a;let s=Math.imul(a+127>>7,1025)+(1<<21)>>22&15;l[c+f+1]=s,t[o++]=r|s<<4}},useHintAndPackW1(i,c,l,t){for(let o=0;o<A;o+=2){let f=i[o];f=f+(f>>31&E)|0,f=f-(E-1-f>>31&E)|0;let n=Math.imul(f+127>>7,1025)+(1<<21)>>22&15;if(c[o]){let s=f-Math.imul(n,wt)|0;s=s-(j0-s>>31&E)|0,n=s>0?n+1&15:n-1&15}let r=i[o+1];r=r+(r>>31&E)|0,r=r-(E-1-r>>31&E)|0;let a=Math.imul(r+127>>7,1025)+(1<<21)>>22&15;if(c[o+1]){let s=r-Math.imul(a,wt)|0;s=s-(j0-s>>31&E)|0,a=s>0?a+1&15:a-1&15}l[t++]=n|a<<4}},lowBitsSubCheck(i,c,l,t,o){let f=o-1,n=0;for(let r=0;r<A;r++){let a=l[c+r]-gt(t[r])|0;a=a+(a>>31&E)|0,a=a-(E-1-a>>31&E)|0;let s=Math.imul(a+127>>7,1025)+(1<<21)>>22&15,u=a-Math.imul(s,wt)|0;u=u-(j0-u>>31&E)|0,n|=f-u|f+u,i[c+r]=u}return n<0}},C0=1/E;Qt=He({...ke[3],CRH_BYTES:64,TR_BYTES:64,C_TILDE_BYTES:48,securityLevel:192},{packEta:Le,unpackEta:Be,expandEta:Ue,packZ:Te,unpackZ:Oe,rounding:Se,matRowMul:Pe})});function Re(i,c,l){i[c]=l,i[c+1]=l>>>8,i[c+2]=l>>>16,i[c+3]=l>>>24}function Et(i,c){let l=i[0],t=l,o=i[1],f=o,n=i[2],r=n,a=i[3],s=a,u=i[4],d=u,e,x;e=(l+c[0]|0)+(o^(n^a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[5]|0)+(f^(r|~s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[1]|0)+(o^(n^a))|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[14]|0)+(f^(r|~s))|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[2]|0)+(o^(n^a))|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[7]|0)+(f^(r|~s))|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[3]|0)+(o^(n^a))|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[0]|0)+(f^(r|~s))|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[4]|0)+(o^(n^a))|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[9]|0)+(f^(r|~s))|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[5]|0)+(o^(n^a))|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[2]|0)+(f^(r|~s))|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[6]|0)+(o^(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[11]|0)+(f^(r|~s))|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[7]|0)+(o^(n^a))|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[4]|0)+(f^(r|~s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[8]|0)+(o^(n^a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[13]|0)+(f^(r|~s))|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[9]|0)+(o^(n^a))|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[6]|0)+(f^(r|~s))|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[10]|0)+(o^(n^a))|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[15]|0)+(f^(r|~s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[11]|0)+(o^(n^a))|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[8]|0)+(f^(r|~s))|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[12]|0)+(o^(n^a))|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[1]|0)+(f^(r|~s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[13]|0)+(o^(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[10]|0)+(f^(r|~s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[14]|0)+(o^(n^a))|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[3]|0)+(f^(r|~s))|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=(l+c[15]|0)+(o^(n^a))|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1352829926|0)+c[12]|0)+(f^(r|~s))|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[7]|0)+(a^o&(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[6]|0)+(f&s|r&~s)|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[4]|0)+(a^o&(n^a))|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[11]|0)+(f&s|r&~s)|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[13]|0)+(a^o&(n^a))|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[3]|0)+(f&s|r&~s)|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[1]|0)+(a^o&(n^a))|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[7]|0)+(f&s|r&~s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[10]|0)+(a^o&(n^a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[0]|0)+(f&s|r&~s)|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[6]|0)+(a^o&(n^a))|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[13]|0)+(f&s|r&~s)|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[15]|0)+(a^o&(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[5]|0)+(f&s|r&~s)|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[3]|0)+(a^o&(n^a))|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[10]|0)+(f&s|r&~s)|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[12]|0)+(a^o&(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[14]|0)+(f&s|r&~s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[0]|0)+(a^o&(n^a))|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[15]|0)+(f&s|r&~s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[9]|0)+(a^o&(n^a))|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[8]|0)+(f&s|r&~s)|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[5]|0)+(a^o&(n^a))|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[12]|0)+(f&s|r&~s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[2]|0)+(a^o&(n^a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[4]|0)+(f&s|r&~s)|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[14]|0)+(a^o&(n^a))|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[9]|0)+(f&s|r&~s)|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[11]|0)+(a^o&(n^a))|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[1]|0)+(f&s|r&~s)|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1518500249|0)+c[8]|0)+(a^o&(n^a))|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1548603684|0)+c[2]|0)+(f&s|r&~s)|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[3]|0)+((o|~n)^a)|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[15]|0)+((f|~r)^s)|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[10]|0)+((o|~n)^a)|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[5]|0)+((f|~r)^s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[14]|0)+((o|~n)^a)|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[1]|0)+((f|~r)^s)|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[4]|0)+((o|~n)^a)|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[3]|0)+((f|~r)^s)|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[9]|0)+((o|~n)^a)|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[7]|0)+((f|~r)^s)|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[15]|0)+((o|~n)^a)|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[14]|0)+((f|~r)^s)|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[8]|0)+((o|~n)^a)|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[6]|0)+((f|~r)^s)|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[1]|0)+((o|~n)^a)|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[9]|0)+((f|~r)^s)|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[2]|0)+((o|~n)^a)|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[11]|0)+((f|~r)^s)|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[7]|0)+((o|~n)^a)|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[8]|0)+((f|~r)^s)|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[0]|0)+((o|~n)^a)|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[12]|0)+((f|~r)^s)|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[6]|0)+((o|~n)^a)|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[2]|0)+((f|~r)^s)|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[13]|0)+((o|~n)^a)|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[10]|0)+((f|~r)^s)|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[11]|0)+((o|~n)^a)|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[0]|0)+((f|~r)^s)|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[5]|0)+((o|~n)^a)|0,x=(e<<7|e>>>25)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[4]|0)+((f|~r)^s)|0,x=(e<<7|e>>>25)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+1859775393|0)+c[12]|0)+((o|~n)^a)|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+1836072691|0)+c[13]|0)+((f|~r)^s)|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[1]|0)+(o&a|n&~a)|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[8]|0)+(s^f&(r^s))|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[9]|0)+(o&a|n&~a)|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[6]|0)+(s^f&(r^s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[11]|0)+(o&a|n&~a)|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[4]|0)+(s^f&(r^s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[10]|0)+(o&a|n&~a)|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[1]|0)+(s^f&(r^s))|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[0]|0)+(o&a|n&~a)|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[3]|0)+(s^f&(r^s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[8]|0)+(o&a|n&~a)|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[11]|0)+(s^f&(r^s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[12]|0)+(o&a|n&~a)|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[15]|0)+(s^f&(r^s))|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[4]|0)+(o&a|n&~a)|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[0]|0)+(s^f&(r^s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[13]|0)+(o&a|n&~a)|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[5]|0)+(s^f&(r^s))|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[3]|0)+(o&a|n&~a)|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[12]|0)+(s^f&(r^s))|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[7]|0)+(o&a|n&~a)|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[2]|0)+(s^f&(r^s))|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[15]|0)+(o&a|n&~a)|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[13]|0)+(s^f&(r^s))|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[14]|0)+(o&a|n&~a)|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[9]|0)+(s^f&(r^s))|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[5]|0)+(o&a|n&~a)|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[7]|0)+(s^f&(r^s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[6]|0)+(o&a|n&~a)|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[10]|0)+(s^f&(r^s))|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1894007588|0)+c[2]|0)+(o&a|n&~a)|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=((t+2053994217|0)+c[14]|0)+(s^f&(r^s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[4]|0)+(o^(n|~a))|0,x=(e<<9|e>>>23)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[12]|0)+(f^(r^s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[0]|0)+(o^(n|~a))|0,x=(e<<15|e>>>17)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[15]|0)+(f^(r^s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[5]|0)+(o^(n|~a))|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[10]|0)+(f^(r^s))|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[9]|0)+(o^(n|~a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[4]|0)+(f^(r^s))|0,x=(e<<9|e>>>23)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[7]|0)+(o^(n|~a))|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[1]|0)+(f^(r^s))|0,x=(e<<12|e>>>20)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[12]|0)+(o^(n|~a))|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[5]|0)+(f^(r^s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[2]|0)+(o^(n|~a))|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[8]|0)+(f^(r^s))|0,x=(e<<14|e>>>18)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[10]|0)+(o^(n|~a))|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[7]|0)+(f^(r^s))|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[14]|0)+(o^(n|~a))|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[6]|0)+(f^(r^s))|0,x=(e<<8|e>>>24)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[1]|0)+(o^(n|~a))|0,x=(e<<12|e>>>20)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[2]|0)+(f^(r^s))|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[3]|0)+(o^(n|~a))|0,x=(e<<13|e>>>19)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[13]|0)+(f^(r^s))|0,x=(e<<6|e>>>26)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[8]|0)+(o^(n|~a))|0,x=(e<<14|e>>>18)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[14]|0)+(f^(r^s))|0,x=(e<<5|e>>>27)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[11]|0)+(o^(n|~a))|0,x=(e<<11|e>>>21)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[0]|0)+(f^(r^s))|0,x=(e<<15|e>>>17)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[6]|0)+(o^(n|~a))|0,x=(e<<8|e>>>24)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[3]|0)+(f^(r^s))|0,x=(e<<13|e>>>19)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[15]|0)+(o^(n|~a))|0,x=(e<<5|e>>>27)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[9]|0)+(f^(r^s))|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,e=((l+-1454113458|0)+c[13]|0)+(o^(n|~a))|0,x=(e<<6|e>>>26)+u|0,l=u,u=a,a=n<<10|n>>>22,n=o,o=x,e=(t+c[11]|0)+(f^(r^s))|0,x=(e<<11|e>>>21)+d|0,t=d,d=s,s=r<<10|r>>>22,r=f,f=x,x=(i[1]+n|0)+s|0,i[1]=(i[2]+a|0)+d|0,i[2]=(i[3]+u|0)+t|0,i[3]=(i[4]+l|0)+f|0,i[4]=(i[0]+o|0)+r|0,i[0]=x}function ze(i,c,l,t){let o=0;for(;o+4<=c;o+=4)l[o>>>2]=i[o]|i[o+1]<<8|i[o+2]<<16|i[o+3]<<24;let f=0,n=0;for(;o<c;o++,n+=8)f|=i[o]<<n;l[o>>>2]=f|128<<n;let r=c>55;if(l[r?30:14]=c*8,t.set(ee),Et(t,l),r){for(let s=0;s<16;s++)l[s]=l[s+16];Et(t,l)}let a=new Uint8Array(20);for(let s=0;s<5;s++)Re(a,4*s,t[s]);return a}function Fe(i,c){try{return ze(i,c,Wt,te)}finally{let l=c>55?32:16;for(let t=0;t<l;t++)Wt[t]=0;for(let t=0;t<5;t++)te[t]=0}}function ve(i){return Ot(i,119,Fe)}var kt,Wt,te,ee,It,Ce,ne,oe=E0(()=>{Ht();F0();kt=new Int32Array(new ArrayBuffer(64)),Wt=new Int32Array(32),te=new Int32Array(new ArrayBuffer(20)),ee=Int32Array.from([1732584193,4023233417,2562383102,271733878,3285377520]);It=class extends K0{S=ee.slice();constructor(){super(64,20,8,!0)}get(){return this.S}_cloneInto(c){return(c||=new this.constructor).S.set(this.S),this._cloneIntoMeta(c)}process(c,l){for(let t=0;t<16;t++,l+=4)kt[t]=c.getInt32(l,!0);Et(this.S,kt)}roundClean(){for(let c=0;c<16;c++)kt[c]=0}destroy(){this.destroyed=!0,this.buffer.fill(0);for(let c=0;c<5;c++)this.S[c]=0}},Ce=jt(()=>new It);ne=ve(Ce)});var De=ce(()=>{Jt();oe();globalThis.mlDsa65=Qt;globalThis.ripemd160=ne});De();})();

;
// core/mint.js
// Minting: sign a card, stamp the time, and check both. Runs in the browser and in Node.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  if (node) { root.VoiceAgentCards ||= require('./card.js'); if (!root.mlDsa65) require('../vendor/noble.js'); }
  const L = root.VoiceAgentCards, DSA = root.mlDsa65;
  const SPEC = 'voice-agent-card/0.1';
  // Plain letters and numbers only, so nobody can copy a name with look-alike letters from another alphabet.
  const MINTER = /^[A-Za-z][A-Za-z0-9]{2,23}$/;
  const CARD = ['name', 'line', 'prompt', 'brain', 'voice', 'voiceType', 'stt'];
  const SIGNED = ['spec', 'design', 'card', 'print', 'dna', 'root', 'parent', 'kind', 'generation', 'minter', 'key'];

  // ---- bytes
  const utf8 = (s) => new TextEncoder().encode(s);
  const hex = (b) => [...b].map((v) => v.toString(16).padStart(2, '0')).join('');
  const unhex = (s) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
  const join = (...parts) => Uint8Array.from(parts.flatMap((p) => [...p]));
  const b64 = (b) => { let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const digest = async (name, b) => new Uint8Array(await root.crypto.subtle.digest(name, b));
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

  // ---- the signed record. Field order is fixed, so everyone signs and checks the same bytes.
  const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));
  const message = (r) => utf8(SPEC + '\n' + JSON.stringify({ ...pick(r, SIGNED), card: pick(r.card, CARD) }));
  // The signature is inside the stamped value, so the time covers who signed as well as what.
  const stampedValue = (r) => digest('SHA-256', join(message(r), utf8('\n'), utf8(r.sig)));
  // The full print decides who someone is. The short ID is only for people to read: it could be matched by brute force.
  const keyPrint = async (key) => hex(await digest('SHA-256', unb64(key)));
  const keyId = async (key) => (await keyPrint(key)).slice(0, 12);
  const newSeed = () => b64(root.crypto.getRandomValues(new Uint8Array(32)));

  const clean = (c) => ({
    ...Object.fromEntries(['name', 'line', 'brain', 'voice', 'stt'].map((f) => [f, L.label(c[f])])),
    prompt: L.plain(c.prompt), voiceType: c.voiceType,
  });

  // Every reason a card cannot be minted, in words a person can act on.
  function cardProblems(c, minter) {
    const out = [], over = L.overLimit(c), found = L.findSecrets([c.prompt, c.name, c.line, minter].join('\n'));
    if (!L.words(c.prompt).length) out.push('Add a prompt.');
    if (!c.name) out.push('Give the card a name.');
    if (!c.brain || !c.voice) out.push('Choose a brain and a voice. A card is one prompt, one brain and one voice.');
    if (!Object.hasOwn(L.COLORS, c.voiceType)) out.push('Choose a voice type.');
    if (over.length) out.push(`Too long: ${over.join(', ')}.`);
    if (found.length) out.push(`Remove ${found.join(' and ')}. A minted card is public.`);
    if (!MINTER.test(L.label(minter))) out.push('The minter name needs 3 to 24 letters or numbers, starting with a letter. No spaces.');
    return out;
  }

  // Where the card sits in its family follows from the parent. Nobody gets to claim it.
  async function family(card, parent) {
    const dna = await L.dnaPrint(card.prompt);
    if (!parent) return { dna, root: dna, parent: null, kind: 'founder', generation: 1 };
    const { kind, changed } = L.relation(parent.card, card);
    if (kind !== 'child' && kind !== 'sibling') throw new Error(kind === 'same' ? 'This is the same card as its parent.' : `Only ${changed} of ${L.MIN_WORDS} changed words. A small edit is not a new card.`);
    return { dna, root: parent.root, parent: parent.print, kind, generation: parent.generation + (kind === 'child' ? 1 : 0) };
  }

  async function sign(input, { seed, minter, parent = null }) {
    const card = clean(input), problems = cardProblems(card, minter);
    if (problems.length) throw new Error(problems.join(' '));
    const { secretKey, publicKey } = DSA.keygen(unb64(seed));
    const r = { spec: SPEC, design: L.DESIGN, card, print: await L.cardPrint(card), ...(await family(card, parent)), minter: L.label(minter), key: b64(publicKey) };
    r.sig = b64(DSA.sign(message(r), secretKey));
    r.proofs = [];
    return r;
  }

  // A record is a stranger's file. Its shape and size are checked before anything else reads it,
  // so a huge or odd one is turned away at once. Never repeat its own text here: it may be written to fool the reader.
  const PRINT = /^[0-9a-f]{64}$/, SIG = 4412, KEY = 2604;
  const plainObject = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const text = (v, max) => typeof v === 'string' && v.length <= max;
  // One signature has one spelling, so nobody can pass on a second version of the same card.
  const code = (v, size) => { try { return text(v, size) && v.length === size && b64(unb64(v)) === v; } catch { return false; } };
  function shape(r) {
    if (!plainObject(r) || r.spec !== SPEC || !plainObject(r.card)) return ['This is not a Voice Agent Card record.'];
    if (Object.keys(r).some((k) => ![...SIGNED, 'sig', 'proofs'].includes(k)) || Object.keys(r.card).some((k) => !CARD.includes(k))) return ['It has extra fields that are not part of a card.'];
    if (CARD.some((f) => !text(r.card[f], L.LIMITS[f] || 24)) || !text(r.minter, 24) || !text(r.kind, 24)) return ['Its text is too long or not text.'];
    if (L.plain(r.card.prompt) !== r.card.prompt) return ['The prompt has hidden characters, so it is not in its standard form.'];
    if (![r.print, r.dna, r.root].every((p) => text(p, 64) && PRINT.test(p)) || !(r.parent === null || (text(r.parent, 64) && PRINT.test(r.parent))) || !Number.isInteger(r.generation)) return ['Its family details are wrong.'];
    if (!code(r.sig, SIG) || !code(r.key, KEY)) return ['The signature is not valid.'];
    if (!Array.isArray(r.proofs) || r.proofs.length > 8 || r.proofs.some((p) => !text(p, 20000))) return ['Its timestamps are not in the standard form.'];
    return [];
  }

  // Checks everything the record can prove by itself, plus its place under the parent.
  async function check(r, parent = null) {
    const bad = shape(r);
    if (bad.length) return bad;
    try {
      if (r.design !== L.DESIGN) bad.push('Its design version is unknown.');
      bad.push(...cardProblems(r.card, r.minter));
      if (JSON.stringify(pick(clean(r.card), CARD)) !== JSON.stringify(pick(r.card, CARD)) || L.label(r.minter) !== r.minter) bad.push('The card text is not in its standard form.');
      if (r.print !== await L.cardPrint(r.card)) bad.push('The fingerprint does not match the card.');
      if (r.parent && (!parent || parent.print !== r.parent)) bad.push('Its parent is not on the list.');
      else {
        const f = await family(r.card, r.parent ? parent : null);
        if (Object.keys(f).some((k) => f[k] !== r[k])) bad.push('Its family details are wrong.');
      }
      if (!DSA.verify(unb64(r.sig), message(r), unb64(r.key))) bad.push('The signature is not valid.');
    } catch (e) { bad.push(`It could not be checked: ${e.message}`); }
    return bad;
  }

  // ---- OpenTimestamps: the standard .ots format, https://opentimestamps.org
  const MAGIC = join([0], utf8('OpenTimestamps'), [0, 0], utf8('Proof'), unhex('00bf89e2e884e89294'));
  const PENDING = '83dfe30d2ef90c8e', BITCOIN = '0588960d73d71901';
  const CALENDARS = ['https://a.pool.opentimestamps.org', 'https://b.pool.opentimestamps.org', 'https://a.pool.eternitywall.com'];
  // A record is a stranger's file. Only ever call timestamp servers we know.
  const KNOWN = /^https:\/\/(\w+\.btc\.calendar\.opentimestamps\.org|\w+\.calendar\.eternitywall\.com)$/;
  const HASHES = { 0x02: (b) => digest('SHA-1', b), 0x03: (b) => root.ripemd160(b), 0x08: (b) => digest('SHA-256', b) };

  const varint = (n) => { const o = []; do { o.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n); return o; };
  const varbytes = (b) => join(varint(b.length), b);
  function reader(b) {
    let i = 0;
    const take = (n) => { if (i + n > b.length) throw new Error('cut short'); return b.slice(i, (i += n)); };
    const int = () => { let v = 0, m = 1, c; do { [c] = take(1); v += (c & 127) * m; m *= 128; if (m > 2 ** 49) throw new Error('number too big'); } while (c & 128); return v; };
    const blob = (max) => { const n = int(); if (n > max) throw new Error('field too big'); return take(n); };
    // A real proof has about 100 steps and one or two ends. Far bigger ones only waste time and send needless requests.
    let steps = 0, ends = 0;
    const step = (end) => { if (++steps > 1000 || (end && ++ends > 8)) throw new Error('too many steps'); };
    return { take, int, blob, step, done: () => i === b.length };
  }
  // A proof is a tree: each step changes the value, each leaf says who saw the result.
  async function readTree(r, value, depth = 0) {
    if (depth > 256) throw new Error('too deep');
    const items = [];
    for (let more = true; more;) {
      let [tag] = r.take(1);
      more = tag === 0xff;
      if (more) [tag] = r.take(1);
      r.step(tag === 0);
      if (tag === 0) {
        const kind = hex(r.take(8)), body = r.blob(8192), p = reader(body);
        items.push({ kind, body, value, ...(kind === PENDING ? { url: new TextDecoder().decode(p.blob(1000)) } : kind === BITCOIN ? { height: p.int() } : {}) });
      } else {
        const arg = tag === 0xf0 || tag === 0xf1 ? r.blob(4096) : null;
        if (!arg && !HASHES[tag]) throw new Error(`unknown step ${tag}`);
        const next = tag === 0xf0 ? join(value, arg) : tag === 0xf1 ? join(arg, value) : await HASHES[tag](value);
        if (next.length > 4096) throw new Error('value too big');
        items.push({ tag, arg, tree: await readTree(r, next, depth + 1) });
      }
    }
    return { value, items };
  }
  const writeTree = (t) => join(...t.items.map((it, i) => join(i < t.items.length - 1 ? [0xff] : [],
    it.kind ? join([0], unhex(it.kind), varbytes(it.body)) : join([it.tag], it.arg ? varbytes(it.arg) : [], writeTree(it.tree)))));
  const leaves = (t) => t.items.flatMap((it) => it.kind ? [{ it, t }] : leaves(it.tree));

  async function readOts(bytes) {
    const r = reader(bytes);
    if (!same(r.take(MAGIC.length), MAGIC) || r.int() !== 1 || r.take(1)[0] !== 8) throw new Error('not a SHA-256 .ots proof');
    const value = r.take(32), tree = await readTree(r, value);
    if (!r.done()) throw new Error('extra data');
    return { value, tree };
  }
  const writeOts = ({ value, tree }) => join(MAGIC, [1, 8], value, writeTree(tree));

  async function get(url, opts = {}) {
    const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Object.assign(new Error(`${new URL(url).host} answered ${res.status}`), { status: res.status });
    return res;
  }
  // Many cards can share one stamp, the way OpenTimestamps does it: hash them in pairs up to a single value.
  // Each card keeps its own steps to that value, so its proof stands alone.
  async function pairUp(values) {
    const steps = values.map(() => []);
    let level = values.map((value, i) => ({ value, cards: [i] }));
    while (level.length > 1) {
      const next = [];
      for (let i = 0; i < level.length; i += 2) {
        const [a, b] = [level[i], level[i + 1]];
        if (!b) { next.push(a); continue; }
        for (const c of a.cards) steps[c].push([0xf0, b.value], [0x08, null]);
        for (const c of b.cards) steps[c].push([0xf1, a.value], [0x08, null]);
        next.push({ value: await digest('SHA-256', join(a.value, b.value)), cards: [...a.cards, ...b.cards] });
      }
      level = next;
    }
    return { value: level[0].value, steps };
  }

  // Sends only a 32-byte hash. The timestamp servers never see the cards.
  const stamp = async (record) => (await stampAll([record]))[0];
  async function stampAll(records) {
    const values = await Promise.all(records.map(stampedValue)), { value, steps } = await pairUp(values);
    const got = await Promise.allSettled(CALENDARS.map(async (c) => {
      const res = await get(`${c}/digest`, { method: 'POST', body: value, headers: { Accept: 'application/vnd.opentimestamps.v1' } });
      const r = reader(new Uint8Array(await res.arrayBuffer())), tree = await readTree(r, value);
      if (!r.done()) throw new Error('extra data');
      return tree;
    }));
    const trees = got.filter((g) => g.status === 'fulfilled').map((g) => g.value);
    if (!trees.length) throw new Error('No timestamp server answered. Try again in a minute.');
    return records.map((record, i) => ({
      ...record,
      proofs: trees.map((tree) => b64(writeOts({ value: values[i], tree: steps[i].reduceRight((t, [tag, arg]) => ({ items: [{ tag, arg, tree: t }] }), tree) }))),
    }));
  }

  // Asks the timestamp servers whether Bitcoin has the stamp yet. It takes a few hours.
  const askServer = async (url) => new Uint8Array(await (await get(url)).arrayBuffer());
  async function upgrade(record, ask = askServer) {
    const proofs = await Promise.all(record.proofs.map(async (p) => {
      let o;
      try { o = await readOts(unb64(p)); } catch { return p; }
      for (const { it, t } of leaves(o.tree)) {
        if (it.kind !== PENDING || !KNOWN.test(it.url)) continue;
        try {
          const r = reader(await ask(`${it.url}/timestamp/${hex(it.value)}`));
          const more = await readTree(r, it.value);
          if (leaves(more).some((l) => l.it.kind === BITCOIN)) t.items.splice(t.items.indexOf(it), 1, ...more.items);
        } catch { /* not ready, or the server is away: keep the proof we have */ }
      }
      return b64(writeOts(o));
    }));
    return { ...record, proofs };
  }

  // If one explorer is away, the next is asked.
  const EXPLORERS = ['https://blockstream.info/api', 'https://btcscan.org/api', 'https://mempool.space/api'];
  async function explorerBlock(height) {
    let last;
    for (const base of EXPLORERS) {
      try {
        const hash = (await (await get(`${base}/block-height/${height}`)).text()).trim();
        if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error('bad block');
        return await (await get(`${base}/block/${hash}`)).json();
      } catch (e) { last = e; }
    }
    throw last;
  }
  // Returns { state: 'proven', height, time } | { state: 'waiting' } | { state: 'bad', why }.
  // It trusts the block explorer for the block itself. For full proof, check the .ots with your own Bitcoin node.
  async function time(record, block = explorerBlock) {
    const got = await stamps(record);
    let { why } = got;
    // Oldest first, so the first one that fits is the answer. A made-up block number is always newer than the real ones.
    for (const { height, value } of got.blocks.slice(0, 16)) {
      try {
        const b = await block(height);
        if (b.merkle_root === hex(value.slice().reverse())) return { state: 'proven', height, time: b.timestamp };
        why = `Bitcoin block ${height} does not contain this timestamp.`;
      } catch (e) { why = `The timestamp could not be read: ${e.message}`; break; }
    }
    return got.waiting ? { state: 'waiting' } : { state: 'bad', why };
  }
  // What a record's proofs say, read without the internet. They are not signed, so this is a claim until time() checks it.
  async function stamps(record) {
    const value = await stampedValue(record), blocks = new Map();
    let waiting = false, why = 'It has no timestamp.';
    for (const p of record.proofs || []) {
      try {
        const o = await readOts(unb64(p));
        if (!same(o.value, value)) { why = 'The timestamp belongs to a different card.'; continue; }
        for (const { it } of leaves(o.tree)) {
          if (it.kind === PENDING && KNOWN.test(it.url)) waiting = true;
          else if (it.kind === BITCOIN && it.height > 0 && it.height < 1e7) blocks.set(`${it.height} ${hex(it.value)}`, { height: it.height, value: it.value });
          else why = 'It names a timestamp server that is not known.';
        }
      } catch (e) { why = `The timestamp could not be read: ${e.message}`; }
    }
    return { waiting, why, blocks: [...blocks.values()].sort((a, b) => a.height - b.height) };
  }

  const api = { SPEC, clean, cardProblems, newSeed, keyPrint, keyId, sign, shape, check, stamps, stamp, stampAll, askServer, upgrade, time, stampedValue, message, readOts, writeOts, leaves, KNOWN, explorerBlock, b64, unb64, hex };
  root.CardMint = api;
  if (node) module.exports = api;
})(globalThis);

;
// data/minted.js
// Built by list.js from minted/*.json. Do not edit.
globalThis.MINTED = [{"spec":"voice-agent-card/0.1","design":1,"print":"28d80566e746679f64c3a8f28b01191e886494a6b4ace9db814ffe7b38224aca","dna":"d41f460b4f2f463afe29b01a1a6ed6419ac8107f939862bdcebf9c3c2b17400b","root":"d41f460b4f2f463afe29b01a1a6ed6419ac8107f939862bdcebf9c3c2b17400b","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Robin, Flight Rebooking","line":"Flight changed? Let's get you moving.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Eden Clear Advisor","stt":"","voiceType":"blend"},"file":"000001-28d80566e746.json","seal":"98f6ae226589c92789e82550846fc3b5edd676a6524bd6535d513e32952cd71d"},{"spec":"voice-agent-card/0.1","design":1,"print":"a5c7aad4a782ee82d59964775e9a3ea38c3c3e0dafc21714ecdc6a1caa7db742","dna":"55c0b2386aecadf115f55ef8e492a8ded4d01ee738a7c3012c79c00c15b6909d","root":"55c0b2386aecadf115f55ef8e492a8ded4d01ee738a7c3012c79c00c15b6909d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Priya, Clinic Reception","line":"सही डॉक्टर, सही समय।","brain":"claude-haiku-5-5","voice":"sonic-3.6 Esha Calm Guide","stt":"","voiceType":"soft"},"file":"000002-a5c7aad4a782.json","seal":"5abccaaf9a7ee0e22cc37d65b22ce7c4e2d850e4bcc4e3d220536be9a7fd78d2"},{"spec":"voice-agent-card/0.1","design":1,"print":"660a99261f3364edaf401f93b8e81e85026898c546192da1900939007ddeb37e","dna":"1e0e86ceb7e411128a7df1b13de7496aa2d035b5dbbd3a4c463eb8e72a66639c","root":"1e0e86ceb7e411128a7df1b13de7496aa2d035b5dbbd3a4c463eb8e72a66639c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Emma, Refill Requests","line":"Your repeat prescription, sorted.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Cora","stt":"","voiceType":"neutral"},"file":"000003-660a99261f33.json","seal":"e5f5a4709a9539fd9706d7e781bd726a3346f7755ea122ccc851b99def8369d2"},{"spec":"voice-agent-card/0.1","design":1,"print":"7fcde630280018d27f387001d5750f0bd0f2618a05a77b28997a93ea37be62f0","dna":"ce86819674aff44ea8b9ce8b2c0885e8f1ffd42ae5e56f2db6302f78de21d97c","root":"ce86819674aff44ea8b9ce8b2c0885e8f1ffd42ae5e56f2db6302f78de21d97c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Jihoon, Checkup Reminder","line":"올해 건강검진, 잊지 않게.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Jaewon Steady Advisor","stt":"","voiceType":"soft"},"file":"000004-7fcde6302800.json","seal":"79b95ddea9763ba3ae34baeb61cc3cd397d9723e4c19c088741d7e3e577be852"},{"spec":"voice-agent-card/0.1","design":1,"print":"7640f3b63ef398b5d67019d14c81924d8a12e9b7a504952cbc7862bca1bcfd48","dna":"7f3f8831ec54f6bbdfb0342a3439c77294b6c44606b067626e5822a0c7b72020","root":"7f3f8831ec54f6bbdfb0342a3439c77294b6c44606b067626e5822a0c7b72020","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Mei, Registration Guide","line":"挂什么科,我来帮您理清。","brain":"claude-haiku-5-5","voice":"sonic-3.6 Hua Sunny Support","stt":"","voiceType":"bright"},"file":"000005-7640f3b63ef3.json","seal":"a948792ea8560174bcd0709e7bab1d2d712b8cd4cb0a8da3b6e3f65d9879a0e5"},{"spec":"voice-agent-card/0.1","design":1,"print":"6f4a0a2fc9327ee8b9965abc1a1c82db129801c05ac6be5fd8843b1cd406e1c2","dna":"dd9c289809cc2115fecaf304c6c38de56e46b387472b56101975eda2312c19c0","root":"dd9c289809cc2115fecaf304c6c38de56e46b387472b56101975eda2312c19c0","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Mateo, Vaccine Invites","line":"Su vacuna, cerca y a su hora.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Darian","stt":"","voiceType":"soft"},"file":"000006-6f4a0a2fc932.json","seal":"3756c61ce696b3d7a3111359600cbd2618f8cd58edc3d70f1e438b3d9558f843"},{"spec":"voice-agent-card/0.1","design":1,"print":"861a507a3addf79d6e38a85c17e6701154c81e68041c79dd097b1c8819f02b2a","dna":"6e8ff20419bb026f8496c15b7d02d0bfaaf13fb9170c12bf914520dca0fb942c","root":"6e8ff20419bb026f8496c15b7d02d0bfaaf13fb9170c12bf914520dca0fb942c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Mariam, Pre-Surgery Call","line":"نجهّزك خطوة بخطوة.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Fatima Graceful Guide","stt":"","voiceType":"soft"},"file":"000007-861a507a3add.json","seal":"397100dee5473c6f232c5afb8e62f90cd7b82134659f244129edfa3401d9e561"},{"spec":"voice-agent-card/0.1","design":1,"print":"5269d425307bd09dc0c110d3f4cd3594d49ffae868b938e4da31d6fa5ddf2cff","dna":"57311634d266b0630c3dec644720095ab7fabf4485f76ed356ea9c29e75a6cac","root":"57311634d266b0630c3dec644720095ab7fabf4485f76ed356ea9c29e75a6cac","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Théo, Discharge Check","line":"Comment se passe le retour à la maison ?","brain":"claude-haiku-5-5","voice":"sonic-3.6 Younes Clear Helper","stt":"","voiceType":"soft"},"file":"000008-5269d425307b.json","seal":"16bf8d7919e0086bd6ffaf142fa0bf9dae571139308cc2e305c6fa26e3bfd491"},{"spec":"voice-agent-card/0.1","design":1,"print":"2e2e0755ffe7492038ea4fa4dc8194a03f191c3a5862d0cf4673603c9c9dcb51","dna":"ea65d4eb00cde47a72a00119336164d98a254fb85c3ff8b4c16eb9668b1f46a4","root":"ea65d4eb00cde47a72a00119336164d98a254fb85c3ff8b4c16eb9668b1f46a4","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Gabriel, Dental Recall","line":"Seu sorriso está em dia?","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000009-2e2e0755ffe7.json","seal":"72a745abc2703346a4318de94989532da58245b8a7f591cd7298a8a357025c70"},{"spec":"voice-agent-card/0.1","design":1,"print":"db8e3e14cbc7f3e30833935879ddc0a5722cc90398a13eefea05cd340b71f1d2","dna":"66a572133d10fb7f602af140541dc1752de63b689e1ef34121167d0bf1114ef8","root":"66a572133d10fb7f602af140541dc1752de63b689e1ef34121167d0bf1114ef8","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Elena, Results Ready","line":"Анализы готовы. Подскажу, как получить.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Natalia","stt":"","voiceType":"neutral"},"file":"000010-db8e3e14cbc7.json","seal":"13fc888f61339e140dc0ddadc938ed383166dc60aa7b4e15d6dece64c9998bf0"},{"spec":"voice-agent-card/0.1","design":1,"print":"6414e522daf18903e6b6913c6c3bc37d9c534b959fa13f5ff825087824e83764","dna":"1d3f2622d89a0fc64e6c101c78724d45eeffc3fd9290bac54336362105f2ee79","root":"1d3f2622d89a0fc64e6c101c78724d45eeffc3fd9290bac54336362105f2ee79","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Bayu, Patient Intake","line":"Daftar dulu, antre lebih singkat.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Caleb","stt":"","voiceType":"neutral"},"file":"000011-6414e522daf1.json","seal":"a9d3c7117ca5d4e23d68fbdcec9aedbadbbf1241b6e0e1d58eb1b2630a94486c"},{"spec":"voice-agent-card/0.1","design":1,"print":"5b67011024f232f10b97683f6032fd191372344bf7dd6a9dce0c255116fe5d8b","dna":"dafd100c01a3007d0978f934a3521f026894dd4d32b440288404c36cf5c0f40a","root":"dafd100c01a3007d0978f934a3521f026894dd4d32b440288404c36cf5c0f40a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Jonas, Home Care Desk","line":"Der Pflegebesuch kommt. Wir klären das.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Jonas","stt":"","voiceType":"soft"},"file":"000012-5b67011024f2.json","seal":"233c68d76f47c027fa2298384070de27a1cadca3cd1a2c9ca741c9ab55fb4f37"},{"spec":"voice-agent-card/0.1","design":1,"print":"43ead86735aacc8c571462de8c4c8b12c5eee3e508b1b8a188a0d685a814f22f","dna":"fd308446d615e4e782824d1806662a2b93ee7536f963b4b464582690900ab585","root":"fd308446d615e4e782824d1806662a2b93ee7536f963b4b464582690900ab585","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yuki, Wellbeing Calls","line":"お変わりありませんか。","brain":"claude-haiku-5-5","voice":"sonic-3.6 Aiko Calming Voice","stt":"","voiceType":"soft"},"file":"000013-43ead86735aa.json","seal":"b5493576ac02a76456c6b5173bb4b49fc6be1a484e2321e45f2ce0bc171aad79"},{"spec":"voice-agent-card/0.1","design":1,"print":"4358e4daa4da88758eb66bf33f1d77b24b62fe03f88eecdac4acd442d3179b0a","dna":"79b21e51d137a9a60a1e6935b7fcb00f653c937c3275652f2c38d5793a575f62","root":"79b21e51d137a9a60a1e6935b7fcb00f653c937c3275652f2c38d5793a575f62","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Arjun, EMI Reminder","line":"तारीख़ से पहले, आराम से।","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Caleb","stt":"","voiceType":"neutral"},"file":"000014-4358e4daa4da.json","seal":"4dc8a90298909ada80c96549922cfb5b71445c6484d847b20f3b837c288a7de5"},{"spec":"voice-agent-card/0.1","design":1,"print":"efa906f441dd02ea48b0ca05485c3b8bff9d22f194381a79a374b0f942e519fd","dna":"62603c5b192242ce70849cd8db6e3a3938bb49ea6481812c967efeaf7a3b8fc5","root":"62603c5b192242ce70849cd8db6e3a3938bb49ea6481812c967efeaf7a3b8fc5","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sarah, Fraud Alerts","line":"Was this you? Let's check.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Alicia","stt":"","voiceType":"neutral"},"file":"000015-efa906f441dd.json","seal":"69d03f0731c287f54a51157dce6255370ef79fa438ea4f4acc6d943795945c46"},{"spec":"voice-agent-card/0.1","design":1,"print":"0a3a52e8934238d537c76c665c3611f18cec656bbb6bf92e892a5755ddd24e68","dna":"fba0263e4abfc8d558342bd9ec2ab47bd46022a47624f35931384e121bb3c718","root":"fba0263e4abfc8d558342bd9ec2ab47bd46022a47624f35931384e121bb3c718","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Minho, Lost Card Desk","line":"카드부터 바로 막겠습니다.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Caleb","stt":"","voiceType":"neutral"},"file":"000016-0a3a52e89342.json","seal":"3004a8701e14340a9706172c55ab178c0cfd6e3652d3cc143f72b0f660131be5"},{"spec":"voice-agent-card/0.1","design":1,"print":"0adda4f373b294205a0061e808585d8c4462a57551e836ee3138601b5abc6b13","dna":"37a96d3499f4e5cec62a2293ca005c349b5f602508095a07c115a31bcded2fad","root":"37a96d3499f4e5cec62a2293ca005c349b5f602508095a07c115a31bcded2fad","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yan, Merchant Setup","line":"收款开通,一步一步来。","brain":"claude-haiku-5-5","voice":"cmn-CN-Chirp3-HD-Laomedeia","stt":"","voiceType":"bright"},"file":"000017-0adda4f373b2.json","seal":"bcc042304f27ba6447a4e6b0a862899bb22fe93350cb3d88f3d4451c3bf6bc1c"},{"spec":"voice-agent-card/0.1","design":1,"print":"e14e098e594054a268e8731f0a1d7b3dd17c7e8ec94415a1012b309d2742cd75","dna":"c01c964a03b1fa2ce72ebfdddf730aba0a5610320116bcd4d1bf69c8e7b085a6","root":"c01c964a03b1fa2ce72ebfdddf730aba0a5610320116bcd4d1bf69c8e7b085a6","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Isabel, Loan Pre-check","line":"Sepa si encaja antes de solicitar.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Nuria Trusted Advisor","stt":"","voiceType":"neutral"},"file":"000018-e14e098e5940.json","seal":"cbb5ed1f9a937aac7fc9740634a59e2ef9e161af8b889374381e68ad69fbfd81"},{"spec":"voice-agent-card/0.1","design":1,"print":"1a826660598b3768289e281bbd890d0f4e7a10d832cfefebe8121ac45cccb82b","dna":"5aae7ca3c554043567fa6e1cbb6bdcd838966a78312c07e0c4fcc5f451780416","root":"5aae7ca3c554043567fa6e1cbb6bdcd838966a78312c07e0c4fcc5f451780416","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Omar, KYC Documents","line":"مستند واحد ويكتمل طلبك.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Khaled","stt":"","voiceType":"neutral"},"file":"000019-1a826660598b.json","seal":"cc2f7a1e481f617287f040cb5e952df2809e61c29b030bd0cba471c85661b5cf"},{"spec":"voice-agent-card/0.1","design":1,"print":"e9519e34923735945f3b8efa5d0d7d2698a04cc209eeabdc9c22f6f874ea7f7a","dna":"41103d69fd3dc48dcd0f1250c32ef340f650ff1206050e2ac003d617f4d9cb1e","root":"41103d69fd3dc48dcd0f1250c32ef340f650ff1206050e2ac003d617f4d9cb1e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Élodie, Mortgage Review","line":"Votre taux change. Parlons-en à temps.","brain":"claude-haiku-5-5","voice":"fr-FR-Chirp3-HD-Gacrux","stt":"","voiceType":"deep"},"file":"000020-e9519e349237.json","seal":"38f2d0e23215cfdcdd1f0837f7352a49953916990eaa13949577ce936845fc48"},{"spec":"voice-agent-card/0.1","design":1,"print":"5f7fe12e468cfb01dd976f0d2b0b8982b659e0f6fff2f7817c589e16aede5d56","dna":"19c1841fbf5c3560208840ddaaccc6905bce924367b4b3723e50857ec738df5f","root":"19c1841fbf5c3560208840ddaaccc6905bce924367b4b3723e50857ec738df5f","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Bruno, Payment Plans","line":"Vamos achar uma parcela que caiba.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Felipe Warm Assistant","stt":"","voiceType":"soft"},"file":"000021-5f7fe12e468c.json","seal":"1a5d9dccf9fbfefc6aca61b676efb06e7f55ca14f6513087ec50084f2f63e68f"},{"spec":"voice-agent-card/0.1","design":1,"print":"313be9f6bf09c6e90ee5859d584d8072bf9ac69b2d9199ff547b725d0cf04ec2","dna":"8b2b0ab4327b0362e1e2d1b3a57ff81f2ac0cd936c1c8ccee2b58bbc6b732a62","root":"8b2b0ab4327b0362e1e2d1b3a57ff81f2ac0cd936c1c8ccee2b58bbc6b732a62","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Svetlana, Branch Booking","line":"Придёте к своему времени, без очереди.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Daria","stt":"","voiceType":"neutral"},"file":"000022-313be9f6bf09.json","seal":"04b1685c085dcc3ca588db091ecb67dd386ee7fa723a2b8c402b75efc67a8a6e"},{"spec":"voice-agent-card/0.1","design":1,"print":"0d9637e41ae6b08cfb2cca2b00906d2cc2d4aba8ce8c8642d2908e72ce89ee3e","dna":"7de16bdb7ed0a1b42bea9ff1a6211154096ca9942f52976e9159f2954043742d","root":"7de16bdb7ed0a1b42bea9ff1a6211154096ca9942f52976e9159f2954043742d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Rizky, E-Wallet Support","line":"Saldo aman, masalah dilacak.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000023-0d9637e41ae6.json","seal":"8e2480f9a0b7840b10a182f6c5b39b4d408d537a34b125e4f0e16fc0a693246b"},{"spec":"voice-agent-card/0.1","design":1,"print":"8b984ba95e4c3022ee9d74817ca65cde345ee1deba672edecc13a3c182b2c59e","dna":"8d65e69ad6c9811298c761882f4e173c300b0cbc1ef1e9a83e088e7646e09d6a","root":"8d65e69ad6c9811298c761882f4e173c300b0cbc1ef1e9a83e088e7646e09d6a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Miriam, Invoice Chaser","line":"Freundlich erinnert, sauber geklärt.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Sibylle","stt":"","voiceType":"neutral"},"file":"000024-8b984ba95e4c.json","seal":"d240b346d7b07e6cbcd1c7af3fc677061fa6398c122e7b9734f987bc46d18f66"},{"spec":"voice-agent-card/0.1","design":1,"print":"8e6e97bfa84ddf6d08a1fc0473fa8c7fc87830a7a098c544af071f82674a2c3a","dna":"02c57b87f9f83cd9be005c07e36fd03b884ec61ad729e7a93c7bfae06f91daeb","root":"02c57b87f9f83cd9be005c07e36fd03b884ec61ad729e7a93c7bfae06f91daeb","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Haruto, Transfer Support","line":"お振込の状況、確認いたします。","brain":"claude-haiku-5-5","voice":"sonic-3.6 Kaito Polite Advisor","stt":"","voiceType":"neutral"},"file":"000025-8e6e97bfa84d.json","seal":"b9964bb2b47e3e5b5dd8344f751ffc91e8a810e50982c99c5f8fded721f02777"},{"spec":"voice-agent-card/0.1","design":1,"print":"92f54e5013f988acb8a96ffada33106577a07f332c0960432448892a70726616","dna":"d395cc967e5c67161b879cf31e0d6324bfb3355f567b979d0b378457e07bcabb","root":"d395cc967e5c67161b879cf31e0d6324bfb3355f567b979d0b378457e07bcabb","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Kavita, Policy Renewal","line":"पॉलिसी चालू, चिंता बंद।","brain":"claude-haiku-5-5","voice":"sonic-3.6 Swati","stt":"","voiceType":"bright"},"file":"000026-92f54e5013f9.json","seal":"6d262510d0bdb27c69bccce8d9a8e8c9645d70cc8a178bf1250eb9f167e0e56b"},{"spec":"voice-agent-card/0.1","design":1,"print":"a57b8756476ebd18867f594a93f872be9659445c87065fc808bfd39d13f7b678","dna":"a426da6748192a90642d88bcfd33c46538fef5e5a0c523b6304b9dc242adaf32","root":"a426da6748192a90642d88bcfd33c46538fef5e5a0c523b6304b9dc242adaf32","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ben, Claim Intake","line":"Tell me what happened. I'll log it.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Ewan Care Line","stt":"","voiceType":"soft"},"file":"000027-a57b8756476e.json","seal":"cec2b587bbf5386b1964035e1a5d520dc9ab71aba8fc40e3e9f4768ce035ff50"},{"spec":"voice-agent-card/0.1","design":1,"print":"01c762e7565356a701d50824e851d01330b7b0e6db1cd27176ba21abda42d0f8","dna":"a0f1fd2942711ed3767dc0df0fa5022a528d31f583a24d748da1be1bbdf843bd","root":"a0f1fd2942711ed3767dc0df0fa5022a528d31f583a24d748da1be1bbdf843bd","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Dongmin, Claim Documents","line":"빠진 서류만 콕 집어 드릴게요.","brain":"claude-haiku-5-5","voice":"ko-KR-Chirp3-HD-Charon","stt":"","voiceType":"neutral"},"file":"000028-01c762e75653.json","seal":"508e76eceed7fe14535414ae1f1b93398f2cf2a085096c6ee9592be6dbe18e17"},{"spec":"voice-agent-card/0.1","design":1,"print":"4dc4b70783be86dc1fbfd4683ed373b84a3fd552936de802cbda39b449b5bf51","dna":"9e4ca5b076f2ecea0a81232d9c8dc45ef6906b561b9889c547cec0a3c8b514e3","root":"9e4ca5b076f2ecea0a81232d9c8dc45ef6906b561b9889c547cec0a3c8b514e3","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Jing, Motor Quotes","line":"车险怎么选,先问三件事。","brain":"claude-haiku-5-5","voice":"sonic-3.6 Mei","stt":"","voiceType":"bright"},"file":"000029-4dc4b70783be.json","seal":"db74c63468f5c237f9d94444aa5afeffa9e26f6c5cef9c1cac29c4e44d106aea"},{"spec":"voice-agent-card/0.1","design":1,"print":"2a40f3a0f429d030188603bfd015dd00cde675f9853cd3b5abf3f4974b0bde5a","dna":"53a38594af7e25e1e90ffc9b2d86c3a0744982821a4ec6df74ff4d698c78a20f","root":"53a38594af7e25e1e90ffc9b2d86c3a0744982821a4ec6df74ff4d698c78a20f","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Marta, Claim Status","line":"Le digo en qué punto está su caso.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Alicia","stt":"","voiceType":"soft"},"file":"000030-2a40f3a0f429.json","seal":"28f2197713200cba36c2078bb0b4b9896a20cd4a45b68402e68274ee8467981f"},{"spec":"voice-agent-card/0.1","design":1,"print":"19fcbccd55273fe92f4cb86ad2e9d2df116755848a0d825c4a78d11627d9587c","dna":"d555de678bec0568270b1886d55bb1255cc55ca4354afa87dd5153ac4d1bcc98","root":"d555de678bec0568270b1886d55bb1255cc55ca4354afa87dd5153ac4d1bcc98","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ali, Medical Approvals","line":"أتابع موافقتك وأخبرك بالخطوة التالية.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000031-19fcbccd5527.json","seal":"347d48bac2e4fe92876d44caf9eccca52d3168f9e62fe2a3bea3beac598e8b99"},{"spec":"voice-agent-card/0.1","design":1,"print":"9df24e04f1fb629f7a59262c4c80d5605f300e7e2a68a66256347497fe478812","dna":"18e6d578189ada9138c4cae55f2d082c09001c24233b4cfcb965ff9df6674479","root":"18e6d578189ada9138c4cae55f2d082c09001c24233b4cfcb965ff9df6674479","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sophie, Policy Changes","line":"Votre vie change, votre contrat aussi.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Lise Service Concierge","stt":"","voiceType":"neutral"},"file":"000032-9df24e04f1fb.json","seal":"f0e531d67d00264c981ac530b62871ada1fc2ecce4b9d88c101bbddbf74baf60"},{"spec":"voice-agent-card/0.1","design":1,"print":"6c4945d1469266c0bc7e3d2f6102ac7d707bdce7794d147b11dfb230c18809c2","dna":"a6ab8b8f3c23a0327bd3b8614e33bb8f4eee427ea8d9c1e78143f42826026d5e","root":"a6ab8b8f3c23a0327bd3b8614e33bb8f4eee427ea8d9c1e78143f42826026d5e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"André, Welcome Call","line":"Seu seguro explicado, sem letra miúda.","brain":"claude-haiku-5-5","voice":"pt-BR-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000033-6c4945d14692.json","seal":"1b123ef0a92d9e05828e067a19eae6643b98a86ca9bc84f7b265224c9d1f929e"},{"spec":"voice-agent-card/0.1","design":1,"print":"ca7b9c7b61ff8ac2c341875ed73c8c7f13cef10e05df6dae14313f69aeffbe75","dna":"979fd067537bb121e4ed3543de9743325a4b40f058be6e841bdfb0f8f6c2b72d","root":"979fd067537bb121e4ed3543de9743325a4b40f058be6e841bdfb0f8f6c2b72d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Olga, Travel Cover","line":"Куда едете? Подберём защиту.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000034-ca7b9c7b61ff.json","seal":"08cbf24c58066f10895ca182a1b32b35bf4b66260790877e85c4689261fca148"},{"spec":"voice-agent-card/0.1","design":1,"print":"a0b9804ee99e77c26f0c92f4f11bce317d7bcef36b34ca0263137ee83a48398a","dna":"01e09d6cdb63bb48238d551beeb4de570550795df2e03101aad9570761800704","root":"01e09d6cdb63bb48238d551beeb4de570550795df2e03101aad9570761800704","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Hadi, Lapsed Policies","line":"Polis berhenti? Masih bisa dibicarakan.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Galang","stt":"","voiceType":"soft"},"file":"000035-a0b9804ee99e.json","seal":"736d5f360978f25a02d1560ffa01a81747634149014f2b7b20e774e0a6b402e1"},{"spec":"voice-agent-card/0.1","design":1,"print":"31adf604562353bec1ada596f249eaf0eaf825c2d425012d0a7d9e7e1c1b4ec7","dna":"20ac85649fd059bf54da3c11d1e4ad8cff8e2933a5419ffb4aeba8d5cb65c110","root":"20ac85649fd059bf54da3c11d1e4ad8cff8e2933a5419ffb4aeba8d5cb65c110","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sabine, Damage Visits","line":"Ein Termin, ein Gutachter, klare Schritte.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Alicia","stt":"","voiceType":"neutral"},"file":"000036-31adf6045623.json","seal":"9c3eacfde518ed9d8519ad0090ed5d0d3201e50a864f42badd8f44aa84793cf6"},{"spec":"voice-agent-card/0.1","design":1,"print":"87ca3214069ab4c6df05ce3250d0eb9bf15b4d1f0ca7be35e0f02186e1bad6de","dna":"b5f10df168909c8cb6a1fccfad40fd37f5942ef6eff1fa8ff471014b3421792d","root":"b5f10df168909c8cb6a1fccfad40fd37f5942ef6eff1fa8ff471014b3421792d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Kaito, Disaster Claims","line":"まず、ご無事ですか。","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Darian","stt":"","voiceType":"soft"},"file":"000037-87ca3214069a.json","seal":"82d6d6541a2691c9b305e4ee978dd7039e8858a42c1a12b7306bd25bff533efa"},{"spec":"voice-agent-card/0.1","design":1,"print":"73e431fccd390ad717fabc434df5e03a878a35701319e58afb4b5950c201d129","dna":"f18af898bc303ffda82a1b0939ba1674b05d6224beb1011f7de10f1f70944233","root":"f18af898bc303ffda82a1b0939ba1674b05d6224beb1011f7de10f1f70944233","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Pooja, Site Visits","line":"घर देखिए, फिर फ़ैसला कीजिए।","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000038-73e431fccd39.json","seal":"915f7e1480af11334e10ca49da5665fcad0a1e606827a9c1ce56a69d8227f489"},{"spec":"voice-agent-card/0.1","design":1,"print":"246dca0add157ae2d817d66ca56d73532fb8618e2135612903df2a6ad1fb6457","dna":"37183753e27064bedc98a6b4f5b14da7cf41f0a05de1187ca74b3a4c701f7e8b","root":"37183753e27064bedc98a6b4f5b14da7cf41f0a05de1187ca74b3a4c701f7e8b","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Tom, Repair Requests","line":"Tell me what's broken. I'll get it moving.","brain":"gemma-4-31b-it","voice":"en-GB-Chirp3-HD-Iapetus","stt":"","voiceType":"neutral"},"file":"000039-246dca0add15.json","seal":"276f786af55f8b094e8c30834e0eef0a0f742a2147d47ab89a97d716297b8830"},{"spec":"voice-agent-card/0.1","design":1,"print":"cbb8933a3d1417c8c8099a381db017747a286ac11a8faaae08615fc341dd808d","dna":"3751407ffc6cd698392af07a988e366c4378994d0bcf7c9c02bf0ccc927d191d","root":"3751407ffc6cd698392af07a988e366c4378994d0bcf7c9c02bf0ccc927d191d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Nayoung, Home Viewings","line":"보고 싶은 집, 바로 잡아 드려요.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Soyeon","stt":"","voiceType":"bright"},"file":"000040-cbb8933a3d14.json","seal":"37921ba4c598e2954c59ad461cc2b056cd36e59e2d55a3b7fd99f1ff3ba90728"},{"spec":"voice-agent-card/0.1","design":1,"print":"fda0bdc12cd1097a02de48220ed65fe15e2331be5dcae3cffd896f71e2cf34e0","dna":"b34214250fb55cd03d14a87d13d6ca6fe4c59ac3a822a990daeeb5a3cf93ec6e","root":"b34214250fb55cd03d14a87d13d6ca6fe4c59ac3a822a990daeeb5a3cf93ec6e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Lei, Buyer Qualifier","line":"先弄清需求,再推荐房子。","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000041-fda0bdc12cd1.json","seal":"695ddf4cba1b939a1e70b1dcec69fde9c842e07752ac1b0c57c8f9c03ed8d394"},{"spec":"voice-agent-card/0.1","design":1,"print":"5cfe23c2229e37b4a67423bdf51d77b7b09f297ebdd0de9ddfb1e2f034950037","dna":"3f73076c83f2f2711a4582baef505e93fcae8120707c9d35ebc0d2ea737390e1","root":"3f73076c83f2f2711a4582baef505e93fcae8120707c9d35ebc0d2ea737390e1","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Rosa, Rental Enquiries","line":"Dígame qué busca y vemos si encaja.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Elara","stt":"","voiceType":"neutral"},"file":"000042-5cfe23c2229e.json","seal":"833266999b7b0097bf9286dbfe65d02fcfea340a584372cf1b0dc1d7eca25469"},{"spec":"voice-agent-card/0.1","design":1,"print":"00c596d6fe1573ded0934ded728afdd2ae7a253dcb59c50a2e575db4c5ab7f6a","dna":"75e6536161f780fd148d867f3fc61ea55f50533ac15152055622070bacc7c4f7","root":"75e6536161f780fd148d867f3fc61ea55f50533ac15152055622070bacc7c4f7","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Layla, New Home Sales","line":"أسئلة واضحة قبل أي حجز.","brain":"deepseek-v4.1-flash-1214","voice":"ar-XA-Chirp3-HD-Gacrux","stt":"","voiceType":"deep"},"file":"000043-00c596d6fe15.json","seal":"635f43c1f13abf407be9d5a4010203d2836f43fcca167be6a54d1c518f5b0dda"},{"spec":"voice-agent-card/0.1","design":1,"print":"55de2868cee53b235079035a01dc360ceef9526c1136652610c3e10dc1321d88","dna":"293fb8bf46b15f0d1dff642c3ab74e7cba5a54a4c1352aec09d79cd0e095e318","root":"293fb8bf46b15f0d1dff642c3ab74e7cba5a54a4c1352aec09d79cd0e095e318","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Antoine, Home Valuation","line":"Combien vaut votre bien ? On vient voir.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Caleb","stt":"","voiceType":"neutral"},"file":"000044-55de2868cee5.json","seal":"55f85ab97df3b4e41b39296ef0deecbda3b13ca6cebaf5ea0b2f0a7e374a9a8a"},{"spec":"voice-agent-card/0.1","design":1,"print":"aa44a7d67d3882cfc61b44b850d08f2e84fb081385d00d2c0d6ddf9268e490ee","dna":"c89d8e73e3312bd89083b5ae55c8d185904e3ba0e2a14498fd4683ab442d24ce","root":"c89d8e73e3312bd89083b5ae55c8d185904e3ba0e2a14498fd4683ab442d24ce","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Rafael, Lease Renewal","line":"Ficar ou mudar? Vamos planejar cedo.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000045-aa44a7d67d38.json","seal":"a8fc1c61690118af72bd998d5ee31779f05275c4102d684d96b6cf786964dbb6"},{"spec":"voice-agent-card/0.1","design":1,"print":"bc87b79cbd9243f68275958890f2492739e57874611e5ec974a1727e86e60fcd","dna":"1a8657dfd0fc5961742953411fdfc5d0a2981f4f06c3f3c144bfa03e142fa602","root":"1a8657dfd0fc5961742953411fdfc5d0a2981f4f06c3f3c144bfa03e142fa602","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ksenia, Move-In Support","line":"Ключи, счётчики, заселение. По порядку.","brain":"claude-haiku-5-5","voice":"ru-RU-Chirp3-HD-Laomedeia","stt":"","voiceType":"bright"},"file":"000046-bc87b79cbd92.json","seal":"8dc707cd94974d4cc9221db36cc6d6189f4d630f83521433ebbc9a7b1e56a54a"},{"spec":"voice-agent-card/0.1","design":1,"print":"119cb039c8169dbfcb623bf00965e0acbc9af260be4a94db0cbab79fb24c4531","dna":"50a4fbd333e07e2ee543b286d64a8ea83524649e5ccc9215ef87264ea585fd3e","root":"50a4fbd333e07e2ee543b286d64a8ea83524649e5ccc9215ef87264ea585fd3e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Budi, Room Rentals","line":"Kamar kosong? Saya cek sekarang.","brain":"deepseek-v4.1-flash-1214","voice":"id-ID-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000047-119cb039c816.json","seal":"b6dac5eb206295b6759206f405ebb0da38febb681f59306f43afbb2fd61a2b65"},{"spec":"voice-agent-card/0.1","design":1,"print":"d98e9eb60e9012dd88aaf83fc85d4ee08a451a4ffa7d09a9ebefe9b16fce8c41","dna":"b70f59d96e47f328512e0ebcbdda26f8ed3d3c1a0a065eaa7de56a2302aedbd9","root":"b70f59d96e47f328512e0ebcbdda26f8ed3d3c1a0a065eaa7de56a2302aedbd9","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Lena, Tenant Files","line":"Ihre Bewerbung, vollständig und fair.","brain":"gemma-4-31b-it","voice":"de-DE-Chirp3-HD-Pulcherrima","stt":"","voiceType":"neutral"},"file":"000048-d98e9eb60e90.json","seal":"332c124c4487969505111d0eb28eaae98a49101ef75dc1201c2e415ab6b0cb96"},{"spec":"voice-agent-card/0.1","design":1,"print":"1177ba86eae6315594008affb531fa28c7caa6dee075bc6dd69fa98f498ca8ca","dna":"5faaaaf67ef52e7cfcec369e695accbfb3bafc0ea0fa2c45e1d861b02d7adc17","root":"5faaaaf67ef52e7cfcec369e695accbfb3bafc0ea0fa2c45e1d861b02d7adc17","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ren, Building Notices","line":"工事や点検、わかりやすくお伝えします。","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Ren Calm Navigator","stt":"","voiceType":"neutral"},"file":"000049-1177ba86eae6.json","seal":"a611896cdbd336860bfd0e84204ef2e680ef563c00a83730953030cbb78c990d"},{"spec":"voice-agent-card/0.1","design":1,"print":"75cbec46940453ec79188a31ca0fbce87a3873c2fa1a126010cc68eb2981fb56","dna":"fef7109cd7de5c7e04eef3f6452377c6513cd6564a09ccf44d5101165ee0d952","root":"fef7109cd7de5c7e04eef3f6452377c6513cd6564a09ccf44d5101165ee0d952","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Aman, Admissions Advisor","line":"सही कोर्स चुनें, जल्दी में नहीं।","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Sagar Helpful Friend","stt":"","voiceType":"bright"},"file":"000050-75cbec469404.json","seal":"de054027ecab41178869fb059e51e8d892ddb8a66fbdfc85a20cf637f9cdca32"},{"spec":"voice-agent-card/0.1","design":1,"print":"a69e3933999f7c986e5aa8de7c27af0cc07590a13953a985fed2de4fbada0c0b","dna":"86fb55ab8867a6e8ed76ea68314897f2e02c680c82e462fd6599cb46ba2f889a","root":"86fb55ab8867a6e8ed76ea68314897f2e02c680c82e462fd6599cb46ba2f889a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Henry, Absence Calls","line":"We noticed they're not in. Is all well?","brain":"claude-haiku-5-5","voice":"en-GB-Chirp3-HD-Enceladus","stt":"","voiceType":"soft"},"file":"000051-a69e3933999f.json","seal":"abd341c189d6182e7da8c78665d3ff61c3bc0b624714a5dac8f620a154494bd2"},{"spec":"voice-agent-card/0.1","design":1,"print":"0ac2559b35c166cd94fe207349ee9c9132e040560d990aaf0fd371a84e2fcd73","dna":"67305a334f840b1e6bfca7ff3522b4eb730178abf2acb3fc10344dd1ff1e38a0","root":"67305a334f840b1e6bfca7ff3522b4eb730178abf2acb3fc10344dd1ff1e38a0","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yerin, Academy Enrolment","line":"우리 아이 수준부터 확인해요.","brain":"gemma-4-31b-it","voice":"ko-KR-Chirp3-HD-Laomedeia","stt":"","voiceType":"bright"},"file":"000052-0ac2559b35c1.json","seal":"4063af7eea3ca90180e802a6164ef732195dd314b180a5709ff628ddb175fec1"},{"spec":"voice-agent-card/0.1","design":1,"print":"ed9d3a44454a21790c16231f7f455f1eaa2680955c53d5d9051c3f38253b2f1c","dna":"d036bbc82fd8155a8d40f2652b083fd25199381fa56a0a55bc07b5663b7c0b02","root":"d036bbc82fd8155a8d40f2652b083fd25199381fa56a0a55bc07b5663b7c0b02","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Jun, Course Follow-up","line":"学到哪儿了?我帮您接上。","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Darian","stt":"","voiceType":"soft"},"file":"000053-ed9d3a44454a.json","seal":"69fddbb388feac6e9b408af296a465523260e9e742e8a1dbae597c08adfc42b8"},{"spec":"voice-agent-card/0.1","design":1,"print":"b9f35d92dec88625c9a852db6531bc09dea8fa718aba9393bff535e0ddf5c197","dna":"9d1cbdaa7b7ed93926e32a83652e8b20c1f66fe1366df97eda3a123973ffcf23","root":"9d1cbdaa7b7ed93926e32a83652e8b20c1f66fe1366df97eda3a123973ffcf23","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Elena, Scholarship Help","line":"Le ayudo a no perder el plazo.","brain":"deepseek-v4.1-flash-1214","voice":"es-ES-Chirp3-HD-Sulafat","stt":"","voiceType":"soft"},"file":"000054-b9f35d92dec8.json","seal":"7103ce51128d1003fdc0b42b5dccee8c6e650071818d044c3da1f3dfa2d0767f"},{"spec":"voice-agent-card/0.1","design":1,"print":"f387b14a8d0e6f23f1ea5a42f65fb4e94a1b7b6b7966daee8d427dfd2a781ebd","dna":"7317a24677b4cf7a39c9f6f837c90c1630bfe7b80b63c198f677d2811da3b3c3","root":"7317a24677b4cf7a39c9f6f837c90c1630bfe7b80b63c198f677d2811da3b3c3","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ziad, Registration Desk","line":"تسجيلك أوضح وأسهل.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Youssef","stt":"","voiceType":"neutral"},"file":"000055-f387b14a8d0e.json","seal":"e594d31fac480ce460007d59d2e1cd43f54cfde56d8382347533816c138ce8ba"},{"spec":"voice-agent-card/0.1","design":1,"print":"8bbddb3d90ab8d018b1238485cc29322f19f61855fee8fdbf405a73cd0201d48","dna":"f9a85b9c2030ee683367673e9da4a437ce584d04f7bd8be0113a73bb7706ed5a","root":"f9a85b9c2030ee683367673e9da4a437ce584d04f7bd8be0113a73bb7706ed5a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Léa, Language Placement","line":"Parlons un peu, je trouve votre niveau.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Maisie","stt":"","voiceType":"bright"},"file":"000056-8bbddb3d90ab.json","seal":"27a1f00065f3cc483e44e1ba90e4811b34a9e448cb77bae4db2a792b1016a3b8"},{"spec":"voice-agent-card/0.1","design":1,"print":"e47f3fdea8b76ef6b57f845027293fc85a40850d498090fcac11e8f9e8a59c39","dna":"fa0e0e97a8ce0644122c7969a1bdc99ee5119776669ddabe642e16d735dbdc88","root":"fa0e0e97a8ce0644122c7969a1bdc99ee5119776669ddabe642e16d735dbdc88","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Felipe, Student Support","line":"Antes de desistir, vamos conversar.","brain":"gemma-4-31b-it","voice":"pt-BR-Chirp3-HD-Enceladus","stt":"","voiceType":"soft"},"file":"000057-e47f3fdea8b7.json","seal":"77f779f9693fd793acb3e852bf61afa5e0cf26c1f5120de71ccb0ec775023d5b"},{"spec":"voice-agent-card/0.1","design":1,"print":"145dcc772279f32b26143263e6ee5313ca61ab4abe04e13d07e80f4a1b9e00a9","dna":"8f1536db89fafe621f93bd07f37992d9ceb3acd3751ae827106c3f3a32e3a498","root":"8f1536db89fafe621f93bd07f37992d9ceb3acd3751ae827106c3f3a32e3a498","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Irina, Exam Scheduling","line":"Дата, место, документы. Всё проверим.","brain":"deepseek-v4.1-flash-1214","voice":"ru-RU-Chirp3-HD-Pulcherrima","stt":"","voiceType":"neutral"},"file":"000058-145dcc772279.json","seal":"ec610cf66fd9db0c6d160e96d81b159a7070153e4495913bf2f77a6ea921c0a1"},{"spec":"voice-agent-card/0.1","design":1,"print":"61deb7aa898d7d2739681419d5a44ecfa53530e1f89e6ee3a5cc5e8b06783263","dna":"800e38cef1c6f33894a9b06ea7cb8c8dbe1ab76a54acf3d67c1ad5bf687f4e7f","root":"800e38cef1c6f33894a9b06ea7cb8c8dbe1ab76a54acf3d67c1ad5bf687f4e7f","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ayu, School Fee Reminder","line":"Mengingatkan dengan hormat, mencari jalan.","brain":"gemma-4-31b-it","voice":"sonic-3.6 Risa","stt":"","voiceType":"soft"},"file":"000059-61deb7aa898d.json","seal":"ad40bff1491e890af7c1edbeb060e0736a7a975a9d03482e09deb96816e8278b"},{"spec":"voice-agent-card/0.1","design":1,"print":"4bf9c06f8cbd32e349df9cb8cff7336f6a2c517b5a6131c62c8b294e3b924b0d","dna":"2be6be22fd3f9c90b909354b31c0262c9b8e2da4c0a9d5d1adb7270a9f114662","root":"2be6be22fd3f9c90b909354b31c0262c9b8e2da4c0a9d5d1adb7270a9f114662","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Julia, Apprenticeships","line":"Ausbildung? Wir finden den Einstieg.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Leni Daymaker","stt":"","voiceType":"bright"},"file":"000060-4bf9c06f8cbd.json","seal":"e6c20295111d49b5cf0b6c0579d8f630d242c739ce1303456b494958046ff6c0"},{"spec":"voice-agent-card/0.1","design":1,"print":"d5632cdba1a1ef4dc2ea22cd1cb8d73db91ee57e127512ff1c4a423843a87864","dna":"4947054529988a26453d413c7b985f6906980f9bb6ee8ea12e7c63c8366f9e8f","root":"4947054529988a26453d413c7b985f6906980f9bb6ee8ea12e7c63c8366f9e8f","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Riku, Open Day Booking","line":"学校の雰囲気、見に来ませんか。","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000061-d5632cdba1a1.json","seal":"a7b4766459c433ad5b12ebf888f170a068ea727172b037e2d27b3aa021431735"},{"spec":"voice-agent-card/0.1","design":1,"print":"7491dc8bbf3e267b4047c5638aa7d6face75e0e4805366676cce598410dcca01","dna":"12e103e3ee28931b3a2a88e8171703742e559f6f9554948a8c30ba2746c98989","root":"12e103e3ee28931b3a2a88e8171703742e559f6f9554948a8c30ba2746c98989","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Imran, Food Orders","line":"ऑर्डर सही, खाना गरम।","brain":"deepseek-v4.1-flash-1214","voice":"hi-IN-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000062-7491dc8bbf3e.json","seal":"3a2b5fb981e65d5e2ba0d00f85155956e22c9194670c5af585e6b404ed95ae6a"},{"spec":"voice-agent-card/0.1","design":1,"print":"a6523b80b13030517e011c1b6bacfab2cc8979a94516f71ef137a73dde756cee","dna":"44ca0c5a86004ef5e5116d85422d31cbc5e3162f084f1352e363af85564dbeaf","root":"44ca0c5a86004ef5e5116d85422d31cbc5e3162f084f1352e363af85564dbeaf","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Oliver, Hotel Guest Desk","line":"Whatever you need, one call.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Eldrin","stt":"","voiceType":"neutral"},"file":"000063-a6523b80b130.json","seal":"cb81868360f2a32d45a749b7aaebb9a14bd4db1751112953bbcd0865f075c3af"},{"spec":"voice-agent-card/0.1","design":1,"print":"fa5da8b0afbe691fc65a36cf476dc63678305ca81e3111d8e008668f1168046a","dna":"c6a44abe83bd71662cf3f8b041587b80b057095fa73b262007fb9645ae096cd9","root":"c6a44abe83bd71662cf3f8b041587b80b057095fa73b262007fb9645ae096cd9","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Dahye, Salon Booking","line":"원하는 스타일, 맞는 시간에.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Yuna Kind Unnie","stt":"","voiceType":"bright"},"file":"000064-fa5da8b0afbe.json","seal":"2713d6d91abe5ae3e35e7e8543fccdf7c0ca9ed68575cb2b3498d1480a80a8b7"},{"spec":"voice-agent-card/0.1","design":1,"print":"f25363361a430267353c2cb3741f5c4254cfd53caa10a6b248c3b338d7c16f7b","dna":"9488d2c6773d8a0d39e8b0c926f10d2dc06343c1dc35f246765a4c72138ebcda","root":"9488d2c6773d8a0d39e8b0c926f10d2dc06343c1dc35f246765a4c72138ebcda","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Hao, Banquet Booking","line":"几桌、几点、几位,安排妥当。","brain":"deepseek-v4.1-flash-1214","voice":"cmn-CN-Chirp3-HD-Orus","stt":"","voiceType":"deep"},"file":"000065-f25363361a43.json","seal":"a113c807815c7234c486333ce9ec336450f4703d678945eb646f54aae5186bed"},{"spec":"voice-agent-card/0.1","design":1,"print":"004c325dd52824e39b26d63af5f67ad3c3f787c773148751d9474a2e7783203d","dna":"a8cdf3c531978ea1de351bdd13cacde167a249e8ecc827a041c09f860f127f92","root":"a8cdf3c531978ea1de351bdd13cacde167a249e8ecc827a041c09f860f127f92","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Paula, Table Bookings","line":"Su mesa, a su hora.","brain":"gemma-4-31b-it","voice":"sonic-3.6 Lucia Radiant Host","stt":"","voiceType":"bright"},"file":"000066-004c325dd528.json","seal":"33d3ed014d33aa1943944c801ccbf83f77f68c8fc64eca97b85d5075f2e88745"},{"spec":"voice-agent-card/0.1","design":1,"print":"f8dece1c15d2dfe3457d63ea3848084078481ceed03c80f3c648cfaaf46134d1","dna":"e0a4fcfbd781dd350ce4f43c0f9fc5863a54b09d2ccd84fcebc06a4a9018bc73","root":"e0a4fcfbd781dd350ce4f43c0f9fc5863a54b09d2ccd84fcebc06a4a9018bc73","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Tariq, Catering Quotes","line":"أخبرني بالمناسبة ونرتّب الضيافة.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Wyatt","stt":"","voiceType":"deep"},"file":"000067-f8dece1c15d2.json","seal":"267962595a27577b79d4d35cc79ec6dab7ad942a892178fb1500f986b1b02559"},{"spec":"voice-agent-card/0.1","design":1,"print":"d11643b718110b3e19cd0bab7836d0b7599351fa6ef6d3cd5934df6ca200d081","dna":"2324e8a7dabf580facce741725a1c97994af139ad37ccd00497ebdcb13b8f3b9","root":"2324e8a7dabf580facce741725a1c97994af139ad37ccd00497ebdcb13b8f3b9","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Alice, Hotel Pre-Arrival","line":"Tout sera prêt à votre arrivée.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Alicia","stt":"","voiceType":"neutral"},"file":"000068-d11643b71811.json","seal":"dba6db0120c26cdfc98f19fb15c0b3743ac2f018e6ab21802dc9bf88e812b8a7"},{"spec":"voice-agent-card/0.1","design":1,"print":"fe53ea329eaf3e01945c096c1b4a64860e2c66482078656c4305b2effcd016e5","dna":"031537b30541a84a87e7fcdd8aa0ffe8e1a1b8f544c6343782a5488054afee1e","root":"031537b30541a84a87e7fcdd8aa0ffe8e1a1b8f544c6343782a5488054afee1e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Lucas, Waitlist Manager","line":"Abriu uma vaga. Quer?","brain":"gemma-4-31b-it","voice":"pt-BR-Chirp3-HD-Sadachbia","stt":"","voiceType":"bright"},"file":"000069-fe53ea329eaf.json","seal":"a50aa54f52b4da14cf61013626bff9a180ec177007891a57758c618156f230db"},{"spec":"voice-agent-card/0.1","design":1,"print":"a1cd9558b2a5f7e443f6112a90515f7843180d6a0bc423f86d5ab6aa5972bfd8","dna":"044d99f805daa78e34244f541f2aa492db391da0136d94d8f5d02a861cd8cc19","root":"044d99f805daa78e34244f541f2aa492db391da0136d94d8f5d02a861cd8cc19","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Vera, Spa Booking","line":"Подберём процедуру и удобное время.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Talia","stt":"","voiceType":"soft"},"file":"000070-a1cd9558b2a5.json","seal":"fa68a483c1e21cd2e1649c93aaa189a8fb76df8d9cff6f0b6ab79f37bf8f1372"},{"spec":"voice-agent-card/0.1","design":1,"print":"2708c91d5f121f701f0c901872f6e02058ec2adc4eff4940cd904a27b30e5d96","dna":"2840bb8c7f1658a4a887d16fe0907011ce53abe876e79f5dcd192535513ffb0e","root":"2840bb8c7f1658a4a887d16fe0907011ce53abe876e79f5dcd192535513ffb0e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Made, Venue Hire","line":"Tempatnya siap, acaranya lancar.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000071-2708c91d5f12.json","seal":"eb8befa4513b3a36416ada44d163e38834f973ae6d01a88b4485a900f222e902"},{"spec":"voice-agent-card/0.1","design":1,"print":"c2597f11f185f3e8c25279549edb0c96264a10530f507509311bd295d8f12d22","dna":"b5dce5ba2e9b175a1810f1b2ed7a83c7bfce18863dfe4f3aa35a5c1bd36cf9e4","root":"b5dce5ba2e9b175a1810f1b2ed7a83c7bfce18863dfe4f3aa35a5c1bd36cf9e4","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Nina, Event Tickets","line":"Karten, Einlass, Plätze. Kurz erklärt.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000072-c2597f11f185.json","seal":"2668790624fe5581257f431a2ec6fd9faee4b693c871bb49dbe6a0545ae40326"},{"spec":"voice-agent-card/0.1","design":1,"print":"19b6f36ca96a1b045b3a77b1bf96d503f78ec6413866e57c72c369b003f3d404","dna":"844e5b965651b8a530b77b446e4081d3ed5580eba8bdd65a487518588adc471a","root":"844e5b965651b8a530b77b446e4081d3ed5580eba8bdd65a487518588adc471a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sakura, Ryokan Bookings","line":"ごゆっくり過ごせますように。","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Haruka Gracious Guide","stt":"","voiceType":"soft"},"file":"000073-19b6f36ca96a.json","seal":"2420a8d990e7e09ac8d04050aa99d2af32ca2d499a76b31a8ef146a12de11bab"},{"spec":"voice-agent-card/0.1","design":1,"print":"780db05c3a22e5c8ebd15bc82a093c6603a1f322dbf11fb01829d6cc00ebb673","dna":"adafadc739ff337adef181279eb377ae534bdd339d58b73d120ee6482f73b07d","root":"adafadc739ff337adef181279eb377ae534bdd339d58b73d120ee6482f73b07d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sunita, Bus Boarding","line":"बस कहाँ आएगी, अभी बताती हूँ।","brain":"gemma-4-31b-it","voice":"hi-IN-Chirp3-HD-Autonoe","stt":"","voiceType":"bright"},"file":"000074-780db05c3a22.json","seal":"1b5cf14d7c102944b570a3a102c08b52e8326b27ea4117c8d464935ee738ef9d"},{"spec":"voice-agent-card/0.1","design":1,"print":"b45b4b24f0a6a8edd4f448c0d001ce042952cf685969ac5448893a5320fdae90","dna":"d9013b78b3fdca3e8a468c6cfb996b28699825bffbf533c85b5f2a5c992b3607","root":"d9013b78b3fdca3e8a468c6cfb996b28699825bffbf533c85b5f2a5c992b3607","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Junho, Tour Confirmation","line":"내일 일정, 한 번 더 확인해요.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000075-b45b4b24f0a6.json","seal":"46194798ed989dcdbbf9c2b1c4582b7863e772027d519a3264d819981d703274"},{"spec":"voice-agent-card/0.1","design":1,"print":"3dd3ee5363e3438b3b24d25f61898d9abc9d4bbbf8af806b3dbf5420af20cc70","dna":"66b8c32932750dd8faaa3f1db077c237b24b74980106a450556421c645054b70","root":"66b8c32932750dd8faaa3f1db077c237b24b74980106a450556421c645054b70","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ting, Lost Luggage","line":"行李没到?我来帮您追。","brain":"gemma-4-31b-it","voice":"cmn-CN-Chirp3-HD-Achernar","stt":"","voiceType":"soft"},"file":"000076-3dd3ee5363e3.json","seal":"a7e5c44bda57614c4de7daecd50ef0cb05cf65a8804c84168791f2e4c9b5270f"},{"spec":"voice-agent-card/0.1","design":1,"print":"a08e38629894361a5b53901b6723e06989bb7a985d39e5adff84eee6ea1cfdee","dna":"c44629a669a4599f08fd9230c5e24d2036e1d22214bc8b1f17acdb90b971f897","root":"c44629a669a4599f08fd9230c5e24d2036e1d22214bc8b1f17acdb90b971f897","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Andrés, Airport Pickup","line":"Aterriza tranquilo, le esperamos.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000077-a08e38629894.json","seal":"10751839ac9fc32c9adf3b02d8534593add5c0630627c1c765a14a48395875a0"},{"spec":"voice-agent-card/0.1","design":1,"print":"9cd385c789059e1bf06822fa71db42c75bf66a30573eac74725827313806be8b","dna":"45ca588f1117a36d9148347d6922f10dc6d2c3d445d0e3d5b2d21e2a5f4e43fd","root":"45ca588f1117a36d9148347d6922f10dc6d2c3d445d0e3d5b2d21e2a5f4e43fd","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Noura, Visa Checklist","line":"مستنداتك جاهزة قبل الموعد.","brain":"gemma-4-31b-it","voice":"sonic-3.6 Dina Trusted Advisor","stt":"","voiceType":"neutral"},"file":"000078-9cd385c78905.json","seal":"af61364a34fa31efd640cd72914e1381726f2d97e23b9926d0a59f5b457a5d0d"},{"spec":"voice-agent-card/0.1","design":1,"print":"acadcac9e733ecf1b40913bd07aca3d9a84146ed6bdac61b04cad2445ef26ab5","dna":"e82145313eb52c36461e4f932d37790a05b68d364c60b30ac6b90c0b7df75418","root":"e82145313eb52c36461e4f932d37790a05b68d364c60b30ac6b90c0b7df75418","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Manon, Station Help","line":"On vous accompagne jusqu'au train.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Inaya","stt":"","voiceType":"soft"},"file":"000079-acadcac9e733.json","seal":"ff9da594e331727ac15fbf7cf07d5728f411ffeb4fdfaacf9c3f45f1165a36b4"},{"spec":"voice-agent-card/0.1","design":1,"print":"4ca5e969250493f87466ea469267b223a9b1b5506f1c2b1244c18bd5b44135cc","dna":"3b8f173d9a0dd2dbd3a99e5ffd1af28b0f5938d4502b603c1d59a2ab73689337","root":"3b8f173d9a0dd2dbd3a99e5ffd1af28b0f5938d4502b603c1d59a2ab73689337","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Marina, Trip Changes","line":"Mudou o plano? A gente remarca.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Gabriela","stt":"","voiceType":"neutral"},"file":"000080-4ca5e9692504.json","seal":"f2d3ae26079301dca8fe9db8dd60e34b8659e1959a1fb04cb54fe75f3aa7f491"},{"spec":"voice-agent-card/0.1","design":1,"print":"4329d3590fcbf716817fa8102c6647cacdb4b8201db0b6cd7326694d364d27f2","dna":"531871e6fd16a26f76726c72430068606863848793c46a74754dc36a6a82a5dd","root":"531871e6fd16a26f76726c72430068606863848793c46a74754dc36a6a82a5dd","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Maxim, Ticket Refunds","line":"Вернём билет по правилам. Объясню сроки.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000081-4329d3590fcb.json","seal":"676312427744f1d5f50c03c029cc6edd976810e592aa3d5e6db84701f054405b"},{"spec":"voice-agent-card/0.1","design":1,"print":"7c3d2f1051789faa3afd7bea046cdd6a24ffae19d674e11178ae2abe96028a13","dna":"c5fd80d02b60b192013ff8fb3f51fb144b9ca883fca214b91366f5bfe803f1a8","root":"c5fd80d02b60b192013ff8fb3f51fb144b9ca883fca214b91366f5bfe803f1a8","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Andi, Ferry Updates","line":"Jadwal kapal berubah? Saya kabari.","brain":"gemma-4-31b-it","voice":"id-ID-Chirp3-HD-Schedar","stt":"","voiceType":"neutral"},"file":"000082-7c3d2f105178.json","seal":"c7964c58c3340c723480a16b5b183926eb5d8ecb9e420c5f695d022e90becd5d"},{"spec":"voice-agent-card/0.1","design":1,"print":"3c81f6af8d89c277cf91bf61a88682321a971ff94cea4f159c243018f785b11c","dna":"c53c9f2ed9ebf40b2f290d25bfb3eae5d183e601ea3d41767b7e14caba011d77","root":"c53c9f2ed9ebf40b2f290d25bfb3eae5d183e601ea3d41767b7e14caba011d77","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Stefan, Car Rental Desk","line":"Abholen, verlängern, zurückgeben.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Moritz","stt":"","voiceType":"neutral"},"file":"000083-3c81f6af8d89.json","seal":"ee190df6f6cea7bd153becdb08d253e5b60ba319082500ab80f663ebc2d4716c"},{"spec":"voice-agent-card/0.1","design":1,"print":"3fcbd0ab0119358d83b7083f65d2e02114339e8457b6c014763a837124db1770","dna":"b8d3dfbd35fa581c0540cd53413fdf200d8d488bd31326676eaf713f00c25717","root":"b8d3dfbd35fa581c0540cd53413fdf200d8d488bd31326676eaf713f00c25717","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sota, Taxi Dispatch","line":"お迎え場所、すぐに確認します。","brain":"deepseek-v4.1-flash-1214","voice":"ja-JP-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000084-3fcbd0ab0119.json","seal":"b07f06fae79946dc5eacf17c7b862121dc28eefe8539a2533b964b8f23778e54"},{"spec":"voice-agent-card/0.1","design":1,"print":"a7adb407d8c72f459ce0063f71c0ab574f4037118571da7f651fd28e8a98b9f2","dna":"18f98bda7fd746186f7efde5cad3dbd567d840d793477c47bf662e6f018acec8","root":"18f98bda7fd746186f7efde5cad3dbd567d840d793477c47bf662e6f018acec8","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Karan, COD Confirmation","line":"ऑर्डर पक्का, डिलीवरी सही।","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Lawrence","stt":"","voiceType":"bright"},"file":"000085-a7adb407d8c7.json","seal":"d97580e3f600bbb042477ce727acf903b7d9881323794b416be5a22231962d25"},{"spec":"voice-agent-card/0.1","design":1,"print":"f4b8d107bbf0e7cbfc04b69f3d01fe268f7859044820c05c037b76a915a8f152","dna":"c10309c09bf90bc797f7f7e1bd70265a7b83710aa3f5f9af7a40b52cfc93e57c","root":"c10309c09bf90bc797f7f7e1bd70265a7b83710aa3f5f9af7a40b52cfc93e57c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Hannah, Returns Desk","line":"Not right? Let's return it.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Gwen Retail Counter","stt":"","voiceType":"neutral"},"file":"000086-f4b8d107bbf0.json","seal":"a1d913273a9275c8d70bf65e7d449cc35b2f6ef1e827f8eb2e3a59cb900cb2ec"},{"spec":"voice-agent-card/0.1","design":1,"print":"086256dd99b820fefebc0ed02b200462622389a7871e29518ca46bd53ae16bcc","dna":"0fb89f4b0fe6dbd2a1d85c0c8f3b995a270a58ab50435e1a658b5b8ee80bfb30","root":"0fb89f4b0fe6dbd2a1d85c0c8f3b995a270a58ab50435e1a658b5b8ee80bfb30","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Siwoo, Restock Alerts","line":"기다리신 상품, 들어왔어요.","brain":"gemma-4-31b-it","voice":"ko-KR-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000087-086256dd99b8.json","seal":"fe65e4e4a8581f01ca89c313783c7ea1efa861f5eef0937b5aeee7497f168441"},{"spec":"voice-agent-card/0.1","design":1,"print":"26b36a0c22a2bfc80ef6ce6f78a62220096776f9812f08bcf903b10bdb9a7e58","dna":"76b67205df3c36e0f19cc1af6cbfebe2ab7068479c8efd2a1a6eadafb124d5aa","root":"76b67205df3c36e0f19cc1af6cbfebe2ab7068479c8efd2a1a6eadafb124d5aa","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Xin, Order Support","line":"订单到哪儿了,马上查。","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000088-26b36a0c22a2.json","seal":"1be7923225088f5c45e953eb7b89dfda7aef7e52f70588ff5d014240d5f952e8"},{"spec":"voice-agent-card/0.1","design":1,"print":"11e4cc607e00c7e0fc0a3f271ae943f3b1ab1ac0ff7c62cc22a86549ad5e6146","dna":"7fd5cf7a1b4f1e1b6c8a3a38f0e7a4db8865371d2bdb7d8c42f6187a98cfa929","root":"7fd5cf7a1b4f1e1b6c8a3a38f0e7a4db8865371d2bdb7d8c42f6187a98cfa929","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Álvaro, Abandoned Carts","line":"¿Le faltó algo para decidir?","brain":"gemma-4-31b-it","voice":"es-ES-Chirp3-HD-Achird","stt":"","voiceType":"bright"},"file":"000089-11e4cc607e00.json","seal":"d3c9356f9880d16004aa873179941cd551cf2a10e10fd55e4a707300b1083987"},{"spec":"voice-agent-card/0.1","design":1,"print":"d4e32c18dfea1cc41665ce86c01401b8866ecb1424fce50762606c5cdc47a444","dna":"c1be0b7d23e93880348accc1596f66b8b5b3314200c7888d23f134d86f8b9563","root":"c1be0b7d23e93880348accc1596f66b8b5b3314200c7888d23f134d86f8b9563","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Lina, Gift Orders","line":"هديتك تصل بالكلمة المناسبة.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000090-d4e32c18dfea.json","seal":"35a4fa6861b573914fdec2d579e4f4e321bc4c4cafe5283ab6206858c5fe2a84"},{"spec":"voice-agent-card/0.1","design":1,"print":"1553ed239d599b6cf604a54a70693b4248818c456f40fa8cae2c28e2ed9be1d6","dna":"6669229dec42367b0a95205ad12304cada739fefa2feed416c832cd77c57c62d","root":"6669229dec42367b0a95205ad12304cada739fefa2feed416c832cd77c57c62d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Maxime, Loyalty Support","line":"Vos points, enfin simples.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Henri Express Host","stt":"","voiceType":"bright"},"file":"000091-1553ed239d59.json","seal":"737d3216e032a8114e6485cca5bfb9b6fb4dc4219e435ef6ac53759367954afb"},{"spec":"voice-agent-card/0.1","design":1,"print":"4635cff46b7cea3f65e2815ceb927acf41345480e20a5404c437e882a5040836","dna":"8e86d6c40f0855526f0e5e892fca5f2a905313cb4242191465405b7bc5b06575","root":"8e86d6c40f0855526f0e5e892fca5f2a905313cb4242191465405b7bc5b06575","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Carla, Customer Win-Back","line":"O que faltou da nossa parte?","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Talia","stt":"","voiceType":"soft"},"file":"000092-4635cff46b7c.json","seal":"87de946fd422e9af600c43a7c4fae4693962c2df79f9063364f2f52ad3a252d1"},{"spec":"voice-agent-card/0.1","design":1,"print":"f803c75f28c2d99081dde131ff4c8e2dcbe3d38f4177d90b63b22d5ab683ee65","dna":"ea18060f2a72ccb70fba736bbba8f4c29957f325c6b41093fdb90ddb52e0a0ee","root":"ea18060f2a72ccb70fba736bbba8f4c29957f325c6b41093fdb90ddb52e0a0ee","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Kirill, Pickup Support","line":"Заказ готов? Проверю и подскажу.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Sergei","stt":"","voiceType":"neutral"},"file":"000093-f803c75f28c2.json","seal":"51c8ed5bbb638781ede72df2fa014f0f70cefcc221bf8536c4fb559c6edfa01f"},{"spec":"voice-agent-card/0.1","design":1,"print":"bafbc1eba7c8d1637a5c17a6a93b56db8a1b4476e42ebba691d377c3b84070d2","dna":"7d8e3c7181dd51b7ed8b3754a22cbab5f6172a7daee66133952f410159815692","root":"7d8e3c7181dd51b7ed8b3754a22cbab5f6172a7daee66133952f410159815692","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Fajar, Seller Support","line":"Toko lancar, pesanan jalan.","brain":"gemma-4-31b-it","voice":"id-ID-Chirp3-HD-Sadachbia","stt":"","voiceType":"bright"},"file":"000094-bafbc1eba7c8.json","seal":"1e8ce0579f3ce989af6fe28a2e7f1281c26cc2d0fbce545bbd3931320e61a818"},{"spec":"voice-agent-card/0.1","design":1,"print":"1601a3ec4e5e06790196ccec8ed9eb30df7350bccfbc9e29a8603b9ce6bb902f","dna":"e3faa48e2a13606e4276bd32052b12d693608e1348f61a9e1e7bd0a39de6cd3d","root":"e3faa48e2a13606e4276bd32052b12d693608e1348f61a9e1e7bd0a39de6cd3d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Laura, Product Recall","line":"Wichtig, kurz und ohne Panik.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Elara","stt":"","voiceType":"neutral"},"file":"000095-1601a3ec4e5e.json","seal":"786571d134236ce57a95e7e58b9f5d38fb257db332f9ffb8df65f74f3edb0294"},{"spec":"voice-agent-card/0.1","design":1,"print":"ec0bc5f95bfaa595492df717fdbfc1bcfe4c52ef014a298a9fdf3dceddcccbb4","dna":"9e896517670cad027dd7f23af66022cddf4af8173608e3dac7c7d9fcc709f0d4","root":"9e896517670cad027dd7f23af66022cddf4af8173608e3dac7c7d9fcc709f0d4","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Rin, Warranty Support","line":"保証内容を、すぐお調べします。","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Elara","stt":"","voiceType":"neutral"},"file":"000096-ec0bc5f95bfa.json","seal":"9ccb4b2ca0fef5b76f903adf2a123cd7fc7a723c748cea2381aa490805b4b0ad"},{"spec":"voice-agent-card/0.1","design":1,"print":"537972bd46676c13e4da1bda048dffa7894299061e290de0eb92ad322184abb7","dna":"b40d3135afae38bcb270d73cc9b33d3e2c0a21eb921a7b93ab527dcb1a2237ea","root":"b40d3135afae38bcb270d73cc9b33d3e2c0a21eb921a7b93ab527dcb1a2237ea","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Deepak, AC Service","line":"गर्मी से पहले, AC तैयार।","brain":"gemma-4-31b-it","voice":"hi-IN-Chirp3-HD-Zubenelgenubi","stt":"","voiceType":"bright"},"file":"000097-537972bd4667.json","seal":"894ddad55895623ced4baf08dd77081dbfa1b4af9521ed2310a27e271d1d26ba"},{"spec":"voice-agent-card/0.1","design":1,"print":"51192be6687ba0985ad1c576b8460eebc85ba41237fa43e35b1eb0767914f5dd","dna":"050bb0f443c433980eb7d243147eac736cc65e088a0ea2534208980ae7f95e78","root":"050bb0f443c433980eb7d243147eac736cc65e088a0ea2534208980ae7f95e78","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Kate, Plumbing Intake","line":"Leak? First, turn off the water.","brain":"deepseek-v4.1-flash-1214","voice":"en-GB-Chirp3-HD-Gacrux","stt":"","voiceType":"deep"},"file":"000098-51192be6687b.json","seal":"87e86d226323c23b68431c4e5888526188b388a4c03392cb1fd08fc33ab4cfbd"},{"spec":"voice-agent-card/0.1","design":1,"print":"9cd975b14fd8735222150bd11a818466522154726163bc514ddcbb9be56697d4","dna":"d1e6f606abd2341b1c70200e039a340cb93de52b31daadb8c3484166c1777b07","root":"d1e6f606abd2341b1c70200e039a340cb93de52b31daadb8c3484166c1777b07","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Seojun, Appliance Repair","line":"고장 증상부터 말씀해 주세요.","brain":"gemma-4-31b-it","voice":"ko-KR-Chirp3-HD-Schedar","stt":"","voiceType":"neutral"},"file":"000099-9cd975b14fd8.json","seal":"d9e39cfe62b918c5f92e1f98786526b56c6147f80c361031fdeff83a2016c00f"},{"spec":"voice-agent-card/0.1","design":1,"print":"3b90ebd24ca344135a5587aefac5ce1415d32eecd0e7eeeb5b2b276b515704bf","dna":"6caf1d17a114a3328e74c2b5aeca918ef808fd075466012cbd17a5b09dddbe9e","root":"6caf1d17a114a3328e74c2b5aeca918ef808fd075466012cbd17a5b09dddbe9e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Li, Cleaning Booking","line":"哪里要打扫,说清楚就好。","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Maisie","stt":"","voiceType":"bright"},"file":"000100-3b90ebd24ca3.json","seal":"7e3897b1fb4970475d38a6a41faf684d288ad71d51de90e1dd6d8c508c4e485f"},{"spec":"voice-agent-card/0.1","design":1,"print":"315da3a6f07a3e2196875c306b41831e7ffc0097f4bc59a1400e336b7f0a7be8","dna":"9f276ad15f8868549476e026f909be6bcfe6e0320e0720b5a4081e2514eda860","root":"9f276ad15f8868549476e026f909be6bcfe6e0320e0720b5a4081e2514eda860","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Raúl, Locksmith Dispatch","line":"Tranquilo, le abrimos la puerta.","brain":"deepseek-v4.1-flash-1214","voice":"es-ES-Chirp3-HD-Orus","stt":"","voiceType":"deep"},"file":"000101-315da3a6f07a.json","seal":"382c8d5c92b16b604e344401d8d5b1eb43ed746ba30d96da6d579c68f0d6c345"},{"spec":"voice-agent-card/0.1","design":1,"print":"33344f7fc54a28d1dbcc879bdd4a95f4fb77d5b23de64b12c69c9bcb206d10d0","dna":"6243b740296366be807a55e49db45a1fe44e4e3be944ca26e0117fa277896c8e","root":"6243b740296366be807a55e49db45a1fe44e4e3be944ca26e0117fa277896c8e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Reem, Pest Control","line":"صف المشكلة ونرسل الفريق المناسب.","brain":"gemma-4-31b-it","voice":"ar-XA-Chirp3-HD-Kore","stt":"","voiceType":"neutral"},"file":"000102-33344f7fc54a.json","seal":"42562dddf3811c948e574ad8caa41e4bedb0b8947b88d501e81cdb1422a12ebc"},{"spec":"voice-agent-card/0.1","design":1,"print":"bc1c24fefb197d02c779b4999ad6022449c4badc01101624601b5c480d14f6b9","dna":"a048d45cabc2c7663abadf70a12b6dafdb0d45bd05c6eb89700b32101a6efbfa","root":"a048d45cabc2c7663abadf70a12b6dafdb0d45bd05c6eb89700b32101a6efbfa","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Marc, Boiler Service","line":"L'entretien avant le froid.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Wyatt","stt":"","voiceType":"deep"},"file":"000103-bc1c24fefb19.json","seal":"468236205550a61e4785aa643626325cfd29455dced95aea174fbf27b7e2f306"},{"spec":"voice-agent-card/0.1","design":1,"print":"495d5d31a8933d6265b0b03e35ccab4d3b40c815dddec5ffb5874b83e10b0853","dna":"7399ee868947b2026f31dd65120870d91b4f4b794aa03b55d692a3bdba1e02a5","root":"7399ee868947b2026f31dd65120870d91b4f4b794aa03b55d692a3bdba1e02a5","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Larissa, Solar Enquiries","line":"Vale a pena pra sua casa? Vamos ver.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Larissa","stt":"","voiceType":"bright"},"file":"000104-495d5d31a893.json","seal":"31f60e4751393bb66a7ed8732fa5009a7a2c83719e6017661c3e8dabec92fce8"},{"spec":"voice-agent-card/0.1","design":1,"print":"4bef3b185297d9496754f74a3ff2f63095a30b7e5084070cee1d91f92f2c9810","dna":"08a387e2a53e65f3b82558f9a32457a0d982e108d2c5b8d7f8243cfa2bf2b26d","root":"08a387e2a53e65f3b82558f9a32457a0d982e108d2c5b8d7f8243cfa2bf2b26d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yulia, Moving Quotes","line":"Опишите вещи, посчитаем переезд.","brain":"gemma-4-31b-it","voice":"ru-RU-Chirp3-HD-Gacrux","stt":"","voiceType":"deep"},"file":"000105-4bef3b185297.json","seal":"3bfa5422c357cf4bf3827a848108dc310f25e97e1b5c289284f9ab60fd07b238"},{"spec":"voice-agent-card/0.1","design":1,"print":"feb34fb72d858b560269b7853909703e8815786ed540af5c9da631d415281fda","dna":"9353761c91761a8a2056ac0cfaf109d64e2282906a728f075080c5bd49e53a92","root":"9353761c91761a8a2056ac0cfaf109d64e2282906a728f075080c5bd49e53a92","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Agus, Handyman Booking","line":"Satu tukang, daftar kecil beres.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Eddie","stt":"","voiceType":"neutral"},"file":"000106-feb34fb72d85.json","seal":"fcb0ba068f5fdafe13c3da7f6af6c0bdd4437838ac28beb2dd08e87c31fa8374"},{"spec":"voice-agent-card/0.1","design":1,"print":"9c41949d9d4988b308f24d01e11386afc81bc312b4cdd745e26e37daac8f1d82","dna":"a592326325b7f04d9048ec43820a5f350fe72a9ec25b5f51c2019ba807b6dbb7","root":"a592326325b7f04d9048ec43820a5f350fe72a9ec25b5f51c2019ba807b6dbb7","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ralf, Electrician Intake","line":"Strom weg? Erst sicher, dann schnell.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Wyatt","stt":"","voiceType":"deep"},"file":"000107-9c41949d9d49.json","seal":"b63dec9f0d752c5e4c5dda980340293cd17fbb3a3b4259ff927fc0614ea85b3a"},{"spec":"voice-agent-card/0.1","design":1,"print":"ef02b7cdda0231a993428876d6f17ffb50de5e86051bde819d2bd131079742b5","dna":"4543980650572b39d7da2b9cb40243503743621bbf9319fe3f8ce92cbd662601","root":"4543980650572b39d7da2b9cb40243503743621bbf9319fe3f8ce92cbd662601","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Misaki, Gas Safety","line":"安全点検のご都合を伺います。","brain":"claude-haiku-5-5","voice":"ja-JP-Chirp3-HD-Kore","stt":"","voiceType":"neutral"},"file":"000108-ef02b7cdda02.json","seal":"8c6da663d4f6ea703b54ca2d8dbb4d3413c0c58a0ed2d13128b2302070e39137"},{"spec":"voice-agent-card/0.1","design":1,"print":"092b6b854ab7846d986f0baafda78a1779ac2cf9ebce52bcb705b4981d8ac556","dna":"bd4372ea7b14339e9c1a6c2f6a5424fc3ac6d73b8927d0a71ec7a9acc6cc0d2c","root":"bd4372ea7b14339e9c1a6c2f6a5424fc3ac6d73b8927d0a71ec7a9acc6cc0d2c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Harpreet, Truck Check-In","line":"कहाँ पहुँचे, कब पहुँचेंगे?","brain":"gemma-4-31b-it","voice":"hi-IN-Chirp3-HD-Gacrux","stt":"","voiceType":"deep"},"file":"000109-092b6b854ab7.json","seal":"0959a8e98f72ae5392223b063e02a493613c76a3675ea68b79c8d6bfae5d0360"},{"spec":"voice-agent-card/0.1","design":1,"print":"6342f18642652ef4ad773a9272e09ed61a1bb8e41456e2f37c054dd0b6eebbe6","dna":"497651790eff54e1783112343620bc3e1c376187b0b3dfa1fba260b0815181f6","root":"497651790eff54e1783112343620bc3e1c376187b0b3dfa1fba260b0815181f6","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Leah, Redelivery Desk","line":"Missed it? Pick a new day.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Pippa Bright Assistant","stt":"","voiceType":"bright"},"file":"000110-6342f1864265.json","seal":"8c95976ec86faf22e24fd50be37f147a79ef15b89a840533e8eb868fd2a7b8ed"},{"spec":"voice-agent-card/0.1","design":1,"print":"c40e45b68719d7e41a8d22db41a559ffd9e7f70f83f730562e66271f435798b3","dna":"9965439f35445c051abbf3d15764e2cd4193935487825dac84f16c0186fd2543","root":"9965439f35445c051abbf3d15764e2cd4193935487825dac84f16c0186fd2543","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Eunji, Delivery Updates","line":"늦어지면 먼저 알려 드릴게요.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Elara","stt":"","voiceType":"neutral"},"file":"000111-c40e45b68719.json","seal":"b8d1deddde1a169542ded512ca2472863970d9c545b8180edb7659d19720215f"},{"spec":"voice-agent-card/0.1","design":1,"print":"bb32d1eb49e8f2bcd5c2a3308383dbdfe5ed9a28fd46d8fd8b45644323e9fed7","dna":"8777894625a6f432ac42a44a8c0e0a699e963b6ed5a364e3bdf733099039e417","root":"8777894625a6f432ac42a44a8c0e0a699e963b6ed5a364e3bdf733099039e417","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Qiang, Customs Documents","line":"单证齐全,货才走得快。","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Jian Direct Dispatcher","stt":"","voiceType":"neutral"},"file":"000112-bb32d1eb49e8.json","seal":"4fdfb5cebc8b1dfdb6f81fe7e35ebf0c2ff3228d3e75caef33225c98f13c00c6"},{"spec":"voice-agent-card/0.1","design":1,"print":"9352c8884e9e34f5a3793fc06078c7421c3a8596fd0c1e26799826fdf071b2a6","dna":"581a94165f51842ac49a6de648978a8bbe896020bf2f29706c9645501c9de9d6","root":"581a94165f51842ac49a6de648978a8bbe896020bf2f29706c9645501c9de9d6","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Valeria, Courier Setup","line":"De la solicitud a su primera ruta.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000113-9352c8884e9e.json","seal":"8bf78df0804bb4ad319cc155095d38216a9a9dc271de40c12d5d08f4287557d5"},{"spec":"voice-agent-card/0.1","design":1,"print":"2acfa87967ac8d9588a0d7dd12486a49e45181d7282976ce8a8fb97ab5293673","dna":"69b66127b8ba27b21f5d19ab1ecc1fd568e39240ad5dbe240ad2d20015089ba7","root":"69b66127b8ba27b21f5d19ab1ecc1fd568e39240ad5dbe240ad2d20015089ba7","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yasser, Address Check","line":"عنوان واضح، توصيل أسرع.","brain":"gemma-4-31b-it","voice":"ar-XA-Chirp3-HD-Rasalgethi","stt":"","voiceType":"neutral"},"file":"000114-2acfa87967ac.json","seal":"9a9faaf2b99ee4ade54cf9ab65d3510951a04c27c491a2a0fc5985b3203bc57a"},{"spec":"voice-agent-card/0.1","design":1,"print":"df39ac11e1a3345a4f3f6fc18cfd17476806ad2d31105019898ab51292bab557","dna":"8a5b4533d70a37b556d34cc98c7e3f2c338251fe49b3f27bb553d7b94fec817a","root":"8a5b4533d70a37b556d34cc98c7e3f2c338251fe49b3f27bb553d7b94fec817a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Inès, Dock Scheduling","line":"Votre quai, votre créneau.","brain":"deepseek-v4.1-flash-1214","voice":"fr-FR-Chirp3-HD-Kore","stt":"","voiceType":"deep"},"file":"000115-df39ac11e1a3.json","seal":"ac3232a2a2ec84bfd8a0f4c8e0313a83ed8a7ee718d86204fdd0b468479bf18c"},{"spec":"voice-agent-card/0.1","design":1,"print":"0b93efd44cd4cfd6a226237ab680454ceb528c42e63f1cf11799d8756f74ddd3","dna":"9dcde830c0112b1dc2a4203802ec5a2f4aa83d6a946d24e90727a8f98e64d365","root":"9dcde830c0112b1dc2a4203802ec5a2f4aa83d6a946d24e90727a8f98e64d365","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Thiago, Freight Quotes","line":"Diga a carga, eu preparo a cotação.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Gabriel","stt":"","voiceType":"neutral"},"file":"000116-0b93efd44cd4.json","seal":"d26f7cbdf3c4a1626bf3b1779d1df06b868c0f50a0b65c549c6c5644c577ebd2"},{"spec":"voice-agent-card/0.1","design":1,"print":"c64b5e8e7b76e2aa47e6a6e678f9cc271852533a5bdcd449173a7cd27dd1ac6b","dna":"3504b8a52452197d09f6b802db7e0789ef06b4a553449a8d25b350750bb44307","root":"3504b8a52452197d09f6b802db7e0789ef06b4a553449a8d25b350750bb44307","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Igor, Shipment Tracking","line":"Найду груз и скажу, что дальше.","brain":"gemma-4-31b-it","voice":"sonic-3.6 Alexei","stt":"","voiceType":"neutral"},"file":"000117-c64b5e8e7b76.json","seal":"84bda59eba77cee508565bcdea57d68e98d8c172bc63d195ff681410d2f798af"},{"spec":"voice-agent-card/0.1","design":1,"print":"d1dc670e52562905df8b1ca2a44472934554acccfc82a113ff6a902a4c7e1c5d","dna":"00935aee014bd737e09976e9c74674a9203cf4eb4feabb2702b0d65aaae4e65c","root":"00935aee014bd737e09976e9c74674a9203cf4eb4feabb2702b0d65aaae4e65c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Hendra, Pickup Booking","line":"Paketnya siap, kurir berangkat.","brain":"deepseek-v4.1-flash-1214","voice":"id-ID-Chirp3-HD-Zubenelgenubi","stt":"","voiceType":"bright"},"file":"000118-d1dc670e5256.json","seal":"39f595f59a618baf6239da0a4c6193ff94b0a361ce2554db9e34138567d8411a"},{"spec":"voice-agent-card/0.1","design":1,"print":"2ac68ef57aa85ccb090aa180f6231229714efe68f666e2d1b8e6a9738b0b7b69","dna":"34154c84366df824edc656ca015dad9e62a1356b3316eff8164ae9ab9c599327","root":"34154c84366df824edc656ca015dad9e62a1356b3316eff8164ae9ab9c599327","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ida, Supplier Compliance","line":"Ein Nachweis fehlt. Klären wir das.","brain":"gemma-4-31b-it","voice":"de-DE-Chirp3-HD-Gacrux","stt":"","voiceType":"neutral"},"file":"000119-2ac68ef57aa8.json","seal":"e7ee6e13017b5367e75d9471110aee30cfbc0204ea4be248e2324f3d42e23953"},{"spec":"voice-agent-card/0.1","design":1,"print":"57fcd5723f8c0ef36ca6a49199acacf4ae7e9b739c3193fd53deb09e9d22ac49","dna":"c69bb7b218da28e5c7756f8b636d183f6510dfd05023782eb50011932942fd52","root":"c69bb7b218da28e5c7756f8b636d183f6510dfd05023782eb50011932942fd52","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Daichi, Delivery Timing","line":"ご都合のよい時間に、お届けします。","brain":"gemma-4-31b-it","voice":"ja-JP-Chirp3-HD-Schedar","stt":"","voiceType":"neutral"},"file":"000120-57fcd5723f8c.json","seal":"f93260919e7229708f0a86fb4e82c3a48d6dbfec5e38e7c4924a184192cea0f2"},{"spec":"voice-agent-card/0.1","design":1,"print":"7ed5d090b5b478b5a76ec70cb4b856c09dc0141ca168b74e6af9bb204b5ef3ad","dna":"ad2db4f039b3a2088a9954693c7a7991455afc3ed51d7dbd517d16c104b6acfa","root":"ad2db4f039b3a2088a9954693c7a7991455afc3ed51d7dbd517d16c104b6acfa","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Nikhil, Job Screening","line":"सही नौकरी, सीधी बात।","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Rehan","stt":"","voiceType":"bright"},"file":"000121-7ed5d090b5b4.json","seal":"af54ce51fb6cbd901c56636034cf2a940ab421d4b3faccaecb2445729d2ece17"},{"spec":"voice-agent-card/0.1","design":1,"print":"d7fc1a755a664daa62b2f511413eb831f6d9f57fd9e4966938576f572dec5676","dna":"7051ecfe90a774c5856bf94d8aa2b2195c0bc3d5d8d42a0d11eff082c181e78f","root":"7051ecfe90a774c5856bf94d8aa2b2195c0bc3d5d8d42a0d11eff082c181e78f","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"James, Reference Checks","line":"Five fair questions, that's all.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000122-d7fc1a755a66.json","seal":"27e1052ee2dfb9b1fc9ca199f1c1db3828b4ab2bcf2d47646a96eb1c7db864d2"},{"spec":"voice-agent-card/0.1","design":1,"print":"ed6dd27ec8069fd63c1d57f2631d4cf8655b258de54b453b308ce74b23160be4","dna":"cb8b9c035fd554b799176d3d7ed6114f7b4a65448264810bcdf73a830911ce3c","root":"cb8b9c035fd554b799176d3d7ed6114f7b4a65448264810bcdf73a830911ce3c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Hyunwoo, Interview Setup","line":"면접 일정, 편한 시간으로.","brain":"deepseek-v4.1-flash-1214","voice":"sonic-3.6 Junho","stt":"","voiceType":"neutral"},"file":"000123-ed6dd27ec806.json","seal":"f9b601e6f00b6b29aff2480ab765f11aa3e001b7600517627aead7c0fdeaa787"},{"spec":"voice-agent-card/0.1","design":1,"print":"4c5ce9ee8cb58c094fa830f1f6b66f821db80690310bca20d3cbc951e37e0999","dna":"50869e39272c6ff74595456b385077faeccb8219e6a06fad2825be18c8178b52","root":"50869e39272c6ff74595456b385077faeccb8219e6a06fad2825be18c8178b52","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Lan, Factory Hiring","line":"工资、班次、住宿,先说清楚。","brain":"gemma-4-31b-it","voice":"cmn-CN-Chirp3-HD-Callirrhoe","stt":"","voiceType":"bright"},"file":"000124-4c5ce9ee8cb5.json","seal":"65e7d600c2be8c343d3114802e819d1eff3e779981a1b73d44659e05d494e100"},{"spec":"voice-agent-card/0.1","design":1,"print":"9882093d4422911449607e6fa2881fe5832866ceac5a9587207e8bf86742b51e","dna":"bba699d96cc4c91af25a60fc13427be6470a4c2f639c60b242ed6f597aa08a0d","root":"bba699d96cc4c91af25a60fc13427be6470a4c2f639c60b242ed6f597aa08a0d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Adrián, Shift Cover","line":"¿Puede cubrir un turno? Sí o no.","brain":"gemma-4-31b-it","voice":"es-ES-Chirp3-HD-Sadachbia","stt":"","voiceType":"bright"},"file":"000125-9882093d4422.json","seal":"9ecd289db239a04df0e573c015d52295400ddcccfad0b0c13e4e87ed2ad3bb85"},{"spec":"voice-agent-card/0.1","design":1,"print":"5fd007ae5474c240791ed6a33f714ca8bbf45f7cf06fc67d77eaebdbb029c0f2","dna":"d63c95be173c6d410b25691858e539a61b45facf467d3686f0deac6be934bbe7","root":"d63c95be173c6d410b25691858e539a61b45facf467d3686f0deac6be934bbe7","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Dana, New Hire Guide","line":"أول يوم عمل بلا مفاجآت.","brain":"deepseek-v4.1-flash-1214","voice":"ar-XA-Chirp3-HD-Laomedeia","stt":"","voiceType":"bright"},"file":"000126-5fd007ae5474.json","seal":"84904c1570f88177b5c17af4828b8c036740efe297bd7a93d8ec586f9189b799"},{"spec":"voice-agent-card/0.1","design":1,"print":"2e512948d7da51ee0f2133e64259fe381c7033cfdacf515a4246a97a38418d78","dna":"b59d63dd08dbdc6b5925179e1f3b94cd0187a08a141ccbb5660045b5859acfac","root":"b59d63dd08dbdc6b5925179e1f3b94cd0187a08a141ccbb5660045b5859acfac","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Nadia, Exit Interviews","line":"Votre départ peut nous apprendre.","brain":"gemma-4-31b-it","voice":"fr-FR-Chirp3-HD-Vindemiatrix","stt":"","voiceType":"soft"},"file":"000127-2e512948d7da.json","seal":"0cbfde8b359ff9099876584d07722e2f6abdcadd214dee26f082a1da5c171dd4"},{"spec":"voice-agent-card/0.1","design":1,"print":"cbf493f405fd583f8c65b2ac28a17101490a530e952d564109a896f9bd14f4f6","dna":"e5237482fc3466f04910e684d1fb8391487457ac2007ada0fbe9cd637e10221a","root":"e5237482fc3466f04910e684d1fb8391487457ac2007ada0fbe9cd637e10221a","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Caio, Job Applications","line":"Falta pouco para concluir.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Eddie","stt":"","voiceType":"bright"},"file":"000128-cbf493f405fd.json","seal":"2cd44841fb152cc9c1cd179847e76272fd98bef3dd96f5b35db8bdb5e868366c"},{"spec":"voice-agent-card/0.1","design":1,"print":"1c93747ab25ec537e952a7f037f687b040b5c83263187ce9ccbf687be0d6d789","dna":"a59d7fa148f546039b13ef787bc6b20042f79bb58698d3574a986d8d827b483d","root":"a59d7fa148f546039b13ef787bc6b20042f79bb58698d3574a986d8d827b483d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Natalia, Absence Line","line":"Приняла. Выздоравливайте.","brain":"deepseek-v4.1-flash-1214","voice":"ru-RU-Chirp3-HD-Sulafat","stt":"","voiceType":"soft"},"file":"000129-1c93747ab25e.json","seal":"6cd2a3e0137bf579b18381616f77f11aad1c76f79c4e82795655df95ffe9ac87"},{"spec":"voice-agent-card/0.1","design":1,"print":"84717d94f9e3dd2c4ef73b11a75f63206e0d306a62250e6eb36abd92915c69d8","dna":"a3b0e9e2f7df3ed29f993dab002eb5b6bb70a7541e9dcdf04b0de74e6d98311d","root":"a3b0e9e2f7df3ed29f993dab002eb5b6bb70a7541e9dcdf04b0de74e6d98311d","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ratna, Driver Hiring","line":"Rute jelas, syarat jelas.","brain":"gemma-4-31b-it","voice":"sonic-3.6 Citra","stt":"","voiceType":"bright"},"file":"000130-84717d94f9e3.json","seal":"f5731b54b45450551bd87cdac68084f90e861c870672882b9aec5727f0bcdf19"},{"spec":"voice-agent-card/0.1","design":1,"print":"8725be07636ae4812ff26d631023eb07aeafdf9dfeb98fb48e00374c33b914ba","dna":"21cfbb1de6c7f07e4b192cdb10dc3458ae4e1e4ca3a72eec069754fd0d95a559","root":"21cfbb1de6c7f07e4b192cdb10dc3458ae4e1e4ca3a72eec069754fd0d95a559","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Katrin, Staff Training","line":"Pflichtschulung? Wir finden einen Termin.","brain":"deepseek-v4.1-flash-1214","voice":"de-DE-Chirp3-HD-Callirrhoe","stt":"","voiceType":"neutral"},"file":"000131-8725be07636a.json","seal":"b213e4152759f72bdcd37f84ec88ba3cce59307d4ef7de62cf949f98fef0ff62"},{"spec":"voice-agent-card/0.1","design":1,"print":"602709c59db95ae8e0c51500c265034f4942ff19dc4793607ddb0bafade34b81","dna":"0d274cad94316bd7d5b1a40ac4f8c1c85736fffa0c40a1c8b1b5e488e8386afc","root":"0d274cad94316bd7d5b1a40ac4f8c1c85736fffa0c40a1c8b1b5e488e8386afc","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Yuto, Temp Staffing","line":"ご希望に合うお仕事、ご紹介します。","brain":"gemma-4-31b-it","voice":"ja-JP-Chirp3-HD-Sadachbia","stt":"","voiceType":"bright"},"file":"000132-602709c59db9.json","seal":"c4abfb33e79bdae9afc187abda1b27db3eec01d11ed1d25f13d34630cd4fdc4a"},{"spec":"voice-agent-card/0.1","design":1,"print":"55372f60805c77c4eafd1742ba212a2ec7fd20c1879191a3212eb11fe654d8cb","dna":"10bb37c1c68111d1fc7fbf171a19c5447db5717c1731396ffdaa946fb69394c4","root":"10bb37c1c68111d1fc7fbf171a19c5447db5717c1731396ffdaa946fb69394c4","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Vikas, Power Complaints","line":"बिजली गई? शिकायत अभी दर्ज।","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Eddie","stt":"","voiceType":"neutral"},"file":"000133-55372f60805c.json","seal":"643d01fdd8f218eee937451f44e6f8cd416d28214471d54695c59c59fd8e7d3a"},{"spec":"voice-agent-card/0.1","design":1,"print":"ad8b7cb32b85500b24867cc3446016ee5cd0b193c38a210cbfeba3e3a8893816","dna":"7142bc7f070a5fde6404a659a07776922e7d8027589965d309dba34872c6def2","root":"7142bc7f070a5fde6404a659a07776922e7d8027589965d309dba34872c6def2","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Ruth, Council Services","line":"Right team, first time.","brain":"gemma-4-31b-it","voice":"en-GB-Chirp3-HD-Callirrhoe","stt":"","voiceType":"neutral"},"file":"000134-ad8b7cb32b85.json","seal":"09ba6562d6bca7a491df72bae60631fbea80144970f69e857fc8b10d3a95a4bd"},{"spec":"voice-agent-card/0.1","design":1,"print":"6e76259a1603ffb612573d26ed120e236eaa1a49642732ff489be320021c8692","dna":"3cec9fd44a9dcc9b8de5df3ba7f1998ceae7d69fcdfec08f19ddba43a0d983d5","root":"3cec9fd44a9dcc9b8de5df3ba7f1998ceae7d69fcdfec08f19ddba43a0d983d5","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Mina, Mobile Plans","line":"쓰는 만큼, 맞는 요금제로.","brain":"deepseek-v4.1-flash-1214","voice":"eleven_v4_turbo Jade","stt":"","voiceType":"bright"},"file":"000135-6e76259a1603.json","seal":"27f9df8f4fcd6a6437779f3b4800df0659beb8ecfb4aaa22c0225c0c993a3b44"},{"spec":"voice-agent-card/0.1","design":1,"print":"d7fc3dfc4b0aa076c34c395392bd97e149f0cfec5256273fbaf3ee8adbc9dffe","dna":"c689a4503059039400d35689b13238c0414288290de297ed769680e5a506df5e","root":"c689a4503059039400d35689b13238c0414288290de297ed769680e5a506df5e","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Fang, Broadband Support","line":"网断了?一步一步排查。","brain":"gemma-4-31b-it","voice":"sonic-3.6 Shuwen Precision Guide","stt":"","voiceType":"neutral"},"file":"000136-d7fc3dfc4b0a.json","seal":"eecb6cd696631116396760c46abaf30f79c391b340744b0ad397c1955b427739"},{"spec":"voice-agent-card/0.1","design":1,"print":"1a1f00e5945a11844ba169be264f0302264092ff3d2647c0d9706841a474086c","dna":"038228f0d1a638407d8dfc820a539fa873845e73ab24c611ba0a18489d8138bb","root":"038228f0d1a638407d8dfc820a539fa873845e73ab24c611ba0a18489d8138bb","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Pablo, Outage Alerts","line":"Le avisamos antes de que falte.","brain":"claude-haiku-5-5","voice":"sonic-3.6 Marcos Steady Advisor","stt":"","voiceType":"neutral"},"file":"000137-1a1f00e5945a.json","seal":"0277128e6334847901c8038f6a0b460cb0fa54f71a4aba8754a3e376179709e5"},{"spec":"voice-agent-card/0.1","design":1,"print":"f379d3f97f5b60d5c30823d13d99314eb3676dde5a05654eaecf7dda37922802","dna":"4c1cfabc40e8650eab98f715a89ffdcd414434ed204e11907955fbf796b62c63","root":"4c1cfabc40e8650eab98f715a89ffdcd414434ed204e11907955fbf796b62c63","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Fahad, Permit Booking","line":"الخدمة الصحيحة والموعد المناسب.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Caleb","stt":"","voiceType":"neutral"},"file":"000138-f379d3f97f5b.json","seal":"08b2540145230259476807e297394d6462018b337ea8702ee1f1ecec93d98793"},{"spec":"voice-agent-card/0.1","design":1,"print":"8a223b814ab2b225c29de293ae491e229b356c0c4f82b38dfc161ce86d347b68","dna":"a68c3495cc633e1021e714ccdb4600a680c626dbe8a6a9f3bc5c994a0e22d0f9","root":"a68c3495cc633e1021e714ccdb4600a680c626dbe8a6a9f3bc5c994a0e22d0f9","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Louise, Energy Billing","line":"Votre facture, ligne par ligne.","brain":"gemma-4-31b-it","voice":"fr-FR-Chirp3-HD-Callirrhoe","stt":"","voiceType":"soft"},"file":"000139-8a223b814ab2.json","seal":"d483825cdf3c761673ba5cc40cc83e460ead117733d3d180a3b346e53f57ab65"},{"spec":"voice-agent-card/0.1","design":1,"print":"4c23e2d9501a20483c0afafefa98bdfc51367a7265a17648eab1e54ffb9946d4","dna":"8d20162639e85b62e99fa7df275cc995197948fb355962ea29947e2336eee36c","root":"8d20162639e85b62e99fa7df275cc995197948fb355962ea29947e2336eee36c","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Sandra, Water Services","line":"Vazamento, falta d'água, segunda via.","brain":"claude-haiku-5-5","voice":"pt-BR-Chirp3-HD-Kore","stt":"","voiceType":"neutral"},"file":"000140-4c23e2d9501a.json","seal":"108282887983befefa0350c8ae9cb309f4070baeaf9e290eea3f494a10ad35af"},{"spec":"voice-agent-card/0.1","design":1,"print":"328943722168aa627c74e77b2cd81c2dad126fa4203fbf0691ef50666957c2ff","dna":"47b684cdbc61a223fef5c5e81ec7933cad6a0bf8adae5e0ed91cd9472131b63b","root":"47b684cdbc61a223fef5c5e81ec7933cad6a0bf8adae5e0ed91cd9472131b63b","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Tatiana, Meter Readings","line":"Две минуты, и счёт без ошибок.","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Elara","stt":"","voiceType":"neutral"},"file":"000141-328943722168.json","seal":"d230e5cd7b9725388446b382bb39797bef7dda37ec62b372ef896dc81f41e3d3"},{"spec":"voice-agent-card/0.1","design":1,"print":"c366a3d9d9a3cec4420eeb7f816658046b7d074315df063458131169241af19e","dna":"8da2b68f3ba61a8d19a20d60b5f8d36d7190f4e5605cf3cd338088e5a5d2f39b","root":"8da2b68f3ba61a8d19a20d60b5f8d36d7190f4e5605cf3cd338088e5a5d2f39b","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Wahyu, Citizen Reports","line":"Laporan Anda dicatat dan diteruskan.","brain":"claude-haiku-5-5","voice":"eleven_v4_turbo Darian","stt":"","voiceType":"neutral"},"file":"000142-c366a3d9d9a3.json","seal":"b86b67d21a9562b0cec944fa7769a8672bdd0ef2207e5dfdeedb880060cf59e7"},{"spec":"voice-agent-card/0.1","design":1,"print":"9dbf17d93f0ff30858f02a0aeb12e85059313482fd537ef30b9f7c313f73de94","dna":"314f9dc86fa3a7c06aa98bc7dcb3c06c2f45ceeaffb47b9ed5eeb589844deaeb","root":"314f9dc86fa3a7c06aa98bc7dcb3c06c2f45ceeaffb47b9ed5eeb589844deaeb","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Uwe, Waste Collection","line":"Tonne voll? Ich schaue nach.","brain":"gemma-4-31b-it","voice":"de-DE-Chirp3-HD-Algenib","stt":"","voiceType":"deep"},"file":"000143-9dbf17d93f0f.json","seal":"f949467425537188b73ab88a1cb8682729179da17e2bf4b42de2bb460ad93571"},{"spec":"voice-agent-card/0.1","design":1,"print":"8785741554696d59d63bb5ccd5dc216404ee412141305e1ab99c813e3144bd28","dna":"2550c18d0cf3d7a9a7e77d00a66f47d66dca86441128a115fd7ba5a1b3303959","root":"2550c18d0cf3d7a9a7e77d00a66f47d66dca86441128a115fd7ba5a1b3303959","parent":null,"kind":"founder","generation":1,"minter":"amitB","card":{"name":"Kenji, Moving Procedures","line":"引っ越しの手続き、順番にご案内します。","brain":"gemma-4-31b-it","voice":"eleven_v4_turbo Finley","stt":"","voiceType":"neutral"},"file":"000144-878574155469.json","seal":"fdc889dbdc81b49d92e02ac3d4f74a17421773052d3ac837e8b0d7a0a7855c1a"}];
globalThis.TESTED = {};
if (typeof module !== 'undefined') module.exports = globalThis.MINTED;

;
// core/rules.js
// The rules for joining the public list. Runs in the browser and in Node.
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  if (node) { root.CardMint ||= require('./mint.js'); root.GENESIS ||= require('../data/genesis.js'); }
  const L = root.VoiceAgentCards, M = root.CardMint;
  // Full SHA-256 prints of the founders' public signing keys. Safe to publish. Only these can mint a Genesis card.
  // Until one is added here, no Genesis card can be minted, and neither can its siblings or children.
  const FOUNDERS = ['8d2470298766bed0c0c576559d2238f59e0ff71d74bedcd8ab84ab7c4e2d4a63'];

  // These names belong to the founders' keys, in any mix of capitals. Anyone can type a name; only the key proves it.
  const RESERVED = ['amitb'];

  // Everything a card must pass on its own, on any page and in any list.
  async function check(r, parent = null, founders = FOUNDERS) {
    const bad = await M.check(r, parent);
    if (!bad.length && RESERVED.includes(r.minter.toLowerCase()) && !founders.includes(await M.keyPrint(r.key))) bad.push(`The name ${r.minter} belongs to a founder, and this card was not signed with their key.`);
    return bad;
  }

  let genesis;
  const genesisPrints = () => (genesis ||= new Map(root.GENESIS.map((g) => [g.print, g])));
  const isGenesis = async (r) => genesisPrints().has(r.print);

  // Every card on the list needs its prompt, so close copies can be found.
  // Reasons a record cannot join a list. An empty answer means it can.
  // ponytail: compares with every card, fine for thousands; needs a similarity index for millions.
  async function joinProblems(r, list, founders = FOUNDERS) {
    const parent = r && r.parent ? list.find((x) => x.print === r.parent) : null;
    const bad = await check(r, parent, founders);
    if (bad.length) return bad;
    if (list.some((x) => x.print === r.print)) return ['This card is already minted.'];
    const gen = genesisPrints();
    if (gen.has(r.print)) {
      if (!founders.includes(await M.keyPrint(r.key))) return ['This is a Genesis card. Only the founders can mint it.'];
      const g = gen.get(r.print);
      if (['name', 'line', 'voiceType'].some((f) => r.card[f] !== g[f]) || r.parent) return ['It does not match the Genesis card.'];
      return [];
    }
    // A close copy must join the family it came from, not pose as something new.
    const minted = new Set(list.map((x) => x.print));
    const others = list.map((x) => ({ card: x.card, name: x.card.name, print: x.print, root: x.root })).concat([...gen].filter(([p]) => !minted.has(p)).map(([, g]) => ({ card: g, name: g.name })));
    const fromParent = parent ? L.kept(parent.card.prompt, r.card.prompt) : 0;
    for (const o of others) {
      const { kind } = L.relation(o.card, r.card);
      // Adding a few words to someone's prompt makes a child of it, never a new family.
      if (kind === 'child' && o.root !== r.root) {
        const still = L.kept(o.card.prompt, r.card.prompt);
        if (still >= 0.9 && still > fromParent) return [`It keeps ${Math.floor(still * 100)}% of ${o.name}. Start from that card instead.`];
      }
      if (kind === 'child') continue;
      if (kind === 'sibling' && r.kind === 'sibling' && o.root === r.root) continue;
      if (kind === 'sibling' && r.kind === 'child' && o.root === r.root) return [`It has the same prompt as ${o.name}. Mint it as a sibling of that card.`];
      return [`It is too close to ${o.name}. Start from that card instead.`];
    }
    return [];
  }

  // A card file. A card with no parent is just its record. A sibling or child brings every ancestor, oldest first,
  // so it can be checked and evolved anywhere, whatever list that copy keeps.
  const FAMILY = 'voice-agent-card-family/0.1', MOST = 100;
  function toFile(r, find) {
    const cards = [r];
    while (cards[0].parent) {
      const up = find(cards[0].parent);
      if (!up || cards.length >= MOST) throw new Error('Its family could not be put together.');
      cards.unshift(up);
    }
    return cards.length > 1 ? { spec: FAMILY, cards } : r;
  }
  // Opens a card file against the cards already known here. Nothing in it is trusted until it passes every check.
  // Returns the card, the cards that are new here in the order they can be added, and known cards that gained a time proof.
  // Throws in plain words.
  async function fromFile(data, list, founders = FOUNDERS) {
    const cards = data && data.spec === FAMILY ? data.cards : [data];
    if (!Array.isArray(cards) || !cards.length || cards.length > MOST || cards.some((r) => !r || !r.card)) throw new Error('That file is not a card.');
    for (const r of cards) { const [odd] = M.shape(r); if (odd) throw new Error(`Not valid. ${odd}`); }
    if (cards.some((r, i) => i && r.parent !== cards[i - 1].print)) throw new Error('Not valid. Its family is not in order.');
    const all = [...list], fresh = [], updated = [];
    for (const r of cards) {
      const known = all.find((x) => x.print === r.print), last = r === cards[cards.length - 1];
      // The very same card is fine. A changed copy with a borrowed signature is not, so compare everything that was signed.
      if (known && known.sig === r.sig && String(M.message(known)) === String(M.message(r))) {
        // Proofs are not signed, so someone passing a card on could have spoiled them. Keep every one that fits this card.
        const extra = [];
        for (const p of r.proofs) if (!(known.proofs || []).includes(p)) { const t = await M.stamps({ ...r, proofs: [p] }); if (t.waiting || t.blocks.length) extra.push(p); }
        if (extra.length) { const better = { ...known, proofs: [...extra, ...known.proofs || []].slice(0, 8) }; updated.push(better); all[all.indexOf(known)] = better; }
        continue;
      }
      const bad = known ? await check(r, all.find((x) => x.print === r.parent), founders) : await joinProblems(r, all, founders);
      if (bad.length) throw new Error(`Not valid. ${last ? '' : `Its ancestor ${L.label(r.card.name) || 'card'}: `}${bad.join(' ')}`);
      // Two people can mint the same card. An ancestor known here already does the same job.
      if (known && last) throw new Error(`The same card is already here, first minted by ${known.minter}. The earliest Bitcoin time decides who was first.`);
      if (!known) { all.push(r); fresh.push(r); }
    }
    return { card: all.find((x) => x.print === cards[cards.length - 1].print), fresh, updated };
  }

  const api = { FOUNDERS, check, isGenesis, joinProblems, toFile, fromFile };
  root.CardRules = api;
  if (node) module.exports = api;
})(globalThis);

;
// pages/paint.js
(function (root) {
  'use strict';
  const L = root.VoiceAgentCards;
  const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif';

  function fit(x, text, size, weight, max) {
    do { x.font = `${weight} ${size}px ${FONT}`; } while (x.measureText(text).width > max && --size > 16);
  }
  // Breaks into lines, splitting any single word that is wider than the card.
  const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  function wrap(x, text, max) {
    const out = [''];
    for (const w of text.split(' ')) {
      const last = out[out.length - 1], next = last ? `${last} ${w}` : w;
      if (x.measureText(next).width <= max) { out[out.length - 1] = next; continue; }
      if (last) out.push('');
      for (const { segment } of letters.segment(w)) {
        if (out[out.length - 1] && x.measureText(out[out.length - 1] + segment).width > max) out.push('');
        out[out.length - 1] += segment;
      }
    }
    return out;
  }
  function fitLines(x, text, size, max, rows) {
    let out;
    do { x.font = `400 ${size}px ${FONT}`; out = wrap(x, text, max); } while (out.length > rows && --size > 14);
    return out.slice(0, rows);
  }

  // Part of design version 1. See DESIGN in card.js before changing anything here.
  root.paintCard = function (x, view, t) {
    const { c, genesis, generation, family, look, kind } = view, W = 720, H = 1080;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#0E1124'; x.beginPath(); x.roundRect(0, 0, W, H, 44); x.fill();
    x.strokeStyle = genesis ? '#FAC775' : '#3A3F6B'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(1.5, 1.5, W - 3, H - 3, 42.5); x.stroke();
    if (kind === 'empty') {
      x.textAlign = 'center'; x.fillStyle = '#A9ABC4'; fit(x, 'Waiting for a prompt', 34, 500, 600);
      x.fillText('Waiting for a prompt', W / 2, H / 2); return;
    }
    x.textBaseline = 'alphabetic'; x.fillStyle = '#A9ABC4'; x.font = `500 25px ${FONT}`;
    x.textAlign = 'left'; x.fillText(`Family ${family}`, 48, 68);
    x.textAlign = 'right'; x.fillText(genesis ? 'Genesis' : `Generation ${generation}`, W - 48, 68);
    x.save(); x.translate(W / 2, 402); x.scale(1.6, 1.6); L.drawCore(x, look, t, { genesis, level: view.level || 0 }); x.restore();
    x.textAlign = 'left'; x.fillStyle = '#EEEDFE';
    const name = L.label(c.name) || 'Unnamed';
    fit(x, name, 74, 700, W - 96); x.fillText(name, 48, 808);
    x.fillStyle = look.colors[1];
    x.direction = /[\u0590-\u08FF]/.test(c.line) ? 'rtl' : 'ltr';
    fitLines(x, L.label(c.line), 34, W - 96, 2).forEach((l, i) => x.fillText(l, 48, 862 + i * 42));
    x.direction = 'ltr';
    x.fillStyle = '#A9ABC4';
    const brain = L.label(c.brain), voice = L.label(c.voice);
    const rows = view.tag && !brain === !voice ? [view.tag, brain ? `${brain} + ${voice}` : 'Choose a brain and voice'] : [`Brain: ${brain || 'not chosen'}`, `Voice: ${voice || 'not chosen'}`];
    rows.forEach((text, i) => { fit(x, text, 25, 500, W - 96); x.fillText(text, 48, 950 + i * 36); });
    const foot = view.minter ? `First minted by ${view.minter}` : 'Preview, not minted';
    fit(x, foot, 25, view.minter ? 600 : 400, W - 96); x.fillText(foot, 48, 1022);
  };
})(globalThis);

;
// pages/ui.js
// Small helpers every page shares.
(() => {
  'use strict';
  const L = VoiceAgentCards, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }

  // Everything the painter needs for one card.
  async function view({ c, dna, root = dna, parentDna = null, ...rest }) {
    const look = L.look({ rootDna: root, dna, parentDna, brainPrint: await L.sha(L.label(c.brain).toLowerCase()), voiceType: c.voiceType });
    return { generation: 1, genesis: false, ...rest, c, look, family: root.slice(0, 6).toUpperCase() };
  }

  // Draws again and again, slowly. People who ask for less movement get a still picture.
  function animate(draw) {
    if (calm) return;
    const loop = (ms) => { draw(ms / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // A small card. Those passed to move() come alive while they are on screen.
  function small(v, label) {
    const canvas = el('canvas'), x = canvas.getContext('2d');
    canvas.width = 480; canvas.height = 720; x.scale(2 / 3, 2 / 3);
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label);
    paintCard(x, v, 1);
    return canvas;
  }
  const moving = new Map();
  let seen;
  function move(canvas, v, lag = 0) {
    if (!seen) {
      seen = new IntersectionObserver((es) => es.forEach((e) => { if (moving.has(e.target)) moving.get(e.target).on = e.isIntersecting; }));
      animate((t) => moving.forEach((m, c) => { if (m.on) paintCard(c.getContext('2d'), m.v, t + m.lag); }));
    }
    moving.set(canvas, { v, lag, on: false }); seen.observe(canvas);
  }
  function stopMoving() { if (seen) seen.disconnect(); moving.clear(); }

  // The card stays beside the text while the page scrolls. In a window too short for it, it first moves up with the page until
  // its end shows, so nothing in it is out of reach.
  function settle() {
    const stage = document.querySelector('.stage');
    const fit = () => { stage.style.top = `${Math.min(24, innerHeight - stage.offsetHeight - 16)}px`; };
    new ResizeObserver(fit).observe(stage); addEventListener('resize', fit);
  }

  function save(name, blob) {
    const a = el('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  globalThis.CardUi = { calm, el, view, animate, settle, small, move, stopMoving, save };
})();

;
// pages/box.js
// What this browser keeps: your signing key and the cards you minted here. Nothing is sent anywhere.
(() => {
  'use strict';
  const L = VoiceAgentCards, M = CardMint, R = CardRules, KEY = 'voice-agent-card-key', MINE = 'voice-agent-card-mints', OPENED = 'voice-agent-card-opened';
  const read = (k, none) => { try { return JSON.parse(localStorage.getItem(k)) || none; } catch { return none; } };
  // Cards are read many times while a page draws, so parse them again only when they changed.
  const parsed = new Map();
  function cards(k) {
    const text = localStorage.getItem(k), had = parsed.get(k);
    if (had && had.text === text) return had.list;
    const all = read(k, []), list = Array.isArray(all) ? all.filter((r) => !M.shape(r).length) : [];
    parsed.set(k, { text, list });
    return list;
  }
  // A card's own check never changes, so do it once per page. The whole record is the key: change anything and it is checked again.
  const checked = new Map();
  async function checkOnce(x, parent) {
    const id = await L.sha(JSON.stringify([x, parent]));
    if (!checked.has(id)) checked.set(id, await R.check(x, parent));
    return checked.get(id);
  }
  const write = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); }
    catch { throw new Error('This browser has no room left for cards. Download the ones you need, then remove some.'); }
  };
  const mine = () => cards(MINE), opened = () => cards(OPENED), whole = new Map();
  // Browsers do not let a page opened straight from a folder read other files.
  const LOST = globalThis.location && location.protocol === 'file:' ? 'Cards load only from a web address. In this folder, run: node cli.js open'
    : 'The card could not be loaded, so it was not checked. Try again.';
  async function fetchRecord(r) {
    let f;
    try {
      const res = await fetch(`minted/${r.file}`);
      if (!res.ok) throw 0;
      f = await res.json();
    } catch { throw Object.assign(new Error(LOST), { away: true }); }
    if (f.print !== r.print || await L.sha(f.sig) !== r.seal || Object.keys(r.card).some((k) => f.card[k] !== r.card[k])) throw new Error('Its record is not the one on the list.');
    return f;
  }
  globalThis.CardBox = {
    key: () => read(KEY, null),
    setKey: (k) => write(KEY, k),
    forgetKey: () => localStorage.removeItem(KEY),
    mine,
    keep: (r) => write(MINE, [...mine().filter((x) => x.print !== r.print), r]),
    opened,
    // Opens a card file from anyone, with its family. It needs no list and nobody's permission.
    async open(data) {
      const { card, fresh, updated } = await R.fromFile(data, await CardBox.withPrompts());
      if (fresh.length) write(OPENED, [...opened(), ...fresh]);
      updated.forEach(CardBox.update);
      return card;
    },
    // Forgets an opened card and every opened card made from it, unless a card minted here still needs one of them.
    // Returns the fingerprints that went.
    close(r) {
      const gone = new Set([r.print]);
      for (let n = 0; n !== gone.size;) { n = gone.size; opened().forEach((x) => gone.has(x.parent) && gone.add(x.print)); }
      if (mine().some((x) => gone.has(x.parent))) throw new Error('A card you minted was made from this one, so it has to stay.');
      write(OPENED, opened().filter((x) => !gone.has(x.print)));
      return gone;
    },
    // Updates a card kept in this browser, such as when its Bitcoin proof arrives.
    update(r) { for (const [k, all] of [[MINE, mine()], [OPENED, opened()]]) if (all.some((x) => x.print === r.print)) write(k, all.map((x) => (x.print === r.print ? r : x))); },
    // Where a card comes from: the public list, this browser, or a file.
    source: (r) => (MINTED.some((x) => x.print === r.print) ? 'list' : mine().some((x) => x.print === r.print) ? 'mine' : 'opened'),
    WHERE: { list: 'On the public list.', mine: 'Minted in this browser. Send its file to let others open and evolve it.', opened: 'Opened from a file. Not on this copy\'s list.' },
    // The public list first, then cards opened from files, then cards minted here.
    known() {
      const on = new Set();
      return [...MINTED, ...opened(), ...mine()].filter((r) => !on.has(r.print) && on.add(r.print));
    },
    // The list carries no prompts or signatures. This fetches a card's whole signed record and makes sure it is the listed one.
    async full(r) {
      if (r.sig) return r;
      if (!whole.has(r.print)) whole.set(r.print, fetchRecord(r).catch((e) => { whole.delete(r.print); throw e; }));
      return whole.get(r.print);
    },
    // The same record without fetching anything, from a prompt already in hand, such as a scanned one. Needs minted-signatures.js.
    rebuild({ file, seal, ...r }, prompt) {
      const at = globalThis.MINTED_SIGNATURES && MINTED_SIGNATURES.sigs[r.print];
      return at ? { ...r, card: { ...r.card, prompt }, key: MINTED_SIGNATURES.keys[at[0]], sig: at[1], proofs: [] } : null;
    },
    // Every known card with its prompt, for comparing a new card with all of them.
    withPrompts: () => Promise.all(CardBox.known().map(CardBox.full)),
    async listed(r) { const m = MINTED.find((x) => x.print === r.print); return !!m && (m === r || m.seal === await L.sha(r.sig || '')); },
    find: (print) => CardBox.known().find((r) => r.print === print) || null,
    // Every card on the list has a page of its own. Any other card opens in the shared one.
    pageOf: (r) => (CardBox.source(r) === 'list' ? `cards/${L.page(r)}.html` : `card.html?id=${r.print.slice(0, 12)}`),
    // A card is only as good as its ancestors, so check every one back to the start of the family.
    // Returns what is wrong. Throws if a record could not be loaded: that card is not checked, which is not the same as not valid.
    async verify(r) {
      const seen = new Set();
      try {
        for (let x = await CardBox.full(r), first = true; x; first = false) {
          if (seen.has(x.print)) return ['Its family runs in a circle.'];
          seen.add(x.print);
          const up = x.parent && CardBox.find(x.parent), parent = up ? await CardBox.full(up) : null, bad = await checkOnce(x, parent);
          if (bad.length) return first ? bad : [`Its ancestor ${(x.card && x.card.name) || 'card'} is not valid.`];
          x = parent;
        }
      } catch (e) { if (e.away) throw e; return [e.message]; }
      return [];
    },
    // The Genesis ring needs a place on the public list, not just a matching prompt.
    async view(r) {
      return CardUi.view({ c: r.card, dna: r.dna, root: r.root, parentDna: r.kind === 'child' ? CardBox.find(r.parent).dna : null, kind: r.kind,
        genesis: await CardBox.listed(r) && await R.isGenesis(r), minter: r.minter, generation: r.generation });
    },
    async bitcoin(r) {
      try {
        const record = await M.upgrade(r), t = await M.time(record);
        return { record, text: t.state === 'proven' ? `Existed by ${new Date(t.time * 1000).toLocaleString()}, Bitcoin block ${t.height.toLocaleString()}.`
          : t.state === 'waiting' ? 'Stamped. Waiting for Bitcoin to confirm it, usually a few hours.' : t.why };
      } catch { return { record: r, text: 'The check could not finish. Try again in a minute.' }; }
    },
    async parseKey(text) {
      const k = JSON.parse(text);
      if (!k || M.unb64(String(k.seed)).length !== 32) throw new Error('not a key');
      return { type: 'voice-agent-card-key', seed: k.seed, minter: String(k.minter || '') };
    },
    // Saves a card file with its whole family inside.
    async share(r) {
      const cards = new Map([[r.print, r]]);
      for (let x = r; x.parent;) {
        const up = CardBox.find(x.parent);
        if (!up || cards.has(up.print)) break;
        cards.set(up.print, x = await CardBox.full(up));
      }
      CardBox.download(CardBox.fileName(r), R.toFile(r, (print) => cards.get(print)));
    },
    download: (name, data) => CardUi.save(name, new Blob([JSON.stringify(data, null, 1) + '\n'], { type: 'application/json' })),
    fileName: (r) => `${r.card.name.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'card'}.card.json`,
  };
})();

;
// vendor/qrcode.js
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

;
// core/qr.js
// Turns a card into QR codes and back. Version 1 is locked: codes already printed must always open.
((root) => {
  'use strict';
  // No address is part of the format, so no card depends on one website. A copy that is online puts its own scan page
  // in front of the card, for normal phone cameras. Any other copy writes this name instead. Readers accept both.
  const NAME = 'VOICE-AGENT-CARD#';
  const front = () => (root.location && root.location.protocol === 'https:' ? new URL('scan.html', root.document ? root.document.baseURI : root.location.href).href + '#' : NAME);
  const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*-./', VERSION = 1, HEAD = 13;
  // How much of a card the biggest QR code can carry after an address of this length.
  const most = (start) => Math.min(2770, Math.floor((23611 - 8 * start.length) / 8.25) - HEAD - 5);
  const FIELDS = ['name', 'line', 'brain', 'voice', 'voiceType', 'stt'], HEX = /^[0-9a-f]{64}$/;
  let ready;
  // Learns the shared wording once. Takes a second or two, so run it in a worker.
  const base = () => (ready ||= new Squeeze.CM().train(CARD_WORDING));

  // Three letters carry two bytes, using only characters that QR codes store tightly and links allow.
  function toText(b) {
    let out = '';
    for (let i = 0; i < b.length; i += 2) {
      const two = i + 1 < b.length;
      let n = two ? b[i] * 256 + b[i + 1] : b[i];
      for (let j = 0; j < (two ? 3 : 2); j++) { out += ABC[n % 41]; n = Math.floor(n / 41); }
    }
    return out;
  }
  function toBytes(t) {
    const out = [];
    for (let i = 0; i < t.length; i += 3) {
      const k = Math.min(3, t.length - i);
      let n = 0;
      for (let j = k - 1; j >= 0; j--) { const v = ABC.indexOf(t[i + j]); if (v < 0) return null; n = n * 41 + v; }
      if (k === 1 || n > (k === 3 ? 65535 : 255)) return null;
      k === 3 ? out.push(n >> 8, n & 255) : out.push(n);
    }
    return Uint8Array.from(out);
  }

  // One code when the card fits. Otherwise a square of codes: 2 by 2, then 3 by 3, and so on. Fewer, fuller codes photograph best.
  function cut(print, b) {
    let start = front(), side = 1;
    if (start.length > 200) start = NAME;
    while (b.length > most(start) * side * side) side++;
    const k = side * side, size = Math.ceil(b.length / k);
    if (b.length > 65535) return null;
    return Array.from({ length: k }, (_, i) => {
      const f = new Uint8Array(HEAD + size);
      f.set([VERSION, ...print.slice(0, 16).match(/../g).map((h) => parseInt(h, 16)), k, i, b.length >> 8, b.length & 255]);
      f.set(b.slice(i * size, (i + 1) * size), HEAD);
      return start + toText(f);
    });
  }

  function collector() {
    let id = null, k = 0, len = 0, size = 0, parts = [];
    return {
      get have() { return parts.filter(Boolean).length; }, get need() { return k; }, get id() { return id; },
      // Takes a code from any copy of this project, not only ours. Returns true when it brought something new.
      add(text) {
        const m = /^(?:https?:\/\/[^#]+|VOICE-AGENT-CARD)#(.+)$/.exec(text), f = m && toBytes(m[1]);
        if (!f || f.length <= HEAD || f[0] !== VERSION || f[10] >= f[9]) return false;
        const from = [...f.slice(1, 9)].map((x) => x.toString(16).padStart(2, '0')).join(''), total = f[11] * 256 + f[12];
        if (total > (f.length - HEAD) * f[9]) return false;
        if (id !== from || k !== f[9] || len !== total || size !== f.length - HEAD) { id = from; k = f[9]; len = total; size = f.length - HEAD; parts = Array(k).fill(null); }
        if (parts[f[10]]) return false;
        parts[f[10]] = f.slice(HEAD);
        return true;
      },
      bytes() {
        if (!k || parts.some((p) => !p)) return null;
        const out = new Uint8Array(k * size);
        parts.forEach((p, i) => out.set(p, i * size));
        return out.slice(0, len);
      },
    };
  }

  // Family details travel along so the card can be redrawn, but only the public list can prove them.
  function squeeze(r, parentDna) {
    const data = [...FIELDS.map((f) => r.card[f] || ''), ...(r.kind === 'founder' ? [] : [r.kind, r.generation, r.root, parentDna || ''])];
    // The prompt goes in as plain text on its own, which squeezes better than inside JSON.
    return Squeeze.enc(base().clone(), JSON.stringify(data) + '\n' + r.card.prompt);
  }
  const pack = (r, parentDna) => cut(r.print, squeeze(r, parentDna));
  // Throws unless the card inside matches the fingerprint printed on every piece.
  async function unpack(id, bytes) {
    const L = globalThis.VoiceAgentCards, text = Squeeze.dec(base().clone(), bytes), at = text.indexOf('\n'), d = JSON.parse(text.slice(0, at));
    if (!Array.isArray(d) || (d.length !== 6 && d.length !== 10) || d.slice(0, 6).some((v) => typeof v !== 'string')) throw new Error('not a card');
    const card = { ...Object.fromEntries(FIELDS.map((f, i) => [f, d[i]])), prompt: text.slice(at + 1) }, [kind = 'founder', generation = 1, root, parentDna] = d.slice(6);
    if (L.overLimit(card).length) throw new Error('over the limit');
    const dna = await L.dnaPrint(card.prompt), print = await L.cardPrint(card);
    if (!print.startsWith(id)) throw new Error('fingerprint does not match');
    if (d.length === 10 && !(['sibling', 'child'].includes(kind) && Number.isInteger(generation) && generation > 0 && HEX.test(root) && (kind === 'sibling' ? parentDna === '' || HEX.test(parentDna) : HEX.test(parentDna)))) throw new Error('not a card');
    return { card, print, dna, kind, generation, root: root || dna, parentDna: kind === 'child' ? parentDna : null };
  }

  globalThis.CardQr = { NAME, cut, collector, squeeze, pack, unpack, warm: base };
  if (typeof module !== 'undefined') module.exports = globalThis.CardQr;
})(globalThis);

;
// pages/back.js
// The back of a card: its proof, and a QR code that carries the card itself.
(() => {
  'use strict';
  const FONT = 'system-ui,-apple-system,"Segoe UI",sans-serif', MONO = 'ui-monospace,Menlo,Consolas,monospace';
  // Quiet zone included. Soft colours are easier on the eyes and still have the contrast a camera needs.
  const INK = '#252A4F', PAPER = '#D6CDBD', QUIET = 4;

  // Draws one code, or a square of codes, as one block.
  function drawCodes(codes) {
    const side = Math.sqrt(codes.length), px = 6, c = document.createElement('canvas'), x = c.getContext('2d');
    codes.forEach((text, k) => {
      const at = text.indexOf('#') + 1, q = qrcode(0, 'L');
      if (at && /^[0-9A-Z$*./-]+$/.test(text.slice(at))) { q.addData(text.slice(0, at), 'Byte'); q.addData(text.slice(at), 'Alphanumeric'); } else q.addData(text, 'Byte');
      q.make();
      const n = q.getModuleCount(), left = QUIET + (k % side) * (n + QUIET), top = QUIET + Math.floor(k / side) * (n + QUIET);
      if (!k) { c.width = c.height = (side * (n + QUIET) + QUIET) * px; x.fillStyle = PAPER; x.fillRect(0, 0, c.width, c.height); x.fillStyle = INK; }
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((left + j) * px, (top + i) * px, px, px);
    });
    return c;
  }

  // The frame round the code is the whole fingerprint: 256 marks, long for 1 and short for 0, 64 on each side.
  // Locked with design version 1, like the front.
  function paintBack(x, view, print, facts, code) {
    const W = 720, H = 1080, S = 620, X = (W - S) / 2, Y = 120, { colors } = view.look;
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#0E1124'; x.beginPath(); x.roundRect(0, 0, W, H, 44); x.fill();
    x.strokeStyle = view.genesis ? '#FAC775' : '#3A3F6B'; x.lineWidth = 3; x.beginPath(); x.roundRect(1.5, 1.5, W - 3, H - 3, 42.5); x.stroke();
    x.textBaseline = 'alphabetic'; x.fillStyle = '#A9ABC4'; x.font = `500 25px ${FONT}`;
    x.textAlign = 'left'; x.fillText(`Family ${view.family}`, 48, 62);
    x.textAlign = 'right'; x.fillText(view.genesis ? 'Genesis' : `Generation ${view.generation}`, W - 48, 62);
    const bits = [...print].flatMap((h) => [8, 4, 2, 1].map((b) => (parseInt(h, 16) & b ? 1 : 0)));
    bits.forEach((on, i) => {
      const side = i >> 6, p = X + ((i % 64) + 0.5) * (S / 64), out = on ? 22 : 8, gap = 6;
      const q = X + S - (p - X), from = [[p, Y - gap], [X + S + gap, Y + p - X], [q, Y + S + gap], [X - gap, Y + q - X]][side], d = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
      x.strokeStyle = on ? colors[side % colors.length] : '#3A3F6B'; x.lineWidth = 4;
      x.beginPath(); x.moveTo(from[0], from[1]); x.lineTo(from[0] + d[0] * out, from[1] + d[1] * out); x.stroke();
    });
    x.fillStyle = PAPER; x.beginPath(); x.roundRect(X, Y, S, S, 10); x.fill();
    if (code) { x.imageSmoothingQuality = 'high'; x.drawImage(code, X, Y, S, S); }
    x.textAlign = 'left'; x.fillStyle = '#EEEDFE'; x.font = `500 24px ${MONO}`;
    [0, 32].forEach((at, i) => x.fillText(print.slice(at, at + 32).match(/.{8}/g).join(' '), 48, 822 + i * 34, W - 96));
    facts.forEach(([k, v], i) => {
      x.font = `500 25px ${FONT}`;
      x.textAlign = 'left'; x.fillStyle = '#A9ABC4'; x.fillText(k, 48, 916 + i * 36);
      x.textAlign = 'right'; x.fillStyle = '#EEEDFE'; x.fillText(v, W - 48, 916 + i * 36, 400);
    });
  }

  // One worker, started only when it is needed.
  let worker, n = 0;
  const jobs = new Map();
  function ask(job, ...args) {
    if (!worker) {
      worker = new Worker(globalThis.CARD_WORKER || 'scan-worker.js');
      worker.onmessage = ({ data }) => { const j = jobs.get(data.n); jobs.delete(data.n); data.bad ? j.no(new Error(data.bad)) : j.yes(data.ok); };
      worker.onerror = () => { jobs.forEach((j) => j.no(new Error('The code tool could not start. Reload and try again'))); jobs.clear(); worker = null; };
    }
    return new Promise((yes, no) => { jobs.set(++n, { yes, no }); worker.postMessage({ n, job, args }); });
  }
  // The card, squeezed into codes. Every listed card was squeezed when the list was built, because a browser needs a second or two for it.
  const asked = new Map();
  async function made(r) {
    const res = await fetch(`codes/${VoiceAgentCards.page(r)}.txt`);
    if (!res.ok) throw new Error('no code');
    return CardQr.cut(r.print, Uint8Array.from(atob((await res.text()).trim()), (c) => c.charCodeAt(0)));
  }
  function codes(r, parentDna = '') {
    const here = () => ask('pack', { card: r.card, print: r.print, kind: r.kind, generation: r.generation, root: r.root }, parentDna);
    if (!asked.has(r.print)) {
      const job = CardBox.source(r) === 'list' ? made(r).catch(here) : here();
      job.catch(() => asked.delete(r.print)); asked.set(r.print, job);
    }
    return asked.get(r.print);
  }
  // Draws a minted card's back at three times the size, so its codes stay sharp. Returns how many codes it needed, or 0 if it only links.
  async function fill(canvas, r, view, key, parentDna = '') {
    // The proofs are not checked here, so say what they claim and no more. "Check Bitcoin time" does the real check.
    const { blocks, waiting } = await CardMint.stamps(r);
    const time = blocks.length ? `Stamp names block ${blocks[0].height.toLocaleString('en')}` : waiting ? 'Waiting for Bitcoin' : 'Not stamped';
    const rows = [['First minted by', r.minter], ['Signing key', key], ['Signature', 'ML-DSA-65'], ['Bitcoin', time]];
    canvas.width = 2160; canvas.height = 3240;
    const x = canvas.getContext('2d'); x.scale(3, 3);
    paintBack(x, view, r.print, rows, null);
    const all = await codes(r, parentDna);
    paintBack(x, view, r.print, rows, drawCodes(all || [new URL(CardBox.pageOf(r), document.baseURI).href]));
    return all ? all.length : 0;
  }
  globalThis.CardBack = { drawCodes, paintBack, ask, codes, fill };
})();
