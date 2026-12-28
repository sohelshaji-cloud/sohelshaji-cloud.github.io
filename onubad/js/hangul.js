/* কোরিয়ান (হাঙ্গুল) লেখাকে বাংলা অক্ষরে উচ্চারণ বানায়।
   উদাহরণ: 감사합니다 → কামসাহামনিদা, 안녕하세요 → আননিয়ংহাসেয়ো */
(function (root) {
  'use strict';
  // প্রথম ব্যঞ্জন (초성) সূচি: ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ
  var CHO = ['গ', 'ক', 'ন', 'দ', 'ত', 'র', 'ম', 'ব', 'প', 'স', 'স', '', 'জ', 'চ', 'ছ', 'খ', 'থ', 'ফ', 'হ'];
  // শব্দের শুরুতে বা শক্ত শেষ-ব্যঞ্জনের পরে নরম ব্যঞ্জন কঠিন শোনায়
  var CHO_HARD = { 0: 'ক', 3: 'ত', 7: 'প', 12: 'চ' };
  // স্বর (중성): [ব্যঞ্জনের পরে চিহ্ন, একা থাকলে শব্দের শুরুতে, একা থাকলে আগের স্বরের পরে]
  var JUNG = [
    ['া', 'আ', 'আ'],      // ㅏ
    ['ে', 'এ', 'এ'],      // ㅐ
    ['িয়া', 'ইয়া', 'য়া'], // ㅑ
    ['িয়ে', 'ইয়ে', 'য়ে'], // ㅒ
    ['ো', 'ও', 'ও'],      // ㅓ (অ-এর কাছাকাছি)
    ['ে', 'এ', 'এ'],      // ㅔ
    ['িয়ো', 'ইয়ো', 'য়ো'], // ㅕ
    ['িয়ে', 'ইয়ে', 'য়ে'], // ㅖ
    ['ো', 'ও', 'ও'],      // ㅗ
    ['োয়া', 'ওয়া', 'ওয়া'], // ㅘ
    ['োয়ে', 'ওয়ে', 'ওয়ে'], // ㅙ
    ['োয়ে', 'ওয়ে', 'ওয়ে'], // ㅚ
    ['িয়ো', 'ইয়ো', 'য়ো'], // ㅛ
    ['ু', 'উ', 'উ'],      // ㅜ
    ['ুও', 'ওয়ো', 'ওয়ো'], // ㅝ
    ['ুয়ে', 'ওয়ে', 'ওয়ে'], // ㅞ
    ['ুই', 'উই', 'উই'],   // ㅟ
    ['িউ', 'ইউ', 'ইউ'],   // ㅠ
    ['ু', 'উ', 'উ'],      // ㅡ
    ['ুই', 'উই', 'উই'],   // ㅢ
    ['ি', 'ই', 'ই']       // ㅣ
  ];
  // শেষ ব্যঞ্জন (종성) সূচি ০-২৭ → উচ্চারণের মূল ধরন
  // k=ক n=ন t=ত l=ল m=ম p=প ng=ং
  var JONG_SOUND = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
  var SOUND_BN = { k: 'ক', n: 'ন', t: 'ত', l: 'ল', m: 'ম', p: 'প', ng: 'ং' };
  // শেষ ব্যঞ্জন পরের ㅇ-তে সরে গেলে সেটা কোন প্রথম-ব্যঞ্জন হয় (연음)
  // [থেকে যাওয়া শেষ-ব্যঞ্জন সূচি, সরে যাওয়া প্রথম-ব্যঞ্জন সূচি]
  var LIAISON = {
    1: [0, 0], 2: [0, 1], 3: [1, 9], 4: [0, 2], 5: [4, 12], 6: [0, 2], 7: [0, 3], 8: [0, 5],
    9: [8, 0], 10: [8, 6], 11: [8, 7], 12: [8, 9], 13: [8, 16], 14: [8, 17], 15: [0, 5],
    16: [0, 6], 17: [0, 7], 18: [17, 9], 19: [0, 9], 20: [0, 10], 22: [0, 12], 23: [0, 14],
    24: [0, 15], 25: [0, 16], 26: [0, 17], 27: [0, -1]
  };
  var NASAL_INIT = { 2: 1, 6: 1 }; // ㄴ ㅁ
  // ㅎ-এর পরের ㄱ/ㄷ/ㅈ ঘন হয়: 좋다 → 조타
  var ASP = { 0: 'খ', 3: 'থ', 12: 'ছ' };

  function isHangul(c) { var x = c.charCodeAt(0); return x >= 0xAC00 && x <= 0xD7A3; }

  function decompose(ch) {
    var s = ch.charCodeAt(0) - 0xAC00;
    return { cho: Math.floor(s / 588), jung: Math.floor((s % 588) / 28), jong: s % 28 };
  }

  // একটা শব্দ (শুধু হাঙ্গুল অক্ষর) উচ্চারণে বদলায়
  function word(w) {
    var syl = [];
    for (var i = 0; i < w.length; i++) syl.push(decompose(w[i]));
    // ১ম ধাপ: শেষ ব্যঞ্জন পরের নীরব ㅇ-তে সরানো
    for (i = 0; i < syl.length - 1; i++) {
      var a = syl[i], b = syl[i + 1];
      if (a.jong && b.cho === 11 && LIAISON[a.jong]) {
        var L = LIAISON[a.jong];
        a.jong = L[0];
        if (L[1] >= 0) {
          b.cho = L[1]; b.moved = true;
          if (b.jung === 20 && b.cho === 16) b.cho = 14; // 같이 → 가치
          if (b.jung === 20 && b.cho === 3) b.cho = 12;  // 굳이 → 구지
        }
      }
    }
    var out = '';
    for (i = 0; i < syl.length; i++) {
      var s = syl[i], prev = syl[i - 1], next = syl[i + 1];
      // প্রথম ব্যঞ্জন
      var c = '';
      if (s.cho !== 11) {
        var prevSound = prev ? JONG_SOUND[prev.jong] : '';
        if (prev && (prev.jong === 27 || prev.jong === 6 || prev.jong === 15) && ASP[s.cho]) c = ASP[s.cho];
        else if (!prev && CHO_HARD[s.cho] !== undefined) c = CHO_HARD[s.cho];
        else if (prev && (prevSound === 'k' || prevSound === 't' || prevSound === 'p') && CHO_HARD[s.cho] !== undefined) c = CHO_HARD[s.cho];
        else if (s.cho === 5 && prev && (prevSound === 'l' || prevSound === 'n')) c = 'ল';
        else if (s.cho === 18 && prev && prev.jong && !s.moved) {
          // ㅎ আগে ব্যঞ্জন থাকলে প্রায় শোনা যায় না, শক্ত শেষ-ব্যঞ্জনের সাথে মিশে যায়
          c = (prevSound === 'k') ? 'খ' : (prevSound === 't') ? 'থ' : (prevSound === 'p') ? 'ফ' : 'হ';
        }
        else c = CHO[s.cho];
        // শিস ধ্বনি: 시 শি
        if (s.cho === 9 || s.cho === 10) { if ([2, 3, 6, 7, 12, 17, 20].indexOf(s.jung) >= 0) c = 'শ'; }
      }
      // স্বর
      var v = JUNG[s.jung];
      if (c) out += c + v[0];
      else out += (out === '' || !prevEndsVowel(prev)) ? v[1] : v[2];
      // শেষ ব্যঞ্জন
      if (s.jong) {
        var snd = JONG_SOUND[s.jong];
        if (next) {
          var nc = next.cho;
          if (NASAL_INIT[nc]) { if (snd === 'k') snd = 'ng'; else if (snd === 't') snd = 'n'; else if (snd === 'p') snd = 'm'; }
          if (nc === 5 && snd === 'n') snd = 'l';
          if (nc === 18 && (snd === 'k' || snd === 't' || snd === 'p')) snd = ''; // 못해 → মোথে
          if (s.jong === 27 && (nc === 0 || nc === 3 || nc === 12)) snd = ''; // ㅎ + ㄱ/ㄷ/ㅈ → ঘন হয়
          if (s.jong === 27 && nc === 9) snd = '';
          if (s.jong === 27 && nc === 2) snd = 'n';
        } else if (s.jong === 27) snd = '';
        out += snd ? SOUND_BN[snd] : '';
      }
    }
    return out;
  }
  function prevEndsVowel(p) { return p && !p.jong; }

  // যেকোনো লেখা: হাঙ্গুল অংশ বদলায়, বাকিটা (সংখ্যা, চিহ্ন) যেমন আছে রাখে
  function toBengali(text) {
    if (!text) return '';
    var out = '', buf = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (isHangul(ch)) buf += ch;
      else { if (buf) { out += word(buf); buf = ''; } out += ch; }
    }
    if (buf) out += word(buf);
    return out;
  }

  function hasHangul(t) { return /[\uAC00-\uD7A3]/.test(t || ''); }

  root.Hangul = { toBengali: toBengali, hasHangul: hasHangul };
  if (typeof module !== 'undefined') module.exports = root.Hangul;
})(typeof window !== 'undefined' ? window : globalThis);
