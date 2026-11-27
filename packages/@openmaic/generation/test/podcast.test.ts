import { describe, expect, it } from 'vitest';
import {
  PODCAST_COHOST_VOICE,
  PODCAST_MAX_TURNS,
  PODCAST_MIN_TURNS,
  parsePodcastScript,
  podcastActions,
  podcastTurnsOf,
  podcastWidgetConfig,
  renderPodcastHtml,
  type PodcastScript,
  type PodcastTurn,
} from '@openmaic/generation';

const EN_TURNS = [
  { speaker: 'teacher', text: 'Why does a kettle switch itself off?', kind: 'hook' },
  { speaker: 'student', text: 'Because the water is hot?' },
  { speaker: 'teacher', text: 'A strip of two metals bends as it heats.', kind: 'did_you_know' },
  { speaker: 'student', text: 'So the bend breaks the circuit.' },
  { speaker: 'teacher', text: 'Exactly: heat, bend, off.', kind: 'recap' },
];

const AR_TURNS = [
  { speaker: 'المعلم', text: 'لماذا ينطفئ الإبريق الكهربائي وحده؟' },
  { speaker: 'الطالب', text: 'لأن الماء صار ساخنًا؟' },
  { speaker: 'المعلم', text: 'شريط من معدنين ينحني عندما يسخن.' },
  { speaker: 'الطالب', text: 'فينقطع التيار إذن.' },
];

const json = (value: unknown) => JSON.stringify(value);

function parsed(response: string, fallbackTitle = 'Fallback title'): PodcastScript {
  const script = parsePodcastScript(response, fallbackTitle);
  expect(script).not.toBeNull();
  return script!;
}

/** The JSON the page boots from, read back out of the rendered document. */
function widgetConfigOf(html: string): unknown {
  const match = html.match(
    /<script type="application\/json" id="widget-config">([\s\S]*?)<\/script>/,
  );
  expect(match).not.toBeNull();
  return JSON.parse(match![1]!);
}

