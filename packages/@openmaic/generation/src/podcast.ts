/**
 * The podcast widget: a short two-voice conversation about the lesson, heard
 * in the classroom and read on a fixed "studio" page.
 *
 * Unlike the other widgets, the model does not write this page. It writes only
 * the SCRIPT (who says what); the page is one hand-built template rendered
 * from that script, and the scene's actions are derived from it turn by turn.
 * A conversation has no layout to invent, so a fixed page is both more
 * reliable (no broken markup, right-to-left handled once) and far cheaper
 * than a generated one.
 *
 * The page listens for the classroom's `SET_WIDGET_STATE` message
 * (`{ turn: n }`) so the transcript follows the narration, and plays itself at
 * reading pace when opened outside a narrated classroom. Framed by a lesson
 * player it hides its own prev / play / next (one transport: the lesson's).
 */
import type { Action } from '@openmaic/dsl';

export type PodcastSpeaker = 'teacher' | 'student';

/** A turn that carries a named moment of the conversation. */
export type PodcastTurnKind = 'hook' | 'didYouKnow' | 'recap';

export interface PodcastTurn {
  speaker: PodcastSpeaker;
  text: string;
  kind?: PodcastTurnKind;
}

/** The fixed page's own words, in the course language. */
export interface PodcastLabels {
  show: string;
  teacherRole: string;
  studentRole: string;
  didYouKnow: string;
  recap: string;
  play: string;
  pause: string;
  next: string;
  previous: string;
  showAll: string;
}

export interface PodcastScript {
  title: string;
  hosts: { teacher: string; student: string };
  turns: PodcastTurn[];
  takeaways: string[];
  labels: PodcastLabels;
  /** Page direction, from the script's own text. */
  dir: 'rtl' | 'ltr';
}

/**
 * The voice token a student turn's speech action carries. The run's narration
 * resolves it to a second advertised voice when the deployment has one, and
 * to the narrator's voice otherwise (`lib/server/generation/run/engine.ts`).
 */
export const PODCAST_COHOST_VOICE = 'cohost';

export const PODCAST_MIN_TURNS = 4;
export const PODCAST_MAX_TURNS = 14;

const LABELS: Record<'ar' | 'en', PodcastLabels> = {
  ar: {
    show: 'بودكاست الدرس',
    teacherRole: 'المعلّم',
    studentRole: 'الطالب',
    didYouKnow: 'هل تعلم؟',
    recap: 'خلاصة الحلقة',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    next: 'التالي',
    previous: 'السابق',
    showAll: 'عرض الحوار كاملًا',
  },
  en: {
    show: 'Lesson podcast',
    teacherRole: 'Teacher',
    studentRole: 'Student',
    didYouKnow: 'Did you know?',
    recap: 'Episode recap',
    play: 'Play',
    pause: 'Pause',
    next: 'Next',
    previous: 'Previous',
    showAll: 'Show the whole conversation',
  },
};

const RTL_SCRIPT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function speakerOf(value: unknown): PodcastSpeaker | null {
  const raw = text(value, 40).toLowerCase();
  if (!raw) return null;
  if (/^(teacher|host|a|معلم|المعلم|المعلّم|الأستاذ|استاذ)$/.test(raw)) return 'teacher';
  if (/^(student|guest|learner|b|طالب|الطالب|طالبة|الطالبة)$/.test(raw)) return 'student';
  return raw.startsWith('t') ? 'teacher' : raw.startsWith('s') ? 'student' : null;
}

function kindOf(value: unknown): PodcastTurnKind | undefined {
  const raw = text(value, 40)
    .toLowerCase()
    .replace(/[\s_-]/g, '');
  if (raw === 'hook') return 'hook';
  if (raw === 'didyouknow') return 'didYouKnow';
  if (raw === 'recap') return 'recap';
  return undefined;
}

/** The JSON object inside a model answer, tolerating fences and stray prose. */
function extractJsonObject(response: string): unknown {
  const fenced = response.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced ? fenced[1]! : response).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

/**
 * A usable script from the model's answer, or null when there is no
 * conversation in it (fewer than {@link PODCAST_MIN_TURNS} spoken turns, or
 * one voice only). Everything optional falls back: the title to the scene's,
 * the labels to the built-in set for the script's own writing direction.
 */
