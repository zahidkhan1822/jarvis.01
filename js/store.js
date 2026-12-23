/*
 * JARVIS store — localStorage persistence for tasks, reminders, notes
 * and settings. Everything stays on Md's own device; nothing is sent
 * anywhere. Export/import lets him back the data up as JSON.
 */
(function (global) {
  'use strict';

  var KEY = 'jarvis01.state.v1';

  function defaultState() {
    return {
      version: 1,
      seeded: false,
      settings: {
        callName: 'boss',          // how JARVIS addresses Md on screen
        speechOn: true,            // spoken replies on/off
        spokenLang: 'en',          // 'en' film-Jarvis English, 'hi' Hinglish screen text
        voiceURI: '',              // chosen speechSynthesis voice
        rate: 0.95,
        pitch: 0.85,               // slightly deep, film-Jarvis feel
        aiEndpoint: '',            // optional OpenAI-compatible base URL
        aiModel: 'gpt-4o-mini',
        aiKey: ''                  // user-entered, localStorage only, never hardcoded
      },
      tasks: [],
      reminders: [],
      notes: []
    };
  }

  /* First-run seed: Md's real pending items (Dec 2026) so the morning
     report is useful from day one. He can complete/delete them anytime. */
  function seed(state) {
    state.seeded = true;
    state.tasks = [
      { id: uid(), text: 'Festive hair reel ki performance check karni hai (@mdzahid991)', done: false, createdAt: Date.now() },
      { id: uid(), text: 'Music wali reel ka decision — live silent reel rakhu ya music version lagau', done: false, createdAt: Date.now() },
      { id: uid(), text: 'NovaCanvas: Creative Market shop ke liye pehla product banana hai', done: false, createdAt: Date.now() },
      { id: uid(), text: 'Google AdSense reactivate karna hai (deactivated 22 Dec 2026)', done: false, createdAt: Date.now() },
      { id: uid(), text: 'Jio recharge expiry se pehle recharge karna hai (lagbhag 18 Jan 2027)', done: false, createdAt: Date.now() }
    ];
    state.notes = [
      { id: uid(), text: 'Instagram: @mdzahid991 aur @hair_art_by_md7', createdAt: Date.now() },
      { id: uid(), text: 'GitHub repo: zahidkhan1822/jarvis.01', createdAt: Date.now() }
    ];
    return state;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(KEY);
      if (!raw) return save(seed(defaultState()));
      var parsed = JSON.parse(raw);
      var base = defaultState();
      // Merge so new settings keys appear after updates without wiping data.
      parsed.settings = Object.assign({}, base.settings, parsed.settings || {});
      parsed.tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
      parsed.reminders = Array.isArray(parsed.reminders) ? parsed.reminders : [];
      parsed.notes = Array.isArray(parsed.notes) ? parsed.notes : [];
      return parsed;
    } catch (e) {
      return defaultState();
    }
  }

  function save(state) {
    try { global.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked: app still works in-memory */ }
    return state;
  }

  function exportJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  /* Returns a validated state or throws with a Hinglish-friendly message. */
  function importJSON(text) {
    var parsed;
    try { parsed = JSON.parse(text); } catch (e) { throw new Error('File sahi JSON nahi hai boss.'); }
    if (!parsed || typeof parsed !== 'object' ||
        !Array.isArray(parsed.tasks) || !Array.isArray(parsed.notes)) {
      throw new Error('Ye JARVIS ki backup file nahi lagti boss.');
    }
    var base = defaultState();
    parsed.settings = Object.assign({}, base.settings, parsed.settings || {});
    parsed.reminders = Array.isArray(parsed.reminders) ? parsed.reminders : [];
    parsed.seeded = true;
    return save(parsed);
  }

  function clearAll() {
    try { global.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    var fresh = defaultState();
    fresh.seeded = true; // do not re-seed after an explicit clear
    return save(fresh);
  }

  global.JarvisStore = {
    KEY: KEY, uid: uid, load: load, save: save,
    exportJSON: exportJSON, importJSON: importJSON, clearAll: clearAll,
    defaultState: defaultState
  };
})(window);
