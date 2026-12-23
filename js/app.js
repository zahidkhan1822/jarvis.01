/*
 * JARVIS app — wires the brain, store and voice together:
 * reactor states, chat, tasks/reminders/notes panels, smart alerts,
 * weather (Open-Meteo, no API key), optional AI endpoint, approval
 * cards, settings, export/import and PWA registration.
 */
(function () {
  'use strict';

  var brain = window.JarvisBrain;
  var store = window.JarvisStore;
  var voice = window.JarvisVoice;
  var state = store.load();

  var $ = function (id) { return document.getElementById(id); };
  var els = {
    reactor: $('reactor'), reactorState: $('reactor-state'),
    chat: $('chat'), form: $('command-form'), input: $('command-input'),
    mic: $('btn-mic'), hint: $('dictation-hint'), approval: $('approval-slot'),
    clock: $('clock'), dateLine: $('date-line'),
    taskList: $('task-list'), reminderList: $('reminder-list'), noteList: $('note-list'),
    alertList: $('alert-list'),
    statusBrain: $('status-brain'), statusVoice: $('status-voice'),
    statusNet: $('status-net'), dotNet: $('dot-net'), statusMemory: $('status-memory')
  };

  /* --------------------------- reactor state -------------------------- */

  var STATE_LABELS = {
    idle: 'All systems online, sir',
    listening: 'Listening, sir…',
    thinking: 'Processing, sir…',
    speaking: 'Speaking, sir',
    alert: 'Attention required, sir'
  };

  function setReactor(mode) {
    els.reactor.className = 'reactor state-' + mode;
    els.reactorState.textContent = STATE_LABELS[mode] || STATE_LABELS.idle;
  }

  /* ------------------------------- chat ------------------------------- */

  function addMessage(text, who) {
    var div = document.createElement('div');
    div.className = 'msg msg-' + who;
    div.textContent = text;
    els.chat.appendChild(div);
    els.chat.scrollTop = els.chat.scrollHeight;
    return div;
  }

  function speakReply(intent) {
    var text = state.settings.spokenLang === 'hi' ? intent.reply : intent.speech;
    if (!text) return;
    voice.speak(text, state.settings, {
      onStart: function () { setReactor('speaking'); },
      onEnd: function () { setReactor('idle'); }
    });
  }

  function jarvisSays(reply, speech) {
    addMessage(reply, 'jarvis');
    speakReply({ reply: reply, speech: speech || reply });
  }

  /* ------------------------------ panels ------------------------------ */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderPanels() {
    var open = state.tasks.filter(function (t) { return !t.done; });
    els.taskList.innerHTML = open.length ? '' : '<li class="empty">Koi pending kaam nahi hai boss.</li>';
    open.forEach(function (task) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="grow">' + esc(task.text) + '</span>';
      var doneBtn = document.createElement('button');
      doneBtn.type = 'button'; doneBtn.textContent = 'Done';
      doneBtn.setAttribute('aria-label', 'Task complete karo: ' + task.text);
      doneBtn.addEventListener('click', function () {
        task.done = true; store.save(state); renderPanels();
        jarvisSays('Task complete mark kar diya boss: "' + task.text + '"', 'Task completed, sir.');
      });
      li.appendChild(doneBtn);
      els.taskList.appendChild(li);
    });

    var upcoming = state.reminders
      .filter(function (r) { return !r.fired && r.at > Date.now(); })
      .sort(function (a, b) { return a.at - b.at; });
    els.reminderList.innerHTML = upcoming.length ? '' : '<li class="empty">Koi reminder set nahi hai.</li>';
    upcoming.forEach(function (r) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="grow">' + esc(r.text) +
        '<span class="when">' + brain.formatDate(new Date(r.at)) + ', ' +
        brain.formatTime(new Date(r.at)) + '</span></span>';
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.textContent = 'Hatao';
      delBtn.setAttribute('aria-label', 'Reminder hatao: ' + r.text);
      delBtn.addEventListener('click', function () {
        state.reminders = state.reminders.filter(function (x) { return x.id !== r.id; });
        store.save(state); renderPanels();
      });
      li.appendChild(delBtn);
      els.reminderList.appendChild(li);
    });

    els.noteList.innerHTML = state.notes.length ? '' : '<li class="empty">Koi note save nahi hai.</li>';
    state.notes.slice().reverse().forEach(function (note) {
      var li = document.createElement('li');
      li.innerHTML = '<span class="grow">' + esc(note.text) + '</span>';
      var delBtn = document.createElement('button');
      delBtn.type = 'button'; delBtn.textContent = 'Hatao';
      delBtn.setAttribute('aria-label', 'Note hatao: ' + note.text);
      delBtn.addEventListener('click', function () {
        state.notes = state.notes.filter(function (x) { return x.id !== note.id; });
        store.save(state); renderPanels();
      });
      li.appendChild(delBtn);
      els.noteList.appendChild(li);
    });

    els.statusMemory.textContent = state.notes.length + ' notes';
    els.statusBrain.textContent = state.settings.aiEndpoint && state.settings.aiKey ? 'AI + Local' : 'Local';
    renderAlerts();
  }

  function renderAlerts() {
    var alerts = [];
    var now = Date.now();
    state.reminders.forEach(function (r) {
      if (!r.fired && r.at > now && r.at - now < 60 * 60000) {
        alerts.push('Reminder jald hai: "' + r.text + '" — ' + brain.formatTime(new Date(r.at)));
      }
    });
    var open = state.tasks.filter(function (t) { return !t.done; }).length;
    if (open >= 5) alerts.push(open + ' pending kaam hain boss — ek-ek karke nipta lete hain.');
    if (!navigator.onLine) alerts.push('Internet band hai — weather/search abhi nahi chalega, baaki sab chalega.');
    els.alertList.innerHTML = alerts.length
      ? alerts.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('')
      : '<li class="muted">Koi alert nahi hai boss.</li>';
  }

  /* ------------------------------- clock ------------------------------ */

  function tickClock() {
    var now = new Date();
    els.clock.textContent = brain.formatTime(now);
    els.dateLine.textContent = brain.formatDate(now);
    var online = navigator.onLine;
    els.statusNet.textContent = online ? 'Online' : 'Offline';
    els.dotNet.className = 'dot ' + (online ? 'dot-ok' : 'dot-warn');
  }
  setInterval(tickClock, 1000);
  tickClock();
  window.addEventListener('online', function () { tickClock(); renderAlerts(); });
  window.addEventListener('offline', function () { tickClock(); renderAlerts(); });

  /* ----------------------------- reminders ---------------------------- */

  function fireReminder(reminder) {
    reminder.fired = true;
    store.save(state);
    setReactor('alert');
    jarvisSays('Boss, reminder: ' + reminder.text,
      'Reminder, sir. ' + reminder.text);
    if ('Notification' in window && Notification.permission === 'granted') {
      try { new Notification('JARVIS Reminder', { body: reminder.text }); } catch (e) { /* ignore */ }
    }
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    renderPanels();
    setTimeout(function () { setReactor('idle'); }, 4000);
  }

  function checkReminders() {
    var now = Date.now();
    state.reminders.forEach(function (r) {
      if (!r.fired && r.at <= now) fireReminder(r);
    });
  }
  setInterval(checkReminders, 1000);
  checkReminders();

  $('btn-notify').addEventListener('click', function () {
    if (!('Notification' in window)) {
      jarvisSays('Boss, is browser me notification support nahi hai. Reminder screen par aur awaaz me milega.',
        'Notifications are not supported here, sir.');
      return;
    }
    Notification.requestPermission().then(function (perm) {
      jarvisSays(perm === 'granted'
        ? 'Notification permission mil gayi boss. Reminder time par phone par bhi aayega.'
        : 'Permission nahi mili boss — koi baat nahi, reminder yahin screen par aur awaaz me dunga.',
        perm === 'granted' ? 'Notifications enabled, sir.' : 'Understood, sir.');
    });
  });

  /* ------------------------------ weather ----------------------------- */
  /* Open-Meteo: free, no API key. Geocode the city (default Delhi,
     Md's area), then fetch current conditions. */

  var WEATHER_CODES = {
    0: 'saaf aasmaan', 1: 'lagbhag saaf', 2: 'thodi badli', 3: 'badli chhayi hai',
    45: 'kohra', 48: 'kohra', 51: 'halki boonda-baandi', 53: 'boonda-baandi',
    55: 'tez boonda-baandi', 61: 'halki baarish', 63: 'baarish', 65: 'tez baarish',
    71: 'halki barf', 73: 'barf', 75: 'tez barf', 80: 'baarish ke jhonke',
    81: 'baarish ke jhonke', 82: 'tez baarish ke jhonke', 95: 'garaj ke saath baarish'
  };

  function fetchWeather(city) {
    var place = city || 'Delhi';
    var geoUrl = 'https://geocoding-api.open-meteo.com/v1/search?name=' +
      encodeURIComponent(place) + '&count=1&language=en&format=json';
    return fetch(geoUrl)
      .then(function (r) { if (!r.ok) throw new Error('geo'); return r.json(); })
      .then(function (geo) {
        if (!geo.results || !geo.results.length) throw new Error('city-not-found');
        var p = geo.results[0];
        var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + p.latitude +
          '&longitude=' + p.longitude +
          '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m' +
          '&daily=temperature_2m_max,temperature_2m_min&timezone=auto';
        return fetch(url)
          .then(function (r) { if (!r.ok) throw new Error('wx'); return r.json(); })
          .then(function (wx) { return { place: p.name, wx: wx }; });
      });
  }

  function handleWeather(intent) {
    setReactor('thinking');
    fetchWeather(intent.city).then(function (result) {
      var cur = result.wx.current;
      var daily = result.wx.daily;
      var desc = WEATHER_CODES[cur.weather_code] || 'mausam normal hai';
      var reply = 'Boss, ' + result.place + ' me abhi ' + Math.round(cur.temperature_2m) +
        '°C hai, ' + desc + '. Humidity ' + cur.relative_humidity_2m +
        '%, hawa ' + Math.round(cur.wind_speed_10m) + ' km/h.' +
        (daily ? ' Aaj ka max ' + Math.round(daily.temperature_2m_max[0]) +
          '°C, min ' + Math.round(daily.temperature_2m_min[0]) + '°C rahega.' : '');
      jarvisSays(reply, 'It is ' + Math.round(cur.temperature_2m) +
        ' degrees in ' + result.place + ', sir.');
    }).catch(function (err) {
      if (err && err.message === 'city-not-found') {
        jarvisSays('Boss, ye sheher nahi mila. Sahi naam bolo, jaise "weather in Mumbai".',
          'I could not find that city, sir.');
      } else {
        jarvisSays('Boss, mausam abhi nahi mil paaya — internet check karo. Baaki sab system online hai.',
          'Weather is unavailable right now, sir.');
      }
    }).then(function () { setReactor('idle'); });
  }

  /* ------------------------- optional AI brain ------------------------ */

  function askAI(input) {
    var s = state.settings;
    var base = s.aiEndpoint.replace(/\/+$/, '');
    return fetch(base + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + s.aiKey
      },
      body: JSON.stringify({
        model: s.aiModel || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: 'You are JARVIS, Md\'s personal assistant. Md is a hair artist who speaks Roman Hinglish. Reply in short Roman Hinglish, call him boss, be helpful and honest about limits.' },
          { role: 'user', content: input }
        ]
      })
    }).then(function (r) {
      if (!r.ok) throw new Error('ai-' + r.status);
      return r.json();
    }).then(function (data) {
      var text = data && data.choices && data.choices[0] &&
        data.choices[0].message && data.choices[0].message.content;
      if (!text) throw new Error('ai-empty');
      return text.trim();
    });
  }

  /* --------------------------- approval cards ------------------------- */

  function showApproval(intent) {
    els.approval.innerHTML = '';
    var card = document.createElement('div');
    card.className = 'approval-card';
    var titles = {
      post: 'Reel/post karna hai boss? Asli posting Instagram app me hogi — Haan dabane par Instagram khol dunga.',
      message: 'Message bhejna hai boss? Haan dabane par WhatsApp khol dunga, bhejna tumhe hi padega.',
      clear: 'Pakka boss? Saare task, reminder, notes aur settings clear ho jayenge. Ye wapas nahi aayega.'
    };
    var p = document.createElement('p');
    p.textContent = titles[intent.action] || 'Aage badhu boss?';
    var actions = document.createElement('div');
    actions.className = 'approval-actions';
    var haan = document.createElement('button');
    haan.type = 'button'; haan.className = 'btn-haan'; haan.textContent = 'Haan';
    var naa = document.createElement('button');
    naa.type = 'button'; naa.className = 'btn-naa'; naa.textContent = 'Naa';
    haan.addEventListener('click', function () {
      els.approval.innerHTML = '';
      if (intent.action === 'post') {
        jarvisSays('Instagram khol raha hoon boss. Post tum approve karke app se karna.',
          'Opening Instagram, sir.');
        window.open('https://www.instagram.com/', '_blank', 'noopener');
      } else if (intent.action === 'message') {
        jarvisSays('WhatsApp khol raha hoon boss. Message tum dekh ke bhejna.',
          'Opening WhatsApp, sir.');
        window.open('https://web.whatsapp.com/', '_blank', 'noopener');
      } else if (intent.action === 'clear') {
        state = store.clearAll();
        renderPanels();
        jarvisSays('Sab clear kar diya boss. Nayi shuruaat, all systems online.',
          'All data cleared, sir.');
      }
    });
    naa.addEventListener('click', function () {
      els.approval.innerHTML = '';
      jarvisSays('Theek hai boss, cancel kar diya. Kuch nahi hua.', 'Cancelled, sir.');
    });
    actions.appendChild(haan);
    actions.appendChild(naa);
    card.appendChild(p);
    card.appendChild(actions);
    els.approval.appendChild(card);
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* --------------------------- command engine ------------------------- */

  function runCommand(rawText) {
    var text = String(rawText || '').trim();
    if (!text) return;
    addMessage(text, 'user');
    setReactor('thinking');

    var intent = brain.parseCommand(text, { state: state });

    switch (intent.type) {
      case 'task_add':
        state.tasks.push({ id: store.uid(), text: intent.text, done: false, createdAt: Date.now() });
        store.save(state); renderPanels();
        break;
      case 'task_complete': {
        var open = state.tasks.filter(function (t) { return !t.done; });
        var target = open[intent.index];
        if (target) {
          target.done = true;
          store.save(state); renderPanels();
          intent.reply = 'Done boss! "' + target.text + '" complete mark kar diya.';
          intent.speech = 'Task completed, sir.';
        } else {
          intent.reply = 'Boss, itne task hi nahi hain. "Mere task batao" bolo, list dikha dunga.';
          intent.speech = 'That task does not exist, sir.';
        }
        break;
      }
      case 'reminder_add':
        state.reminders.push({ id: store.uid(), text: intent.text, at: intent.at, fired: false });
        store.save(state); renderPanels();
        break;
      case 'note_add':
        state.notes.push({ id: store.uid(), text: intent.text, createdAt: Date.now() });
        store.save(state); renderPanels();
        break;
      case 'open_site':
      case 'search':
        window.open(intent.url, '_blank', 'noopener');
        break;
      case 'export':
        downloadExport();
        break;
      case 'approval':
        addMessage(intent.reply, 'jarvis');
        speakReply(intent);
        showApproval(intent);
        setReactor('alert');
        return;
      case 'weather':
        addMessage(intent.reply, 'jarvis');
        handleWeather(intent);
        return;
      case 'unknown':
        if (state.settings.aiEndpoint && state.settings.aiKey) {
          askAI(intent.input).then(function (answer) {
            jarvisSays(answer, answer);
          }).catch(function () {
            jarvisSays('Boss, AI brain se jawab nahi aaya — endpoint/key check karo Settings me. ' +
              'Tab tak local brain hazir hai, "help" bolo.',
              'The AI brain did not respond, sir.');
          }).then(function () { setReactor('idle'); });
          return;
        }
        break;
    }

    setTimeout(function () {
      addMessage(intent.reply, 'jarvis');
      speakReply(intent);
      if (!state.settings.speechOn) setReactor('idle');
    }, 220);
  }

  function downloadExport() {
    var blob = new Blob([store.exportJSON(state)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'jarvis-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  els.form.addEventListener('submit', function (event) {
    event.preventDefault();
    var value = els.input.value;
    els.input.value = '';
    els.hint.hidden = true;
    runCommand(value);
  });

  document.querySelectorAll('[data-cmd]').forEach(function (btn) {
    btn.addEventListener('click', function () { runCommand(btn.getAttribute('data-cmd')); });
  });
  $('btn-morning').addEventListener('click', function () { runCommand('morning report do'); });

  /* ------------------------------ voice in ---------------------------- */

  var recognition = null;
  var dictationArmed = false;
  var dictationTimer = null;

  els.mic.addEventListener('click', function () {
    voice.stopSpeaking();

    if (voice.recognitionUsable()) {
      if (recognition) { recognition.stop(); return; }
      setReactor('listening');
      els.mic.classList.add('listening');
      els.input.placeholder = 'Sun raha hoon boss… bolo';
      recognition = voice.listen({
        onTranscript: function (finalText, interim) {
          els.input.value = (finalText + ' ' + interim).trim();
        },
        onError: function (err) {
          els.mic.classList.remove('listening');
          recognition = null;
          setReactor('idle');
          if (err === 'not-allowed' || err === 'service-not-allowed') {
            startDictationFallback();
          } else if (err !== 'aborted') {
            jarvisSays('Boss, awaaz saaf nahi aayi. Phir se mic dabao, ya likh ke bhejo.',
              'I could not hear that clearly, sir.');
          }
        },
        onEnd: function (finalText) {
          els.mic.classList.remove('listening');
          recognition = null;
          els.input.placeholder = 'Bolo ya likho boss… jaise: morning report do';
          setReactor('idle');
          if (finalText) {
            els.input.value = '';
            runCommand(finalText);
          }
        }
      });
      return;
    }

    /* iOS / unsupported: keyboard dictation fallback. Focusing the input
       synchronously inside the tap handler opens the keyboard on iOS. */
    if (dictationArmed) {
      dictationArmed = false;
      els.hint.hidden = true;
      els.mic.classList.remove('listening');
      setReactor('idle');
      return;
    }
    startDictationFallback();
  });

  function startDictationFallback() {
    dictationArmed = true;
    els.hint.hidden = false;
    els.mic.classList.add('listening');
    setReactor('listening');
    els.input.focus();
  }

  /* While dictation is armed, auto-send after a pause in typing —
     dictated words arrive in bursts, so 1.8s of silence means done. */
  els.input.addEventListener('input', function () {
    if (!dictationArmed) return;
    clearTimeout(dictationTimer);
    dictationTimer = setTimeout(function () {
      var value = els.input.value.trim();
      if (!value) return;
      dictationArmed = false;
      els.hint.hidden = true;
      els.mic.classList.remove('listening');
      els.input.value = '';
      runCommand(value);
    }, 1800);
  });

  /* ------------------------------ settings ---------------------------- */

  var backdrop = $('settings-backdrop');
  var setEls = {
    callName: $('set-callname'), speech: $('set-speech'),
    spokenLang: $('set-spoken-lang'), voiceSel: $('set-voice'),
    rate: $('set-rate'), pitch: $('set-pitch'),
    rateVal: $('rate-val'), pitchVal: $('pitch-val'),
    aiEndpoint: $('set-ai-endpoint'), aiModel: $('set-ai-model'), aiKey: $('set-ai-key'),
    msg: $('settings-msg')
  };

  function fillVoiceOptions() {
    var voices = voice.listVoices();
    setEls.voiceSel.innerHTML = '';
    if (!voices.length) {
      var opt = document.createElement('option');
      opt.textContent = 'Is device par voice list nahi mili';
      setEls.voiceSel.appendChild(opt);
      els.statusVoice.textContent = 'Default';
      return;
    }
    voices.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v.voiceURI;
      opt.textContent = v.name + ' (' + v.lang + ')';
      setEls.voiceSel.appendChild(opt);
    });
    var chosen = voice.pickVoice(state.settings);
    if (chosen) {
      setEls.voiceSel.value = chosen.voiceURI;
      els.statusVoice.textContent = chosen.lang.toUpperCase();
    }
  }
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = fillVoiceOptions;
  }

  function fillSettings() {
    var s = state.settings;
    setEls.callName.value = s.callName;
    setEls.speech.checked = !!s.speechOn;
    setEls.spokenLang.value = s.spokenLang;
    setEls.rate.value = s.rate;
    setEls.pitch.value = s.pitch;
    setEls.rateVal.textContent = '(' + s.rate + ')';
    setEls.pitchVal.textContent = '(' + s.pitch + ')';
    setEls.aiEndpoint.value = s.aiEndpoint || '';
    setEls.aiModel.value = s.aiModel || '';
    setEls.aiKey.value = s.aiKey || '';
    fillVoiceOptions();
  }

  function saveSettingsFromForm() {
    var s = state.settings;
    s.callName = setEls.callName.value;
    s.speechOn = setEls.speech.checked;
    s.spokenLang = setEls.spokenLang.value;
    if (setEls.voiceSel.value) s.voiceURI = setEls.voiceSel.value;
    s.rate = parseFloat(setEls.rate.value);
    s.pitch = parseFloat(setEls.pitch.value);
    s.aiEndpoint = setEls.aiEndpoint.value.trim();
    s.aiModel = setEls.aiModel.value.trim();
    s.aiKey = setEls.aiKey.value.trim();
    setEls.rateVal.textContent = '(' + s.rate + ')';
    setEls.pitchVal.textContent = '(' + s.pitch + ')';
    store.save(state);
    renderPanels();
  }

  ['change', 'input'].forEach(function (evt) {
    backdrop.addEventListener(evt, function (e) {
      if (e.target && e.target.id !== 'file-import') saveSettingsFromForm();
    });
  });

  $('btn-settings').addEventListener('click', function () {
    fillSettings();
    setEls.msg.textContent = '';
    backdrop.hidden = false;
  });
  $('btn-settings-close').addEventListener('click', function () { backdrop.hidden = true; });
  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop) backdrop.hidden = true;
  });

  $('btn-voice-test').addEventListener('click', function () {
    saveSettingsFromForm();
    var wasOn = state.settings.speechOn;
    state.settings.speechOn = true;
    voice.speak('All systems are online, sir. JARVIS at your service.', state.settings, {
      onStart: function () { setReactor('speaking'); },
      onEnd: function () { setReactor('idle'); }
    });
    state.settings.speechOn = wasOn;
  });

  $('btn-export').addEventListener('click', downloadExport);
  $('file-import').addEventListener('change', function (event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      try {
        state = store.importJSON(text);
        renderPanels();
        fillSettings();
        setEls.msg.textContent = 'Data import ho gaya boss.';
        jarvisSays('Backup restore ho gaya boss. Saara data wapas aa gaya.',
          'Backup restored, sir.');
      } catch (err) {
        setEls.msg.textContent = err.message;
      }
      event.target.value = '';
    });
  });

  /* ------------------------------- boot ------------------------------- */

  renderPanels();
  fillVoiceOptions();

  var hour = new Date().getHours();
  var greet = brain.greetingForHour(hour);
  addMessage(greet.hi + ' boss! Main JARVIS hoon — all systems online. ' +
    'Mic dabao aur Hinglish me bolo, ya neeche likho. "Help" bolne par saari powers bata dunga.', 'jarvis');
  /* Browsers block speech before first interaction, so the spoken
     greeting waits for Md's first tap anywhere. */
  var greeted = false;
  document.addEventListener('pointerdown', function greetOnce() {
    if (greeted) return;
    greeted = true;
    document.removeEventListener('pointerdown', greetOnce);
    voice.speak(greet.en + ', sir. All systems are online. How may I assist you?',
      state.settings, {
        onStart: function () { setReactor('speaking'); },
        onEnd: function () { setReactor('idle'); }
      });
  });

  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline shell is a bonus */ });
  }
})();
