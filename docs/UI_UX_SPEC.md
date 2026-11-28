# UI / UX Specification

Designed for **Kamla ji, 67**: weak eyesight, shaky hands, Hindi-first, frightened in the moment. Every design decision follows three rules: **calm, big, one thing at a time**.

## 1. Design tokens (`app/globals.css`)

```css
:root {
  /* surface */
  --bg: #FBF8F3;            /* warm off-white, less glare than pure white */
  --surface: #FFFFFF;
  --ink: #1C1B1A;           /* body text, 16:1 on bg */
  --ink-muted: #57534E;     /* 7:1 */
  --brand: #1D4ED8;         /* trust blue, mic button */
  --brand-ink: #FFFFFF;
  /* verdict */
  --risk-high: #B91C1C;     --risk-high-bg: #FEE2E2;
  --risk-med:  #B45309;     --risk-med-bg:  #FEF3C7;
  --risk-low:  #15803D;     --risk-low-bg:  #DCFCE7;
  --focus: #F59E0B;
  /* type */
  --font-sans: "Noto Sans", "Noto Sans Devanagari", system-ui, sans-serif;
  --text-body: 20px;  --text-lg: 24px;  --text-xl: 30px;  --text-2xl: 38px;
  --leading: 1.5;
  /* shape */
  --radius: 20px;  --radius-pill: 999px;
  --tap-min: 56px;
}
```
- Body text never below 20 px; verdict title 38 px bold.
- Line length ≤ 32 characters on the verdict card.
- Colour is never the only signal: each risk has an icon (⛔ high, ⚠️ medium, ✅ low) and a word (**KHATRA**, **SAAVDHAAN**, **THEEK LAGTA HAI**).

## 2. Screens

### S0 Consent (first visit)
- Logo + "Sentinel · Pehle Poocho".
- Three short lines with icons:
  1. 🎤 "Aap boliye, hum sunenge aur samjhayenge."
  2. 🔒 "Aapki awaaz save nahi hoti."
  3. 👨‍👩‍👧 "Parivaar ko tabhi batayenge jab aap kahenge."
- Language picker (हिन्दी | Hinglish | English).
- BigButton "Theek hai, shuru karein".

### S1 Home / Talk (idle)
- Top bar: small logo left; "Parivaar" (👨‍👩‍👧) right.
- Centre: heading "Koi call ya message ajeeb laga?" (30 px).
- Mic button: 168 px circle, brand blue, white mic icon, label below "Bataiye, kya hua?".
- Below: "Sample sunein" (text button) · ⌨️ icon button.
- Footer: "Emergency? 1930 par call karein" with a tel link (always visible).

### S2 Recording
- Mic turns into a red-bordered stop button with a ■ icon; LevelRing pulses with voice level.
- Text: "Sun raha hoon… boliye" and a timer; the countdown appears at 20 s.
- Small "Radd karein" (cancel).

### S3 Thinking
- Transcript bubble (user side, right-aligned, light grey): "Aapne kaha: …".
- Spinner with "Samajh raha hoon…" (never more than one spinner).

### S4 Assistant question / read-back
- Assistant bubble (left, brand-tinted), 24 px text, 🔊 replay button.
- For confirm: two BigButtons side by side, "✅ Haan, sahi hai" and "✏️ Nahi, galat hai", plus the mic below ("ya boliye").

### S5 Verdict
- Full-width card in the risk colour background with a coloured 6 px left border.
- Icon (48 px) + risk word (KHATRA) + pattern label ("Digital arrest dhokha").
- verdictText (24 px), then the one action in a bold pill: "👉 Phone kaat dijiye".
- Line: "Shak ho toh **1930** par call karein".
- Actions stacked vertically (full-width BigButtons, 64 px high):
  1. 📞 "Rohit (beta) ko call karein", primary when a contact exists.
  2. 💬 "Parivaar ko WhatsApp karein".
  3. 💸 "Maine paise bhej diye", outlined red.
- Text link: "Nayi jaanch".
- Feedback prompt after 3 s: "Kya yeh madadgaar tha?" 👍 👎.

### S6 Already paid
- Header (red): "Ghabraiye mat. Abhi yeh kijiye:"
- Giant button (80 px): "📞 1930 par call karein".
- Step list: ① 1930 par call ② Bank ko call karke account block karwayein ③ Neeche ki shikayat copy karke cybercrime.gov.in par daalein.
- Complaint card (monospace-free, 18 px) + "Copy karein" + "Portal kholen".

### S7 Family (`/family`)
- Section "Aapka naam" + language.
- Up to 3 contact rows: name, relation (beta, beti, pati/patni, dost, other), phone with a +91 prefix. "Aur jodein" to add.
- Save button, then a toast "Save ho gaya".
- "Pichli jaanch" history list: date, risk chip, pattern label, summary, 👍/👎 marker.

## 3. Copy guidelines
- Voice: a calm elder child, respectful (*aap*), never alarming words like "aap phans gaye".
- Max 12 words per sentence, max 3 sentences per verdict.
- Always say **what to do**, not just what's wrong.
- Never blame: "Yeh dhokhebaaz bahut chalaak hote hain. Aapne poochkar sahi kiya."
- Add this line after a high-risk verdict when the user did not pay: "Aapne pehle poocha, bahut achha kiya."

## 4. WhatsApp family alert template (`lib/client/whatsapp.ts`)

```
⚠️ Sentinel alert
{name} ji ko abhi ek {riskWord} call/message aaya.
Type: {patternLabel}
Kya hua: {summary}
Unhone paise bheje: {haan/nahi}
Kripya unhe abhi call karein.
```
URL: `https://wa.me/{phoneWithoutPlus}?text={encodeURIComponent(msg)}`. After opening, PATCH the check `familyAlerted: true`.

## 5. Motion
- Mic pulse: scale 1 → 1.06, 1.2 s ease-in-out loop (disabled with reduced motion).
- Screen transitions: 150 ms fade/slide. No bouncing.
- Verdict card: one gentle 200 ms fade-in. High risk also gets one 300 ms vibration (`navigator.vibrate(300)`).

## 6. Accessibility checklist
- [ ] Contrast AA for all text (AAA for body where possible).
- [ ] Focus outlines visible (`--focus`, 3 px).
- [ ] All buttons have text labels (not icon-only), except ⌨️ and 🔊, which get `aria-label`.
- [ ] `lang` attribute set per language on text nodes (`hi` / `en`).
- [ ] Works with 200% zoom without horizontal scroll.
- [ ] TalkBack reads the verdict in order: risk, pattern, text, action.

## 7. Visual identity (for deck and video)
- Name: **Sentinel**, tagline "Pehle poocho, phir paisa bhejo."
- Logo: a burgundy shield guarding a white voice waveform (see `lib/brandMark.ts`, `public/logo.svg`).
- Illustration style: flat, warm, older Indian characters (no stock photos of real people).