describe('parsePodcastScript', () => {
  it('reads a bare JSON answer', () => {
    const script = parsed(json({ title: 'The kettle', turns: EN_TURNS, takeaways: ['Heat bends'] }));
    expect(script.title).toBe('The kettle');
    expect(script.turns).toEqual([
      { speaker: 'teacher', text: 'Why does a kettle switch itself off?', kind: 'hook' },
      { speaker: 'student', text: 'Because the water is hot?' },
      { speaker: 'teacher', text: 'A strip of two metals bends as it heats.', kind: 'didYouKnow' },
      { speaker: 'student', text: 'So the bend breaks the circuit.' },
      { speaker: 'teacher', text: 'Exactly: heat, bend, off.', kind: 'recap' },
    ]);
    expect(script.takeaways).toEqual(['Heat bends']);
  });

  it('accepts JSON inside a code fence, with prose around it', () => {
    const body = json({ title: 'The kettle', turns: EN_TURNS });
    for (const response of [
      '```json\n' + body + '\n```',
      '```\n' + body + '\n```',
      'Here is the script you asked for:\n\n```json\n' + body + '\n```\n\nEnjoy!',
      'Sure. ' + body + ' Hope that helps.',
    ]) {
      const script = parsed(response);
      expect(script.title).toBe('The kettle');
      expect(script.turns).toHaveLength(EN_TURNS.length);
    }
  });

  it('refuses an answer with no conversation in it', () => {
    for (const response of [
      '',
      'I cannot write that.',
      '```json\n{ "turns": [ {"speaker": "teacher" \n```',
      json([{ speaker: 'teacher', text: 'x' }]),
      json({ title: 'No turns' }),
      json({ turns: 'teacher: hi' }),
    ]) {
      expect(parsePodcastScript(response, 'T')).toBeNull();
    }
  });

  it(`refuses fewer than ${PODCAST_MIN_TURNS} spoken turns`, () => {
    expect(PODCAST_MIN_TURNS).toBe(4);
    expect(parsePodcastScript(json({ turns: EN_TURNS.slice(0, 3) }), 'T')).toBeNull();
    expect(parsePodcastScript(json({ turns: EN_TURNS.slice(0, 4) }), 'T')).not.toBeNull();
    // Turns without a known speaker or without words are not spoken turns.
    const padded = [
      ...EN_TURNS.slice(0, 3),
      { speaker: 'student', text: '   ' },
      { speaker: 'narrator-9', text: 'Somebody else' },
      { text: 'Nobody' },
      'not a turn',
      null,
    ];
    expect(parsePodcastScript(json({ turns: padded }), 'T')).toBeNull();
  });

  it('refuses a script with one voice only', () => {
    const lecture = EN_TURNS.map((turn) => ({ ...turn, speaker: 'teacher' }));
    const monologue = EN_TURNS.map((turn) => ({ ...turn, speaker: 'student' }));
    expect(parsePodcastScript(json({ turns: lecture }), 'T')).toBeNull();
    expect(parsePodcastScript(json({ turns: monologue }), 'T')).toBeNull();
  });

  it(`keeps at most ${PODCAST_MAX_TURNS} turns`, () => {
    const long = Array.from({ length: 30 }, (_, i) => ({
      speaker: i % 2 === 0 ? 'teacher' : 'student',
      text: `Line ${i}`,
    }));
    const script = parsed(json({ turns: long }));
    expect(script.turns).toHaveLength(PODCAST_MAX_TURNS);
    expect(script.turns[0]!.text).toBe('Line 0');
  });

  it('detects right-to-left from Arabic text and uses the Arabic labels', () => {
    const script = parsed(json({ title: 'الإبريق الكهربائي', turns: AR_TURNS }));
    expect(script.dir).toBe('rtl');
    expect(script.turns.map((turn) => turn.speaker)).toEqual([
      'teacher',
      'student',
      'teacher',
      'student',
    ]);
    expect(script.labels).toMatchObject({
      show: 'بودكاست الدرس',
      teacherRole: 'المعلّم',
      studentRole: 'الطالب',
      didYouKnow: 'هل تعلم؟',
      recap: 'خلاصة الحلقة',
    });
    // Unnamed hosts are called by their role, in the same language.
    expect(script.hosts).toEqual({ teacher: 'المعلّم', student: 'الطالب' });
  });

  it('reads an English script as left-to-right with the English labels', () => {
    const script = parsed(json({ turns: EN_TURNS }));
    expect(script.dir).toBe('ltr');
    expect(script.labels).toMatchObject({
      show: 'Lesson podcast',
      teacherRole: 'Teacher',
      studentRole: 'Student',
    });
    expect(script.hosts).toEqual({ teacher: 'Teacher', student: 'Student' });
  });

  it('detects direction from the spoken text even under an English title', () => {
    expect(parsed(json({ title: 'Kettle', turns: AR_TURNS })).dir).toBe('rtl');
    // ...and from the fallback title when the answer has none.
    expect(parsed(json({ turns: EN_TURNS }), 'درس الحرارة').dir).toBe('rtl');
  });

  it('falls back to the scene title, and keeps what the model named', () => {
    expect(parsed(json({ turns: EN_TURNS }), 'Scene title').title).toBe('Scene title');
    expect(parsed(json({ title: '   ', turns: EN_TURNS }), 'Scene title').title).toBe(
      'Scene title',
    );
    const named = parsed(
      json({
        turns: EN_TURNS,
        hosts: { teacher: 'Ms. Noor', student: 'Sami' },
        labels: { show: 'Science on air', play: 42 },
        takeaways: ['One', '', 7, 'Two', 'Three', 'Four', 'Five', 'Six'],
      }),
    );
    expect(named.hosts).toEqual({ teacher: 'Ms. Noor', student: 'Sami' });
    expect(named.labels.show).toBe('Science on air');
    // A label that is not text keeps the built-in one.
    expect(named.labels.play).toBe('Play');
    expect(named.takeaways).toEqual(['One', 'Two', 'Three', 'Four', 'Five']);
  });

  it('collapses whitespace in what will be spoken', () => {
    const turns = [{ speaker: ' Teacher ', text: '  Two\n\nlines\tand   spaces ' }, ...EN_TURNS];
    expect(parsed(json({ turns })).turns[0]).toEqual({
      speaker: 'teacher',
      text: 'Two lines and spaces',
    });
  });
});

