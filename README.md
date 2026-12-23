# J.A.R.V.I.S. — Md ka Personal AI Assistant 🤖

Movie wala JARVIS, tumhare phone ke liye. Tum **Hinglish me command** do, screen par
Hinglish jawab milega aur awaaz **film-style gehri British English** me bolegi —
*"All systems are online, sir."*

Koi build step nahi hai. Sirf HTML/CSS/JS hai — file kholo aur chalao.

## Features

- **Arc-reactor HUD** — dark cinematic dashboard, reactor sunne/sochne/bolne par react karta hai
- **Voice out** — gehri male British voice apne aap chunti hai, voice picker + speed/pitch control, "Suno" test button
- **Voice in** — jahan browser support kare wahan live speech recognition; iPhone par keyboard-dictation fallback (neeche dekho)
- **Hinglish command brain:**
  - Time / date — *"time kya hai"*, *"aaj ki date"*
  - Mausam — *"mausam kaisa hai"*, *"weather in Mumbai"* (Open-Meteo, bina API key; default Delhi)
  - Calculator — *"25 * 4 kitna hua"* (safe parser, `eval` nahi)
  - Task — *"task add karo reel edit"*, *"mere task batao"*, *"task 1 complete"*
  - Reminder — *"5 minute me paani ka reminder"*, *"kal subah 9 baje client ko call yaad dilana"* (notification + awaaz + vibration)
  - Notes/memory — *"note karo …"*, *"mere notes batao"*
  - Morning report — *"morning report do"* (date, pending kaam, reminder)
  - Smart alerts — jald aane wale reminder, zyada pending kaam, offline warning
  - Website kholo — Instagram, YouTube, Gmail, WhatsApp, GitHub, Maps, Calendar, Drive, Canva, Spotify
  - Web search — *"search karo trending hairstyle"*
  - Joke / shayari, help command
  - **Approval cards (Haan/Naa)** — post/message/clear se pehle hamesha tumhari haan
- **Data sirf tumhare device par** — localStorage; JSON export/import backup
- **Settings** — boss/sir naam, awaaz on/off, bolne ki language, voice, speed, pitch
- **Optional AI brain** — Settings me apna OpenAI-compatible endpoint + key jodo toh
  local brain se bahar ke sawaalon ka jawab bhi milega. Key sirf tumhare device ke
  localStorage me rehti hai, code me kabhi nahi. Khali chhoda toh local brain
  imaandari se bata dega ki ye command uske paas nahi hai.
- **PWA** — home screen par install ho jata hai, offline shell chalta hai

## Kaise chalaye

### Option 1: GitHub Pages (phone ke liye best)
1. Is repo me **Settings → Pages** kholo
2. Source: **Deploy from a branch**, branch: **main**, folder: **/(root)** chuno, Save karo
3. 1-2 minute me link milega: `https://zahidkhan1822.github.io/jarvis.01/`
4. iPhone Safari me link kholo → Share → **Add to Home Screen** — JARVIS app ban jayega

### Option 2: Local
`index.html` file browser me khol do. Bas. (PWA/offline ke liye Pages ya local server chahiye.)

## iPhone par bol ke command dena (zaroori setup)

iPhone ke in-app browser me web speech recognition block hota hai, isliye JARVIS
keyboard-dictation wala rasta use karta hai:

1. iPhone **Settings → General → Keyboard → Dictation** ko **ON** karo
2. JARVIS me bada **mic button** dabao — keyboard khul jayega
3. Keyboard par **mic wala button** (space bar ke paas) dabao aur bolo
4. Bola hua likha jayega aur thodi der rukne par apne aap bhej diya jayega

## Imaandari wali limits (jo browser me possible nahi)

- **"Jarvis" bolne par hamesha sunna (wake word)** browser me possible nahi — mic dabana padega
- **Phone/home control** (light, AC, suit 😄) bina connected devices ke possible nahi
- **Asli Instagram post / WhatsApp message** JARVIS khud nahi bhejta — Haan dabane par
  app khol deta hai, bhejna tumhe hi padega. Ye safety ke liye hai.
- Reminder tabhi bajega jab JARVIS page/app khula ho (browser ki limit hai)
- Mausam/search/AI ke liye internet chahiye; baaki sab offline chalta hai

## Code structure

```
index.html          — HUD layout
css/styles.css      — arc-reactor theme
js/brain.js         — pure Hinglish command parser (testable, koi DOM nahi)
js/store.js         — localStorage persistence + export/import
js/voice.js         — speech out (British male voice) + speech in / iOS fallback
js/app.js           — sab kuch jodne wala app logic
sw.js               — PWA offline shell
manifest.webmanifest
tests/brain.test.js — Node tests
```

## Tests

```bash
node tests/brain.test.js   # ya: npm test
npm run check              # saari JS files ki syntax check
```

---

*Boss ke liye banaya gaya. All systems online, sir.* 😎
