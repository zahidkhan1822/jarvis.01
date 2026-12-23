/*
 * JARVIS voice — speech out (film-style deep male British English by
 * default) and speech in.
 *
 * Speech in has two paths:
 *  1. Web Speech recognition where the browser supports it (Chrome etc.)
 *     with live interim transcript.
 *  2. iOS fallback: the iPhone in-app webview blocks web speech
 *     recognition, so we focus the command box to open the keyboard and
 *     Md taps the keyboard mic (iOS Dictation). Dictated text lands in
 *     the box and auto-sends after a short pause.
 */
(function (global) {
  'use strict';

  var MALE_HINTS = ['daniel', 'george', 'arthur', 'ryan', 'thomas', 'oliver',
    'james', 'brian', 'christopher', 'eric', 'guy', 'david', 'male'];
  var FEMALE_HINTS = ['female', 'zira', 'samantha', 'karen', 'moira', 'fiona',
    'veena', 'lekha', 'priya', 'heera', 'kate', 'serena', 'martha', 'alice'];

  function scoreVoice(voice) {
    var name = (voice.name || '').toLowerCase();
    var lang = (voice.lang || '').toLowerCase().replace('_', '-');
    var score = 0;
    if (lang === 'en-gb') score += 50;            // British first — film Jarvis
    else if (lang.indexOf('en') === 0) score += 25;
    MALE_HINTS.forEach(function (h) { if (name.indexOf(h) !== -1) score += 30; });
    FEMALE_HINTS.forEach(function (h) { if (name.indexOf(h) !== -1) score -= 60; });
    if (name.indexOf('google uk english male') !== -1) score += 40;
    return score;
  }

  function listVoices() {
    if (!('speechSynthesis' in global)) return [];
    return global.speechSynthesis.getVoices()
      .slice()
      .sort(function (a, b) { return scoreVoice(b) - scoreVoice(a); });
  }

  function pickVoice(settings) {
    var voices = listVoices();
    if (!voices.length) return null;
    if (settings && settings.voiceURI) {
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].voiceURI === settings.voiceURI) return voices[i];
      }
    }
    return voices[0];
  }

  /* Speak text sentence by sentence — clearer on phone voices than one
     long utterance, and lets the reactor pulse per sentence. */
  function speak(text, settings, hooks) {
    hooks = hooks || {};
    if (!settings.speechOn || !('speechSynthesis' in global) || !text) {
      if (hooks.onEnd) hooks.onEnd();
      return;
    }
    stopSpeaking();
    var voice = pickVoice(settings);
    var sentences = String(text).match(/[^.!?]+[.!?]?/g) || [String(text)];
    var remaining = sentences.length;
    if (hooks.onStart) hooks.onStart();
    sentences.forEach(function (sentence) {
      var u = new SpeechSynthesisUtterance(sentence.trim());
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      else u.lang = settings.spokenLang === 'hi' ? 'hi-IN' : 'en-GB';
      u.rate = settings.rate || 0.95;
      u.pitch = settings.pitch == null ? 0.85 : settings.pitch;
      u.onend = u.onerror = function () {
        remaining--;
        if (remaining <= 0 && hooks.onEnd) hooks.onEnd();
      };
      global.speechSynthesis.speak(u);
    });
  }

  function stopSpeaking() {
    if ('speechSynthesis' in global) global.speechSynthesis.cancel();
  }

  /* ------------------------- speech recognition ------------------------ */

  function recognitionCtor() {
    return global.SpeechRecognition || global.webkitSpeechRecognition || null;
  }

  function isIOS() {
    return /iPad|iPhone|iPod/.test(global.navigator.userAgent) ||
      (global.navigator.platform === 'MacIntel' && global.navigator.maxTouchPoints > 1);
  }

  /* True only when recognition is likely to actually work. On iOS the
     constructor may exist but permission is blocked in webviews, so we
     prefer the keyboard-dictation path there. */
  function recognitionUsable() {
    return !!recognitionCtor() && !isIOS();
  }

  function listen(hooks) {
    var Ctor = recognitionCtor();
    if (!Ctor) { hooks.onError && hooks.onError('not-supported'); return null; }
    var rec = new Ctor();
    rec.lang = 'hi-IN'; // Md speaks Hinglish; hi-IN handles mixed speech best
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    var finalText = '';
    rec.onresult = function (event) {
      var interim = '';
      for (var i = event.resultIndex; i < event.results.length; i++) {
        var chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += chunk;
        else interim += chunk;
      }
      if (hooks.onTranscript) hooks.onTranscript(finalText, interim);
    };
    rec.onerror = function (event) {
      if (hooks.onError) hooks.onError(event.error || 'unknown');
    };
    rec.onend = function () {
      if (hooks.onEnd) hooks.onEnd(finalText.trim());
    };
    try { rec.start(); } catch (e) { hooks.onError && hooks.onError('start-failed'); return null; }
    return rec;
  }

  global.JarvisVoice = {
    listVoices: listVoices,
    pickVoice: pickVoice,
    speak: speak,
    stopSpeaking: stopSpeaking,
    isIOS: isIOS,
    recognitionUsable: recognitionUsable,
    listen: listen
  };
})(window);
