/*
 * JARVIS brain — pure command parsing and reply logic.
 * No DOM, no storage, no network here, so this file can be unit-tested
 * in Node (tests/brain.test.js) and loaded directly in the browser.
 *
 * Every command returns an "intent" object:
 *   { type, reply, speech, ...extra }
 * - reply  : Hinglish text shown on screen (Md's language)
 * - speech : English text spoken aloud in the film-Jarvis voice
 */
(function (global) {
  'use strict';

  /* ----------------------------- helpers ----------------------------- */

  function normalize(text) {
    return String(text == null ? '' : text)
      .toLowerCase()
      .replace(/[?!.,;:]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  var MONTHS_HI = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  var DAYS_HI = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function formatTime(date) {
    var h = date.getHours();
    var suffix = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + pad(date.getMinutes()) + ' ' + suffix;
  }

  function formatDate(date) {
    return DAYS_HI[date.getDay()] + ', ' + date.getDate() + ' ' +
      MONTHS_HI[date.getMonth()] + ' ' + date.getFullYear();
  }

  function greetingForHour(hour) {
    if (hour < 5) return { hi: 'Itni raat ko jaag rahe ho', en: 'Working late' };
    if (hour < 12) return { hi: 'Good morning', en: 'Good morning' };
    if (hour < 17) return { hi: 'Good afternoon', en: 'Good afternoon' };
    if (hour < 21) return { hi: 'Good evening', en: 'Good evening' };
    return { hi: 'Good night wali feeling hai', en: 'Good evening' };
  }

  /* ------------------------- safe calculator ------------------------- */
  /* Recursive-descent parser: + - * / % ^ parentheses, decimals.
     No eval(), so user input can never run code. */

  function evaluateExpression(expr) {
    var s = String(expr).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    if (!s || !/^[0-9+\-*/%^().]+$/.test(s)) return null;
    var pos = 0;

    function peek() { return s[pos]; }
    function parseExpr() {
      var v = parseTerm();
      while (peek() === '+' || peek() === '-') {
        var op = s[pos++];
        var rhs = parseTerm();
        v = op === '+' ? v + rhs : v - rhs;
      }
      return v;
    }
    function parseTerm() {
      var v = parseFactor();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        var op = s[pos++];
        var rhs = parseFactor();
        if ((op === '/' || op === '%') && rhs === 0) throw new Error('div0');
        v = op === '*' ? v * rhs : op === '/' ? v / rhs : v % rhs;
      }
      return v;
    }
    function parseFactor() {
      var v = parseUnary();
      while (peek() === '^') { pos++; v = Math.pow(v, parseUnary()); }
      return v;
    }
    function parseUnary() {
      if (peek() === '-') { pos++; return -parseUnary(); }
      if (peek() === '+') { pos++; return parseUnary(); }
      return parseAtom();
    }
    function parseAtom() {
      if (peek() === '(') {
        pos++;
        var v = parseExpr();
        if (peek() !== ')') throw new Error('paren');
        pos++;
        return v;
      }
      var m = /^[0-9]*\.?[0-9]+/.exec(s.slice(pos));
      if (!m) throw new Error('number');
      pos += m[0].length;
      return parseFloat(m[0]);
    }

    try {
      var result = parseExpr();
      if (pos !== s.length || !isFinite(result)) return null;
      return Math.round(result * 1e10) / 1e10;
    } catch (e) {
      return null;
    }
  }

  /* --------------------------- fun content --------------------------- */

  var JOKES = [
    'Boss, hair artist ka sabse bada dushman kaun hai? Woh client jo bole — bas thoda sa trim karna hai, aur phir pura look badal de!',
    'Ek baar ek baal ne dusre baal se kaha — yaar, aaj kal log humein bahut kaatne lage hain. Dusra bola — chhod yaar, hum toh style ke liye bane hain!',
    'Jarvis ka joke suno boss: main kabhi thakta nahi, kyunki mere paas battery hai, neend nahi. Tumhe toh sona padega!',
    'Client: Bhaiya, baal aise kaato ki log pehchan hi na paayein. Hair artist: Sir, phir ghar wale bhi nahi pehchanenge!'
  ];

  var SHAYARI = [
    'Mehnat ki kainchi se kismat ke baal sanwarte hain, jo rukte nahi boss, wahi manzil ko paate hain.',
    'Har subah ek naya look hai, har din ek nayi kahani, hausla rakho boss, yehi hai zindagani.',
    'Chamakte hain wohi jo andheron se ladte hain, gir ke uthne wale hi aasmaan ko chhoote hain.'
  ];

  function pick(arr, seed) {
    var i = Math.abs(seed == null ? Math.floor(Math.random() * arr.length) : seed) % arr.length;
    return arr[i];
  }

  /* ------------------------------ sites ------------------------------ */

  var SITES = [
    { keys: ['instagram', 'insta'], name: 'Instagram', url: 'https://www.instagram.com/' },
    { keys: ['youtube', 'yt'], name: 'YouTube', url: 'https://www.youtube.com/' },
    { keys: ['gmail', 'mail', 'email'], name: 'Gmail', url: 'https://mail.google.com/' },
    { keys: ['whatsapp'], name: 'WhatsApp', url: 'https://web.whatsapp.com/' },
    { keys: ['facebook', 'fb'], name: 'Facebook', url: 'https://www.facebook.com/' },
    { keys: ['github'], name: 'GitHub', url: 'https://github.com/zahidkhan1822/jarvis.01' },
    { keys: ['google'], name: 'Google', url: 'https://www.google.com/' },
    { keys: ['maps', 'map'], name: 'Google Maps', url: 'https://maps.google.com/' },
    { keys: ['calendar'], name: 'Google Calendar', url: 'https://calendar.google.com/' },
    { keys: ['drive'], name: 'Google Drive', url: 'https://drive.google.com/' },
    { keys: ['canva'], name: 'Canva', url: 'https://www.canva.com/' },
    { keys: ['spotify'], name: 'Spotify', url: 'https://open.spotify.com/' }
  ];

  function findSite(text) {
    for (var i = 0; i < SITES.length; i++) {
      for (var j = 0; j < SITES[i].keys.length; j++) {
        if (new RegExp('\\b' + SITES[i].keys[j] + '\\b').test(text)) return SITES[i];
      }
    }
    return null;
  }

  /* ------------------------- reminder parsing ------------------------ */
  /* Supports: "5 minute me", "2 ghante baad", "30 second me",
     "9 baje", "9:30 baje", "kal 9 baje", "kal subah 9 baje",
     "shaam 7 baje", "raat 10 baje", "at 18:30". Returns Date or null. */

  function parseReminderTime(text, now) {
    var t = normalize(text);
    var m;

    m = /(\d+)\s*(second|sec)\b/.exec(t);
    if (m) return new Date(now.getTime() + parseInt(m[1], 10) * 1000);

    m = /(\d+)\s*(minute|min)\b/.exec(t);
    if (m) return new Date(now.getTime() + parseInt(m[1], 10) * 60000);

    m = /(\d+)\s*(ghante|ghanta|hour|hr)\b/.exec(t);
    if (m) return new Date(now.getTime() + parseInt(m[1], 10) * 3600000);

    m = /(\d{1,2})(?::(\d{2}))?\s*(baje|am|pm)\b/.exec(t) ||
        /\bat\s+(\d{1,2}):(\d{2})\b/.exec(t);
    if (m) {
      var hour = parseInt(m[1], 10);
      var minute = m[2] ? parseInt(m[2], 10) : 0;
      var marker = m[3] || '';
      if (marker === 'pm' && hour < 12) hour += 12;
      if (marker === 'am' && hour === 12) hour = 0;
      if (/\b(shaam|sham|raat|dopahar)\b/.test(t) && hour < 12) hour += 12;
      if (/\bsubah\b/.test(t) && hour === 12) hour = 0;
      if (hour > 23 || minute > 59) return null;
      var when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0);
      if (/\bkal\b/.test(t) || when.getTime() <= now.getTime()) {
        when.setDate(when.getDate() + 1);
      }
      return when;
    }
    return null;
  }

  function stripReminderWords(text) {
    return text
      .replace(/\b(remind|reminder|yaad|dila|dilana|karna|karo|kar|do|dena|mujhe|muze|muje|please|plz)\b/gi, ' ')
      .replace(/\b\d+\s*(second|sec|minute|min|ghante|ghanta|hour|hr)\s*(me|mein|baad)?\b/gi, ' ')
      .replace(/\b(kal|aaj|subah|shaam|sham|raat|dopahar)?\s*\d{1,2}(:\d{2})?\s*(baje|am|pm)?\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---------------------------- help text ---------------------------- */

  var HELP_LINES = [
    'Time / date — "time kya hai", "aaj ki date"',
    'Mausam — "mausam kaisa hai", "weather in Mumbai"',
    'Calculator — "25 * 4 kitna hua", "calculate 150+275"',
    'Task — "task add karo reel edit karna", "mere task batao", "task 1 complete"',
    'Reminder — "5 minute me paani peene ka reminder", "kal subah 9 baje client ko call yaad dilana"',
    'Note — "note karo client ka number 98xxxx", "mere notes batao"',
    'Morning report — "morning report do"',
    'Website — "instagram kholo", "youtube kholo", "gmail kholo"',
    'Search — "search karo trending hairstyle 2026"',
    'Post / message — "reel post karo", "whatsapp par message bhejo" (pehle Haan/Naa poochunga)',
    'Fun — "joke sunao", "shayari sunao"',
    'Data — "data export karo", "sab clear karo" (confirmation ke saath)',
    'Voice — mic dabao aur bolo, ya neeche likh ke bhejo'
  ];

  /* ------------------------- morning report -------------------------- */

  function buildMorningReport(state, now) {
    var open = (state.tasks || []).filter(function (t) { return !t.done; });
    var upcoming = (state.reminders || [])
      .filter(function (r) { return !r.fired && r.at > now.getTime(); })
      .sort(function (a, b) { return a.at - b.at; });
    var g = greetingForHour(now.getHours());
    var lines = [];
    lines.push(g.hi + ' boss! Aaj ' + formatDate(now) + ' hai, time ' + formatTime(now) + '.');
    if (open.length) {
      lines.push('Pending kaam (' + open.length + '):');
      open.slice(0, 6).forEach(function (t, i) { lines.push((i + 1) + '. ' + t.text); });
    } else {
      lines.push('Koi pending task nahi hai — din saaf hai boss.');
    }
    if (upcoming.length) {
      lines.push('Aane wale reminder:');
      upcoming.slice(0, 4).forEach(function (r) {
        lines.push('• ' + r.text + ' — ' + formatTime(new Date(r.at)));
      });
    }
    lines.push('Boliye boss, aaj ka pehla kaam kya hai?');
    return {
      reply: lines.join('\n'),
      speech: g.en + ', sir. You have ' + open.length + ' pending task' +
        (open.length === 1 ? '' : 's') + ' and ' + upcoming.length +
        ' upcoming reminder' + (upcoming.length === 1 ? '' : 's') + '.'
    };
  }

  /* --------------------------- main parser --------------------------- */

  function parseCommand(rawInput, options) {
    var opts = options || {};
    var now = opts.now || new Date();
    var state = opts.state || { tasks: [], reminders: [], notes: [] };
    var raw = String(rawInput == null ? '' : rawInput).trim();
    var t = normalize(raw);

    if (!t) {
      return { type: 'empty', reply: 'Boss, kuch bola hi nahi. Mic dabao ya likh ke bhejo.',
        speech: 'I did not catch that, sir.' };
    }

    /* Greeting */
    if (/^(hi|hello|hey|namaste|salam|assalam|jarvis|friday|oye|sunno|suno)\b/.test(t) && t.length < 30) {
      var g = greetingForHour(now.getHours());
      return { type: 'greeting',
        reply: g.hi + ' boss! All systems online hain. Boliye, kya kaam hai?',
        speech: g.en + ', sir. All systems are online. How may I assist you?' };
    }

    /* Help */
    if (/\b(help|madad|kya kya kar sakte|kya kar sakte|commands|features)\b/.test(t)) {
      return { type: 'help',
        reply: 'Boss, main ye sab kar sakta hoon:\n' + HELP_LINES.map(function (l) { return '• ' + l; }).join('\n'),
        speech: 'I can tell the time, check the weather, calculate, manage tasks, reminders and notes, open websites, and search the web, sir.' };
    }

    /* Morning report */
    if (/\b(morning report|subah ki report|din ki report|aaj ka plan|mera din)\b/.test(t)) {
      var report = buildMorningReport(state, now);
      return { type: 'morning_report', reply: report.reply, speech: report.speech };
    }

    /* Time */
    if (/\b(time|samay|baje|clock)\b/.test(t) && !/\b(remind|reminder|yaad)\b/.test(t)) {
      return { type: 'time',
        reply: 'Boss, abhi ' + formatTime(now) + ' baje hain.',
        speech: 'The time is ' + formatTime(now) + ', sir.' };
    }

    /* Date */
    if (/\b(date|tarikh|tareekh|aaj kya hai|din kya hai|day)\b/.test(t)) {
      return { type: 'date',
        reply: 'Aaj ' + formatDate(now) + ' hai boss.',
        speech: 'Today is ' + formatDate(now) + ', sir.' };
    }

    /* Weather — app layer fetches Open-Meteo */
    if (/\b(mausam|weather|baarish|barish|temperature|garmi|sardi)\b/.test(t)) {
      var cityMatch = /\b(?:in|me|mein|ka|ki)\s+([a-z][a-z\s]{1,30})$/.exec(t);
      var city = null;
      if (cityMatch && !/^(kaisa|kaisa hai|hai)$/.test(cityMatch[1].trim())) {
        city = cityMatch[1].replace(/\b(hai|kaisa)\b/g, '').trim() || null;
      }
      return { type: 'weather', city: city,
        reply: 'Mausam check kar raha hoon boss…',
        speech: 'Checking the weather, sir.' };
    }

    /* Calculator */
    var calcMatch = /(?:calculate|calc|kitna hua|kitne hue|jawab)\s*[:=]?\s*([0-9+\-*/%^().\s×÷]+)/.exec(t) ||
      /^([0-9][0-9+\-*/%^().\s×÷]*[0-9)])\s*(?:kitna hua|kitne hue|kitna|kitne|=|\?)?$/.exec(t);
    if (calcMatch) {
      var expr = calcMatch[1].trim();
      var value = evaluateExpression(expr);
      if (value !== null) {
        return { type: 'calculator', expression: expr, value: value,
          reply: 'Boss, ' + expr.replace(/\s+/g, ' ') + ' = ' + value,
          speech: 'That equals ' + value + ', sir.' };
      }
      return { type: 'calculator_error',
        reply: 'Boss, ye calculation samajh nahi aaya. Aise bolo: "25 * 4 kitna hua".',
        speech: 'I could not calculate that, sir.' };
    }

    /* Reminder add */
    if (/\b(remind|reminder|yaad dila|yaad dilana)\b/.test(t)) {
      var when = parseReminderTime(t, now);
      var what = stripReminderWords(raw);
      if (!when) {
        return { type: 'reminder_needs_time',
          reply: 'Boss, reminder kab ka rakhu? Aise bolo: "5 minute me reminder" ya "kal subah 9 baje yaad dilana".',
          speech: 'When should I remind you, sir?' };
      }
      if (!what) what = 'Reminder';
      return { type: 'reminder_add', text: what, at: when.getTime(),
        reply: 'Done boss. "' + what + '" ka reminder ' + formatDate(when) +
          ' ko ' + formatTime(when) + ' par set kar diya.',
        speech: 'Reminder set for ' + formatTime(when) + ', sir.' };
    }

    /* Reminder list */
    if (/\b(reminder|reminders)\b/.test(t) && /\b(batao|dikhao|list|kya|kaun)\b/.test(t)) {
      var upcoming = (state.reminders || [])
        .filter(function (r) { return !r.fired && r.at > now.getTime(); })
        .sort(function (a, b) { return a.at - b.at; });
      if (!upcoming.length) {
        return { type: 'reminder_list', reply: 'Boss, koi upcoming reminder nahi hai.',
          speech: 'You have no upcoming reminders, sir.' };
      }
      return { type: 'reminder_list',
        reply: 'Upcoming reminder:\n' + upcoming.map(function (r) {
          return '• ' + r.text + ' — ' + formatDate(new Date(r.at)) + ', ' + formatTime(new Date(r.at));
        }).join('\n'),
        speech: 'You have ' + upcoming.length + ' upcoming reminders, sir.' };
    }

    /* Task complete */
    var completeMatch = /\btask\s*(\d+)\s*(complete|done|ho gaya|khatam)\b/.exec(t) ||
      /\b(\d+)\s*(number|wala)?\s*task\s*(complete|done|ho gaya)\b/.exec(t);
    if (completeMatch) {
      return { type: 'task_complete', index: parseInt(completeMatch[1], 10) - 1,
        reply: '', speech: '' }; /* app fills reply after applying */
    }

    /* Task add */
    var taskMatch = /\b(?:task|kaam)\s+(?:add|jodo|likho|banao)?\s*(?:karo|kar do)?\s*[:\-]?\s+(.+)$/.exec(t) ||
      /\badd\s+(?:task|kaam)\s*[:\-]?\s+(.+)$/.exec(t);
    if (taskMatch && !/\b(batao|dikhao|list)\b/.test(t)) {
      var taskText = taskMatch[1].trim();
      if (taskText) {
        return { type: 'task_add', text: taskText,
          reply: 'Task add kar diya boss: "' + taskText + '"',
          speech: 'Task added, sir.' };
      }
    }

    /* Task list */
    if (/\b(task|tasks|kaam)\b/.test(t) && /\b(batao|dikhao|list|kya|pending|mere)\b/.test(t)) {
      var open = (state.tasks || []).filter(function (x) { return !x.done; });
      if (!open.length) {
        return { type: 'task_list', reply: 'Boss, koi pending task nahi hai. Din saaf hai.',
          speech: 'No pending tasks, sir.' };
      }
      return { type: 'task_list',
        reply: 'Pending task:\n' + open.map(function (x, i) { return (i + 1) + '. ' + x.text; }).join('\n') +
          '\nComplete karne ke liye bolo: "task 1 complete"',
        speech: 'You have ' + open.length + ' pending tasks, sir.' };
    }

    /* Note add */
    var noteMatch = /\b(?:note|yaad rakho|likh lo)\s*(?:karo|kar do|lo)?\s*[:\-]?\s+(.+)$/.exec(t);
    if (noteMatch && !/\b(batao|dikhao|list)\b/.test(t)) {
      var noteText = noteMatch[1].trim();
      if (noteText) {
        return { type: 'note_add', text: noteText,
          reply: 'Note save kar liya boss: "' + noteText + '"',
          speech: 'Note saved, sir.' };
      }
    }

    /* Note list / recall */
    if (/\b(notes?|yaad)\b/.test(t) && /\b(batao|dikhao|list|kya|mere)\b/.test(t)) {
      var notes = state.notes || [];
      if (!notes.length) {
        return { type: 'note_list', reply: 'Boss, abhi koi note save nahi hai.',
          speech: 'No notes saved yet, sir.' };
      }
      return { type: 'note_list',
        reply: 'Tumhare notes:\n' + notes.map(function (n, i) { return (i + 1) + '. ' + n.text; }).join('\n'),
        speech: 'You have ' + notes.length + ' saved notes, sir.' };
    }

    /* Approval-gated actions: post / message */
    if (/\b(post|upload|reel|story)\b/.test(t) && /\b(karo|kar do|daalo|bhejo|lagao)\b/.test(t)) {
      return { type: 'approval', action: 'post', detail: raw,
        reply: 'Boss, post karne se pehle tumhari haan chahiye. Neeche card par Haan ya Naa dabao.',
        speech: 'Shall I proceed with posting, sir?' };
    }
    if (/\b(message|msg|sms)\b/.test(t) && /\b(bhejo|bhej do|karo|kar do)\b/.test(t)) {
      return { type: 'approval', action: 'message', detail: raw,
        reply: 'Boss, message bhejne se pehle tumhari haan chahiye. Neeche card par Haan ya Naa dabao.',
        speech: 'Shall I send that message, sir?' };
    }

    /* Open website */
    if (/\b(kholo|open|chalu karo|start karo)\b/.test(t)) {
      var site = findSite(t);
      if (site) {
        return { type: 'open_site', name: site.name, url: site.url,
          reply: site.name + ' khol raha hoon boss.',
          speech: 'Opening ' + site.name + ', sir.' };
      }
    }

    /* Web search */
    var searchMatch = /\b(?:search|google|dhoondho|dhundo|khojo)\s*(?:karo|kar do)?\s*[:\-]?\s+(.+)$/.exec(t);
    if (searchMatch) {
      var query = searchMatch[1].trim();
      if (query) {
        return { type: 'search', query: query,
          url: 'https://www.google.com/search?q=' + encodeURIComponent(query),
          reply: '"' + query + '" search kar raha hoon boss.',
          speech: 'Searching the web, sir.' };
      }
    }

    /* Joke / shayari */
    if (/\b(joke|mazak|hasao)\b/.test(t)) {
      return { type: 'joke', reply: pick(JOKES, opts.seed),
        speech: 'Here is a joke for you, sir. Check the screen.' };
    }
    if (/\b(shayari|sher|poetry)\b/.test(t)) {
      return { type: 'shayari', reply: pick(SHAYARI, opts.seed),
        speech: 'A few lines for you, sir. Check the screen.' };
    }

    /* Who are you / status */
    if (/\b(tum kaun|kaun ho|your name|tumhara naam)\b/.test(t)) {
      return { type: 'identity',
        reply: 'Main JARVIS hoon boss — tumhara personal AI assistant. All systems online.',
        speech: 'I am JARVIS, your personal assistant, sir. All systems are online.' };
    }
    if (/\b(status|system|kaise ho|kya haal)\b/.test(t)) {
      var openCount = (state.tasks || []).filter(function (x) { return !x.done; }).length;
      return { type: 'status',
        reply: 'All systems online hain boss. ' + openCount + ' pending task, ' +
          (state.notes || []).length + ' notes save hain.',
        speech: 'All systems are online, sir.' };
    }

    /* Data export / clear */
    if (/\b(export|backup)\b/.test(t)) {
      return { type: 'export', reply: 'Boss, tumhara data JSON file me download kar raha hoon.',
        speech: 'Exporting your data, sir.' };
    }
    if (/\b(clear|reset|delete|saaf)\b/.test(t) && /\b(sab|data|all|kar|karo)\b/.test(t)) {
      return { type: 'approval', action: 'clear', detail: raw,
        reply: 'Boss, sab data clear karne se pehle confirmation chahiye. Neeche card par Haan ya Naa dabao.',
        speech: 'Are you sure you want to clear all data, sir?' };
    }

    /* Thank you / bye */
    if (/\b(shukriya|thanks|thank you|dhanyavaad)\b/.test(t)) {
      return { type: 'thanks', reply: 'Anytime boss. Aur kuch kaam ho toh bas bol dena.',
        speech: 'Anytime, sir.' };
    }
    if (/^(bye|alvida|good night|shubh ratri)\b/.test(t)) {
      return { type: 'bye', reply: 'Good night boss. Main yahin hoon, jab bulao aa jaunga.',
        speech: 'Good night, sir. I will be here when you need me.' };
    }

    /* Unknown — app may try the optional AI endpoint */
    return { type: 'unknown', input: raw,
      reply: 'Boss, ye wala command mere local brain me nahi hai. "Help" bolo toh main apni saari powers bata dunga. ' +
        'Settings me AI endpoint jod doge toh aise sawaalon ka jawab bhi de dunga.',
      speech: 'I do not have that command yet, sir. Say help to see what I can do.' };
  }

  var api = {
    normalize: normalize,
    formatTime: formatTime,
    formatDate: formatDate,
    greetingForHour: greetingForHour,
    evaluateExpression: evaluateExpression,
    parseReminderTime: parseReminderTime,
    buildMorningReport: buildMorningReport,
    parseCommand: parseCommand,
    HELP_LINES: HELP_LINES,
    SITES: SITES
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.JarvisBrain = api;
})(typeof window !== 'undefined' ? window : globalThis);