export function parsePodcastScript(response: string, fallbackTitle: string): PodcastScript | null {
  const parsed = extractJsonObject(response);
  if (!isRecord(parsed)) return null;
  const rawTurns = Array.isArray(parsed.turns) ? parsed.turns : [];
  const turns: PodcastTurn[] = [];
  for (const raw of rawTurns) {
    if (!isRecord(raw)) continue;
    const speaker = speakerOf(raw.speaker);
    const line = text(raw.text, 600);
    if (!speaker || !line) continue;
    const kind = kindOf(raw.kind);
    turns.push({ speaker, text: line, ...(kind ? { kind } : {}) });
    if (turns.length >= PODCAST_MAX_TURNS) break;
  }
  if (turns.length < PODCAST_MIN_TURNS) return null;
  if (!turns.some((turn) => turn.speaker === 'teacher')) return null;
  if (!turns.some((turn) => turn.speaker === 'student')) return null;

  const title = text(parsed.title, 140) || fallbackTitle;
  const sample = `${title} ${turns.map((turn) => turn.text).join(' ')}`;
  const rtl = RTL_SCRIPT.test(sample);
  const builtIn = LABELS[rtl ? 'ar' : 'en'];
  const givenLabels = isRecord(parsed.labels) ? parsed.labels : {};
  const labels = Object.fromEntries(
    (Object.keys(builtIn) as (keyof PodcastLabels)[]).map((key) => [
      key,
      text(givenLabels[key], 60) || builtIn[key],
    ]),
  ) as unknown as PodcastLabels;
  const hosts = isRecord(parsed.hosts) ? parsed.hosts : {};
  const takeaways = (Array.isArray(parsed.takeaways) ? parsed.takeaways : [])
    .map((entry) => text(entry, 200))
    .filter(Boolean)
    .slice(0, 5);

  return {
    title,
    hosts: {
      teacher: text(hosts.teacher, 40) || labels.teacherRole,
      student: text(hosts.student, 40) || labels.studentRole,
    },
    turns,
    takeaways,
    labels,
    dir: rtl ? 'rtl' : 'ltr',
  };
}

/** The widget config a podcast scene stores: its script, typed as the widget. */
export interface PodcastWidgetConfigData extends PodcastScript {
  type: 'podcast';
}

export function podcastWidgetConfig(script: PodcastScript): PodcastWidgetConfigData {
  return { type: 'podcast', ...script };
}

function isPodcastTurn(value: unknown): value is PodcastTurn {
  return (
    isRecord(value) &&
    (value.speaker === 'teacher' || value.speaker === 'student') &&
    typeof value.text === 'string' &&
    value.text.trim() !== ''
  );
}

/** The turns of a stored podcast widget config, or [] when it is not one. */
export function podcastTurnsOf(config: unknown): PodcastTurn[] {
  if (!isRecord(config) || config.type !== 'podcast' || !Array.isArray(config.turns)) return [];
  return config.turns.filter(isPodcastTurn);
}

/**
 * The scene's actions, derived from the script: each turn first moves the page
 * to itself, then is spoken — the teacher in the narrator's voice, the student
 * as the co-host. No model call: the script already is the narration.
 */
export function podcastActions(turns: readonly PodcastTurn[], makeId: () => string): Action[] {
  return turns.flatMap((turn, index): Action[] => [
    { id: makeId(), type: 'widget_setState', state: { turn: index } },
    {
      id: makeId(),
      type: 'speech',
      text: turn.text,
      ...(turn.speaker === 'student' ? { voice: PODCAST_COHOST_VOICE } : {}),
    },
  ]);
}