describe('podcastActions', () => {
  const turns: PodcastTurn[] = [
    { speaker: 'teacher', text: 'First' },
    { speaker: 'student', text: 'Second' },
    { speaker: 'student', text: 'Third' },
    { speaker: 'teacher', text: 'Fourth', kind: 'recap' },
  ];

  it('moves the page to each turn, then speaks it', () => {
    let next = 0;
    const actions = podcastActions(turns, () => `id-${(next += 1)}`);

    expect(actions).toHaveLength(turns.length * 2);
    expect(actions.map((action) => action.type)).toEqual([
      'widget_setState',
      'speech',
      'widget_setState',
      'speech',
      'widget_setState',
      'speech',
      'widget_setState',
      'speech',
    ]);
    expect(actions.filter((action) => action.type === 'widget_setState')).toEqual([
      { id: 'id-1', type: 'widget_setState', state: { turn: 0 } },
      { id: 'id-3', type: 'widget_setState', state: { turn: 1 } },
      { id: 'id-5', type: 'widget_setState', state: { turn: 2 } },
      { id: 'id-7', type: 'widget_setState', state: { turn: 3 } },
    ]);
    expect(new Set(actions.map((action) => action.id)).size).toBe(actions.length);
  });

  it('speaks the student turns as the co-host and the teacher turns as the narrator', () => {
    let next = 0;
    const speech = podcastActions(turns, () => `id-${(next += 1)}`).filter(
      (action) => action.type === 'speech',
    );
    expect(PODCAST_COHOST_VOICE).toBe('cohost');
    expect(speech).toEqual([
      { id: 'id-2', type: 'speech', text: 'First' },
      { id: 'id-4', type: 'speech', text: 'Second', voice: PODCAST_COHOST_VOICE },
      { id: 'id-6', type: 'speech', text: 'Third', voice: PODCAST_COHOST_VOICE },
      { id: 'id-8', type: 'speech', text: 'Fourth' },
    ]);
    // A teacher turn carries no voice key at all, so the narrator's applies.
    expect(speech[0]).not.toHaveProperty('voice');
  });

  it('derives nothing from an empty script', () => {
    expect(podcastActions([], () => 'unused')).toEqual([]);
  });
});

describe('renderPodcastHtml', () => {
  it('embeds the script as the widget config the page boots from', () => {
    const script = parsed(json({ title: 'The kettle', turns: EN_TURNS, takeaways: ['Heat bends'] }));
    const html = renderPodcastHtml(script);

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<script type="application/json" id="widget-config">');
    const config = widgetConfigOf(html);
    expect(config).toEqual(podcastWidgetConfig(script));
    expect(config).toMatchObject({ type: 'podcast', title: 'The kettle', dir: 'ltr' });
    // What the page stores is what the classroom reads the turns back from.
    expect(podcastTurnsOf(config)).toEqual(script.turns);
  });

  it('sets the page direction and language from the script', () => {
    const arabic = renderPodcastHtml(parsed(json({ title: 'الإبريق', turns: AR_TURNS })));
    expect(arabic).toContain('<html lang="ar" dir="rtl">');
    expect(arabic).toContain('بودكاست الدرس');

    const english = renderPodcastHtml(parsed(json({ turns: EN_TURNS })));
    expect(english).toContain('<html lang="en" dir="ltr">');
    expect(english).toContain('Lesson podcast');
  });

  it('keeps a closing script tag inside a turn from ending the config block', () => {
    const hostile = '</script><script>alert("x")</script><!-- & -->';
    const turns = [{ speaker: 'teacher', text: hostile }, ...EN_TURNS.slice(1)];
    const script = parsed(json({ title: 'Safe', turns, takeaways: ['</SCRIPT>'] }));
    expect(script.turns[0]!.text).toBe(hostile);

    const html = renderPodcastHtml(script);
    // Exactly the template's own two script elements open and close.
    expect(html.match(/<script[\s>]/gi)).toHaveLength(2);
    expect(html.match(/<\/script/gi)).toHaveLength(2);
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<!--');
    // The escaping is lossless: the page reads the very same text back.
    expect(widgetConfigOf(html)).toEqual(podcastWidgetConfig(script));
  });

  it('escapes the line separators a script element would end a line on', () => {
    const base = parsed(json({ turns: EN_TURNS }));
    const text = `One${String.fromCharCode(0x2028)}two${String.fromCharCode(0x2029)}three`;
    const script: PodcastScript = {
      ...base,
      turns: [{ speaker: 'teacher', text }, ...base.turns.slice(1)],
    };
    const html = renderPodcastHtml(script);
    expect(html).not.toContain(String.fromCharCode(0x2028));
    expect(html).not.toContain(String.fromCharCode(0x2029));
    expect(widgetConfigOf(html)).toEqual(podcastWidgetConfig(script));
  });

  it('escapes the title, the host names and the labels in the markup', () => {
    const script = parsed(
      json({
        title: 'A <b>bold</b> "title" & more',
        turns: EN_TURNS,
        hosts: { teacher: '<img src=x onerror=1>', student: 'Sam & "Al"' },
        labels: { show: '<i>On air</i>', next: '"><script>' },
      }),
    );
    const html = renderPodcastHtml(script);
    expect(html).toContain('<title>A &lt;b&gt;bold&lt;/b&gt; &quot;title&quot; &amp; more</title>');
    expect(html).toContain('&lt;img src=x onerror=1&gt;');
    expect(html).toContain('Sam &amp; &quot;Al&quot;');
    expect(html).toContain('&lt;i&gt;On air&lt;/i&gt;');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<b>bold</b>');
    expect(html).toContain('aria-label="&quot;&gt;&lt;script&gt;"');
    expect(html.match(/<script[\s>]/gi)).toHaveLength(2);
  });
});