/** JSON that is safe inside a `<script>` element. */
function scriptJson(value: unknown): string {
  // U+2028 / U+2029 are line terminators inside a script element.
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .split(String.fromCharCode(0x2028))
    .join('\\u2028')
    .split(String.fromCharCode(0x2029))
    .join('\\u2029');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PAGE_STYLE = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{font-family:'Cairo','Tajawal','Noto Kufi Arabic','Segoe UI',Tahoma,system-ui,sans-serif;color:#eef0ff;
  background:radial-gradient(1200px 600px at 80% -10%,rgba(244,121,107,.20),transparent 60%),
  radial-gradient(900px 500px at 0% 110%,rgba(125,135,230,.28),transparent 60%),#0b1030;
  display:flex;flex-direction:column;min-height:100%;overflow:hidden;-webkit-tap-highlight-color:transparent}
.top{display:flex;align-items:center;gap:12px;padding:14px clamp(14px,3vw,28px) 8px}
.chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:13px;font-weight:700;
  background:rgba(167,139,250,.18);color:#d9ccff;border:1px solid rgba(167,139,250,.35);white-space:nowrap}
.chip svg{width:15px;height:15px}
h1{font-size:clamp(17px,2.4vw,24px);font-weight:800;line-height:1.35;min-width:0;flex:1;
  overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.studio{display:grid;grid-template-columns:minmax(150px,220px) 1fr;gap:clamp(12px,2.4vw,24px);
  flex:1;min-height:0;padding:6px clamp(14px,3vw,28px) 10px}
.hosts{display:flex;flex-direction:column;gap:12px;justify-content:center}
.host{display:flex;align-items:center;gap:12px;padding:12px;border-radius:18px;background:rgba(255,255,255,.05);
  border:1px solid rgba(255,255,255,.09);transition:border-color .3s,background .3s,transform .3s;opacity:.62}
.host.on{opacity:1;background:rgba(255,255,255,.10);transform:scale(1.02)}
.host[data-speaker=teacher].on{border-color:#f4796b}
.host[data-speaker=student].on{border-color:#a78bfa}
.avatar{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;flex:none;color:#0b1030}
.host[data-speaker=teacher] .avatar{background:linear-gradient(135deg,#ffb4a8,#f4796b)}
.host[data-speaker=student] .avatar{background:linear-gradient(135deg,#d9ccff,#a78bfa)}
.avatar svg{width:30px;height:30px}
.who{min-width:0}
.name{display:block;font-weight:800;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.role{display:block;font-size:13px;color:#b9bfe8}
.eq{display:flex;align-items:flex-end;gap:3px;height:16px;margin-top:6px;visibility:hidden}
.host.on .eq{visibility:visible}
.eq i{display:block;width:3px;border-radius:2px;background:currentColor;height:30%}
.host[data-speaker=teacher] .eq{color:#f4796b}
.host[data-speaker=student] .eq{color:#a78bfa}
.playing .host.on .eq i{animation:eq 1s ease-in-out infinite}
.eq i:nth-child(2){animation-delay:.15s}.eq i:nth-child(3){animation-delay:.3s}
.eq i:nth-child(4){animation-delay:.45s}.eq i:nth-child(5){animation-delay:.6s}
@keyframes eq{0%,100%{height:25%}50%{height:100%}}
.talk{display:flex;flex-direction:column;gap:10px;overflow-y:auto;min-height:0;padding:6px 4px 12px;scroll-behavior:smooth;
  scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent}
.turn{max-width:min(92%,640px);padding:12px 16px;border-radius:18px;font-size:clamp(16px,1.9vw,19px);line-height:1.75;
  background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.09);cursor:pointer;text-align:start;color:inherit;
  font-family:inherit;opacity:.5;transition:opacity .35s,transform .35s,background .35s,border-color .35s;
  animation:rise .4s cubic-bezier(.2,.9,.3,1.15) both}
.turn[hidden]{display:none}
.turn.teacher{align-self:flex-start;border-start-start-radius:6px}
.turn.student{align-self:flex-end;border-start-end-radius:6px;background:rgba(167,139,250,.13)}
.turn.on{opacity:1;background:rgba(244,121,107,.16);border-color:rgba(244,121,107,.6)}
.turn.student.on{background:rgba(167,139,250,.24);border-color:rgba(167,139,250,.75)}
.turn .tag{display:block;font-size:12.5px;font-weight:800;margin-bottom:2px;color:#ffd08a}
.turn .by{display:block;font-size:12.5px;font-weight:700;color:#b9bfe8;margin-bottom:2px}
@keyframes rise{from{opacity:0;transform:translateY(10px)}to{transform:none}}
.recap{align-self:stretch;padding:14px 16px;border-radius:18px;background:rgba(95,211,154,.12);
  border:1px solid rgba(95,211,154,.4);animation:rise .4s both}
.recap[hidden]{display:none}
.recap h2{font-size:15px;font-weight:800;color:#8ff0c0;margin-bottom:6px}
.recap li{margin-inline-start:18px;font-size:clamp(15px,1.7vw,17px);line-height:1.8}
.bar{display:flex;align-items:center;gap:10px;padding:10px clamp(14px,3vw,28px) calc(12px + env(safe-area-inset-bottom));
  border-top:1px solid rgba(255,255,255,.09);background:rgba(8,11,36,.55);backdrop-filter:blur(8px)}
.btn{min-width:44px;height:44px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);
  color:#eef0ff;display:inline-grid;place-items:center;cursor:pointer;font:inherit;font-weight:700;padding:0 12px}
.btn:disabled{opacity:.35;cursor:default}
.btn.main{background:#f4796b;border-color:#f4796b;color:#1a0f12;min-width:52px}
.btn svg{width:20px;height:20px}
.btn:focus-visible,.turn:focus-visible{outline:3px solid #fff;outline-offset:2px}
[dir=rtl] .flip{transform:scaleX(-1)}
.track{flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}
.fill{height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#a78bfa,#f4796b);transition:width .35s}
[dir=rtl] .fill{background:linear-gradient(270deg,#a78bfa,#f4796b)}
.count{font-size:13px;color:#b9bfe8;min-width:44px;text-align:center}
.all{display:inline-flex;align-items:center;gap:7px;font-size:13px;white-space:nowrap}
@media (max-width:640px){
  .studio{grid-template-columns:1fr;grid-template-rows:auto 1fr}
  .hosts{flex-direction:row}
  .host{flex:1;padding:8px 10px;gap:8px;border-radius:14px}
  .avatar{width:38px;height:38px}.avatar svg{width:22px;height:22px}
  .name{font-size:14px}.role{font-size:12px}
  .all span{display:none}
}
/* Hosted by a lesson player: its bar is the one transport. The page keeps the
   passive parts only (progress, turn count, the full conversation). */
.hosted #prev,.hosted #play,.hosted #next{display:none}
.hosted .all span{display:inline}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

// The page script. Plain ES5-style so it parses everywhere the classroom runs.
const PAGE_SCRIPT = `
(function(){
  var cfg = JSON.parse(document.getElementById('widget-config').textContent);
  var turns = cfg.turns || [], L = cfg.labels || {};
  var talk = document.getElementById('talk'), fill = document.getElementById('fill');
  var count = document.getElementById('count'), recap = document.getElementById('recap');
  var playBtn = document.getElementById('play'), prev = document.getElementById('prev'), next = document.getElementById('next');
  var current = -1, timer = null, playing = false, shownAll = false;
  // Inside a lesson player (any parent frame) the lesson's own bar plays the
  // conversation through SET_WIDGET_STATE, so this page shows no second
  // prev / play / next. Opened on its own, it keeps them and plays itself.
  var hosted = true;
  try { hosted = window.parent !== window; } catch (e) {}
  if (hosted) document.documentElement.classList.add('hosted');
  var ICON_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';

  function el(tag, cls, txt){ var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }

  var nodes = turns.map(function(turn, i){
    var b = el('button', 'turn ' + turn.speaker);
    b.type = 'button'; b.hidden = true; b.setAttribute('data-turn', i);
    if (turn.kind === 'didYouKnow') b.appendChild(el('span', 'tag', L.didYouKnow));
    b.appendChild(el('span', 'by', turn.speaker === 'teacher' ? cfg.hosts.teacher : cfg.hosts.student));
    b.appendChild(el('span', '', turn.text));
    b.addEventListener('click', function(){ stop(); go(i); });
    talk.insertBefore(b, recap);
    return b;
  });

  (cfg.takeaways || []).forEach(function(line){ document.getElementById('points').appendChild(el('li', '', line)); });

  function go(i){
    if (!turns.length) return;
    i = Math.max(0, Math.min(turns.length - 1, i));
    current = i;
    nodes.forEach(function(n, k){
      n.hidden = !shownAll && k > i;
      n.classList.toggle('on', k === i);
    });
    var speaker = turns[i].speaker;
    document.querySelectorAll('.host').forEach(function(h){ h.classList.toggle('on', h.getAttribute('data-speaker') === speaker); });
    recap.hidden = !((cfg.takeaways || []).length && (shownAll || i === turns.length - 1));
    fill.style.width = ((i + 1) / turns.length * 100) + '%';
    count.textContent = (i + 1) + ' / ' + turns.length;
    prev.disabled = i <= 0; next.disabled = i >= turns.length - 1;
    var target = (i === turns.length - 1 && !recap.hidden) ? recap : nodes[i];
    if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    publish();
  }

  // Reading pace: about 2.3 words per second, never under 2.5 s a turn.
  function dwell(i){ return Math.max(2500, turns[i].text.split(/\\s+/).length / 2.3 * 1000 + 600); }
  function tick(){
    if (current >= turns.length - 1) { stop(); return; }
    go(current + 1);
    timer = setTimeout(tick, dwell(current));
  }
  function setPlaying(on){
    playing = on;
    document.body.classList.toggle('playing', on);
    playBtn.innerHTML = on ? ICON_PAUSE : ICON_PLAY;
    playBtn.setAttribute('aria-label', on ? L.pause : L.play);
  }
  function play(){
    if (current >= turns.length - 1) go(0);
    setPlaying(true);
    timer = setTimeout(tick, dwell(Math.max(current, 0)));
  }
  function stop(){ if (timer) clearTimeout(timer); timer = null; setPlaying(false); }

  function publish(){
    try { parent.postMessage({ type: 'WIDGET_STATE', state: { turn: current, total: turns.length } }, '*'); } catch (e) {}
  }

  playBtn.addEventListener('click', function(){ playing ? stop() : play(); });
  prev.addEventListener('click', function(){ stop(); go(current - 1); });
  next.addEventListener('click', function(){ stop(); go(current + 1); });
  document.getElementById('all').addEventListener('click', function(){ shownAll = true; stop(); go(Math.max(current, 0)); });
  document.addEventListener('keydown', function(e){
    var forward = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    var back = document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === forward) { stop(); go(current + 1); }
    else if (e.key === back) { stop(); go(current - 1); }
  });

  // The classroom drives the page while the teacher narrates: its own
  // self-paced playback stops, and the equalizer runs with the voice.
  window.addEventListener('message', function(event){
    var data = event.data || {};
    if (data.type !== 'SET_WIDGET_STATE' || !data.state) return;
    var turn = Number(data.state.turn);
    if (!isFinite(turn)) return;
    if (timer) clearTimeout(timer); timer = null;
    setPlaying(true);
    go(turn);
    clearTimeout(window.__podcastIdle);
    window.__podcastIdle = setTimeout(function(){ if (!timer) setPlaying(false); }, dwell(current) + 4000);
  });

  setPlaying(false);
  go(0);
})();
`;

const ICON_HEADPHONES =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-6h3zM3 15a2 2 0 0 0 2 2h1v-6H3z"/></svg>';
const ICON_TEACHER =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/></svg>';
const ICON_STUDENT =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
const ICON_STEP =
  '<svg class="flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
const ICON_BACK =
  '<svg class="flip" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>';

const ICON_LIST =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg>';

const EQ = '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';

/** The complete podcast page for a script: one self-contained HTML document. */
export function renderPodcastHtml(script: PodcastScript): string {
  const { labels, hosts } = script;
  const lang = script.dir === 'rtl' ? 'ar' : 'en';
  const host = (speaker: PodcastSpeaker, name: string, role: string, icon: string) =>
    `<div class="host" data-speaker="${speaker}"><span class="avatar">${icon}</span>` +
    `<span class="who"><span class="name">${escapeHtml(name)}</span>` +
    `${name === role ? '' : `<span class="role">${escapeHtml(role)}</span>`}${EQ}</span></div>`;
  return `<!DOCTYPE html>
<html lang="${lang}" dir="${script.dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="maic-viewport" content="responsive">
<title>${escapeHtml(script.title)}</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<header class="top">
  <span class="chip">${ICON_HEADPHONES}<span>${escapeHtml(labels.show)}</span></span>
  <h1>${escapeHtml(script.title)}</h1>
</header>
<main class="studio">
  <div class="hosts">
    ${host('teacher', hosts.teacher, labels.teacherRole, ICON_TEACHER)}
    ${host('student', hosts.student, labels.studentRole, ICON_STUDENT)}
  </div>
  <div class="talk" id="talk" aria-live="polite">
    <section class="recap" id="recap" hidden><h2>${escapeHtml(labels.recap)}</h2><ul id="points"></ul></section>
  </div>
</main>
<footer class="bar">
  <button class="btn" id="prev" type="button" aria-label="${escapeHtml(labels.previous)}">${ICON_BACK}</button>
  <button class="btn main" id="play" type="button" aria-label="${escapeHtml(labels.play)}"></button>
  <button class="btn" id="next" type="button" aria-label="${escapeHtml(labels.next)}">${ICON_STEP}</button>
  <div class="track" aria-hidden="true"><div class="fill" id="fill"></div></div>
  <span class="count" id="count" dir="ltr"></span>
  <button class="btn all" id="all" type="button" aria-label="${escapeHtml(labels.showAll)}" title="${escapeHtml(labels.showAll)}">${ICON_LIST}<span>${escapeHtml(labels.showAll)}</span></button>
</footer>
<script type="application/json" id="widget-config">${scriptJson(podcastWidgetConfig(script))}</script>
<script>${PAGE_SCRIPT}</script>
</body>
</html>`;
}
