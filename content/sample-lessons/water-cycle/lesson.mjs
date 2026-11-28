/**
 * «رحلة قطرة الماء» — primary science for children aged 6–9: the water cycle
 * told through «قطرة», a friendly water drop. Five scenes: a hook slide that
 * meets قطرة, a teaching slide with the four stations in a circle, a
 * simulation where the child drives the cycle (warm the sea, cool the sky, tap
 * the heavy cloud, follow the river), a tap-first ordering game and a
 * three-question quiz.
 *
 * Visual identity: bright and playful — sky blue fading to white, sunny
 * yellow, grass green, coral and a deep-blue ink, big rounded shapes. Every
 * text colour is ≥ 4.5:1 on the surface it sits on.
 *
 * Science kept honest for young readers: water vapour is invisible; a cloud is
 * tiny droplets of water, not smoke or steam.
 *
 * Format: `content/sample-lessons/README.md`.
 */

// ── Palette ──

const SKY = '#E6F5FF'; // slide background
const SKY_DEEP = '#C7E7FF';
const INK = '#0B3A66';
const MUTED = '#2F5D86';
const BLUE = '#1E88E5';
const WATER = '#3AA0F0';
const SEA = '#1F7BD1';
const SUN = '#FFC83D';
const GRASS = '#3FAE49';
const CORAL = '#FF6F59';
const WHITE = '#FFFFFF';

/** The four stations: fill colour, light tint, and a dark text colour on the tint (≥ 6:1). */
const ST = {
  evap: { color: SUN, tint: '#FFF1C7', dark: '#7A4F00', line: '#F2BE3A' },
  cond: { color: '#8FB3D9', tint: '#EEF3FB', dark: '#2E4A7A', line: '#9DB4D3' },
  rain: { color: BLUE, tint: '#DDEFFF', dark: '#0B5394', line: '#6FB2EE' },
  gather: { color: GRASS, tint: '#E2F5E0', dark: '#1D6B28', line: '#7CC583' },
};

// ── Drawings (paths in their own viewBox, stretched to the element box) ──

const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ellipse = (cx, cy, rx, ry) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

/** The drop character «قطرة», viewBox 100 × 120. */
const DROP = {
  body: 'M50 4C50 4 10 52 10 78A40 40 0 0 0 90 78C90 52 50 4 50 4Z',
  shine: 'M27 66C24 74 24 84 28 92C30 95 34 94 33 90C30 82 30 74 33 68C35 64 29 62 27 66Z',
  eyes: `${ellipse(38, 76, 6, 7.5)}${ellipse(62, 76, 6, 7.5)}`,
  glints: `${circle(40, 73, 2.2)}${circle(64, 73, 2.2)}`,
  cheeks: `${ellipse(27, 90, 6, 4)}${ellipse(73, 90, 6, 4)}`,
  smile: 'M40 92Q50 102 60 92',
};

/** A puffy cloud, viewBox 120 × 70. */
const CLOUD = 'M24 66A20 20 0 0 1 22 28A26 26 0 0 1 70 16A22 22 0 0 1 104 34A16 16 0 0 1 102 66Z';

/** Sun rays, viewBox 100 × 100: twelve triangles around the centre. */
const RAYS = (() => {
  let d = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const pt = (r, da) => {
      const x = 50 + r * Math.cos(a + da);
      const y = 50 + r * Math.sin(a + da);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    d += `M${pt(49, 0)}L${pt(33, 0.17)}L${pt(33, -0.17)}Z`;
  }
  return d;
})();

const lesson = {
  title: 'رحلة قطرة الماء',
  shortTitle: 'رحلة قطرة الماء',
  description:
    'درس علوم للأطفال من 6 إلى 9 سنوات: نرافق «قطرة» في دورة الماء بمحطّاتها الأربع — التبخّر والتكاثف والهطول والتجمّع — بمحاكاة يقودها الطفل، ولعبة ترتيب، واختبار من ثلاثة أسئلة.',
  audience: 'العلوم · للأطفال من 6 إلى 9 سنوات',
  accent: BLUE,
  order: 5,
  maxScenes: 5,
  requirement: 'دورة الماء في الطبيعة للأطفال من 6 إلى 9 سنوات، بأسلوب قصصي مع شخصية قطرة ماء',
  theme: {
    background: SKY,
    ink: INK,
    muted: MUTED,
    accents: [BLUE, GRASS, SUN, CORAL],
    font: 'Cairo',
    surface: 'rgba(11,58,102,0.05)',
  },

  build(k) {
    const { p, text, box, canvas, speech, spotlight, highlight, setState } = k;

    /** A free-form shape: `path` drawn in `viewBox`, stretched to the element box. */
    const shape = (id, left, top, width, height, path, opts = {}) => {
      const { fill = 'rgba(0,0,0,0)', outline, outlineWidth = 2, viewBox = [64, 64] } = opts;
      return {
        id,
        type: 'shape',
        left,
        top,
        width,
        height,
        rotate: 0,
        viewBox,
        path,
        fixedRatio: false,
        fill,
        ...(outline ? { outline: { style: 'solid', width: outlineWidth, color: outline } } : {}),
      };
    };
    const disc = (id, left, top, width, height, fill, outline) =>
      box(id, left, top, width, height, {
        fill,
        radius: Math.min(width, height) / 2,
        ...(outline ? { outline } : {}),
      });

    /** «قطرة» at (left, top), `width` wide (height is 1.2 × width). */
    const qatra = (id, left, top, width, { stroke = 3 } = {}) => {
      const h = Math.round(width * 1.2);
      const vb = { viewBox: [100, 120] };
      return [
        shape(`${id}`, left, top, width, h, DROP.body, { ...vb, fill: WATER, outline: SEA, outlineWidth: stroke }),
        shape(`${id}_shine`, left, top, width, h, DROP.shine, { ...vb, fill: '#BDE3FF' }),
        shape(`${id}_cheeks`, left, top, width, h, DROP.cheeks, { ...vb, fill: '#FF9C8A' }),
        shape(`${id}_eyes`, left, top, width, h, DROP.eyes, { ...vb, fill: INK }),
        shape(`${id}_glints`, left, top, width, h, DROP.glints, { ...vb, fill: WHITE }),
        shape(`${id}_smile`, left, top, width, h, DROP.smile, {
          ...vb,
          outline: INK,
          outlineWidth: Math.max(2, Math.round(width / 36)),
        }),
      ];
    };

    // ── Scene 1: meet «قطرة» ──

    const hook = canvas('wc-hook', [
      // The picture: sky, sun, a cloud, a grassy hill and a puddle where قطرة stands.
      box('h_panel', 40, 50, 400, 460, { fill: SKY_DEEP, radius: 36 }),
      shape('h_rays', 62, 70, 120, 120, RAYS, { viewBox: [100, 100], fill: '#FFD966' }),
      disc('h_sun', 84, 92, 76, 76, SUN, '#F5A623'),
      shape('h_cloud', 244, 92, 168, 98, CLOUD, { viewBox: [120, 70], fill: WHITE, outline: '#A9CDEB' }),
      shape(
        'h_hill',
        40,
        380,
        400,
        130,
        'M0 52Q100 0 200 32T400 22V94A36 36 0 0 1 364 130H36A36 36 0 0 1 0 94Z',
        { viewBox: [400, 130], fill: '#5CC46A' },
      ),
      shape('h_puddle', 118, 438, 244, 46, ellipse(122, 23, 120, 21), {
        viewBox: [244, 46],
        fill: '#7CC8F6',
        outline: '#2D8FD8',
      }),
      ...qatra('h_drop', 168, 274, 150),
      box('h_hello', 296, 216, 132, 52, {
        fill: WHITE,
        outline: CORAL,
        radius: 26,
        content: p('أنا قطرة!', { size: 22, bold: true, color: '#B3361F', align: 'center' }),
      }),

      // The words, on the reading side.
      box('h_badge', 650, 56, 300, 40, {
        fill: ST.evap.tint,
        outline: ST.evap.line,
        radius: 20,
        content: p('العلوم · من 6 إلى 9 سنوات', { size: 16, bold: true, color: ST.evap.dark, align: 'center' }),
      }),
      text('h_title', 470, 102, 480, 84, p('رحلة قطرة الماء', { size: 52, bold: true })),
      text('h_sub', 470, 184, 480, 44, p('هيّا نتعرّف إلى صديقتنا قطرة!', { size: 24, color: MUTED })),
      box('h_question', 490, 244, 460, 136, {
        fill: WHITE,
        outline: CORAL,
        radius: 30,
        content: p('من أين يأتي المطر؟<br>وإلى أين تذهب البِرْكة؟', {
          size: 28,
          bold: true,
          align: 'center',
        }),
      }),
      box('h_chip1', 810, 404, 140, 58, {
        fill: ST.evap.tint,
        outline: ST.evap.line,
        radius: 29,
        content: p('نتعلّم', { size: 22, bold: true, color: ST.evap.dark, align: 'center' }),
      }),
      box('h_chip2', 650, 404, 140, 58, {
        fill: ST.rain.tint,
        outline: ST.rain.line,
        radius: 29,
        content: p('نجرّب', { size: 22, bold: true, color: ST.rain.dark, align: 'center' }),
      }),
      box('h_chip3', 490, 404, 140, 58, {
        fill: ST.gather.tint,
        outline: ST.gather.line,
        radius: 29,
        content: p('نلعب', { size: 22, bold: true, color: ST.gather.dark, align: 'center' }),
      }),
    ]);

    // ── Scene 2: the four stations in a circle ──

    const CW = 280;
    const CH = 136;
    /** Card positions: right, top, left, bottom — the loop reads from the right. */
    const POS = {
      evap: [670, 238],
      cond: [360, 76],
      rain: [50, 238],
      gather: [360, 406],
    };

    const pictures = {
      evap: (id, l, t) => [
        shape(`${id}_sun`, l, t, 76, 76, circle(50, 14, 11), { fill: SUN, outline: '#F5A623' }),
        shape(
          `${id}_up`,
          l,
          t,
          76,
          76,
          'M14 40V16M9 21L14 15L19 21M30 38V12M25 17L30 11L35 17',
          { outline: '#5E9BD1', outlineWidth: 3 },
        ),
        shape(
          `${id}_sea`,
          l,
          t,
          76,
          76,
          'M0 46Q8 40 16 46T32 46T48 46T64 46V60A4 4 0 0 1 60 64H4A4 4 0 0 1 0 60Z',
          { fill: WATER },
        ),
      ],
      cond: (id, l, t) => [
        shape(`${id}_cloud`, l, t + 10, 76, 50, CLOUD, { viewBox: [120, 70], fill: WHITE, outline: '#7FA3CC' }),
        shape(
          `${id}_dots`,
          l,
          t + 10,
          76,
          50,
          `${circle(36, 46, 4)}${circle(52, 38, 4)}${circle(68, 48, 4)}${circle(84, 40, 4)}${circle(60, 56, 3.5)}${circle(44, 58, 3.5)}`,
          { viewBox: [120, 70], fill: '#6FB2EE' },
        ),
      ],
      rain: (id, l, t) => [
        shape(`${id}_cloud`, l, t, 76, 44, CLOUD, { viewBox: [120, 70], fill: '#B8CCE4', outline: '#7F9BC0' }),
        shape(
          `${id}_drops`,
          l,
          t,
          76,
          76,
          'M16 48C16 48 11 55 11 58A5 5 0 0 0 21 58C21 55 16 48 16 48Z' +
            'M32 54C32 54 27 61 27 64A5 5 0 0 0 37 64C37 61 32 54 32 54Z' +
            'M48 46C48 46 43 53 43 56A5 5 0 0 0 53 56C53 53 48 46 48 46Z',
          { fill: BLUE },
        ),
      ],
      gather: (id, l, t) => [
        shape(`${id}_mtn`, l, t, 76, 76, 'M2 50L24 14L36 30L44 22L62 50Z', { fill: '#7BC67E' }),
        shape(`${id}_snow`, l, t, 76, 76, 'M24 14L18 24L24 22L29 26L32 25Z', { fill: WHITE }),
        shape(`${id}_river`, l, t, 76, 76, 'M30 40C34 46 22 50 30 56S46 58 52 60', {
          outline: BLUE,
          outlineWidth: 4,
        }),
        shape(
          `${id}_sea`,
          l,
          t,
          76,
          76,
          'M0 56Q8 52 16 56T32 56T48 56T64 56V60A4 4 0 0 1 60 64H4A4 4 0 0 1 0 60Z',
          { fill: SEA },
        ),
      ],
    };

    const stations = [
      { key: 'evap', n: 1, name: 'تَبَخُّر', words: 'الماءُ الدافئ<br>يصعد بخارًا' },
      { key: 'cond', n: 2, name: 'تَكاثُف', words: 'البخارُ يبرد<br>فيصير غيمة' },
      { key: 'rain', n: 3, name: 'هُطول', words: 'الغيمةُ الثقيلة<br>تُمطر' },
      { key: 'gather', n: 4, name: 'تَجَمُّع', words: 'الماءُ يتجمّع<br>في الأنهار والبحار' },
    ];

    const card = (s) => {
      const st = ST[s.key];
      const [l, t] = POS[s.key];
      const id = `st_${s.key}`;
      return [
        box(id, l, t, CW, CH, { fill: st.tint, outline: st.line, radius: 28 }),
        disc(`${id}_pic`, l + CW - 100, t + 22, 92, 92, WHITE, st.line),
        ...pictures[s.key](`${id}_art`, l + CW - 92, t + 30),
        text(`${id}_name`, l + 12, t + 10, CW - 118, 44, p(s.name, { size: 28, bold: true, color: st.dark })),
        text(`${id}_words`, l + 12, t + 56, CW - 118, 72, p(s.words, { size: 17, bold: true, color: INK })),
        box(`${id}_n`, l + CW - 24, t - 16, 42, 42, {
          fill: st.dark,
          radius: 21,
          content: p(String(s.n), { size: 22, bold: true, color: WHITE, align: 'center', ltr: true }),
        }),
      ];
    };

    const arrow = (id, left, top, w, h, line, head) => [
      shape(`${id}_l`, left, top, w, h, line, { viewBox: [w, h], outline: MUTED, outlineWidth: 6 }),
      shape(`${id}_h`, left, top, w, h, head, { viewBox: [w, h], fill: MUTED }),
    ];

    const teach = canvas('wc-stations', [
      text('t_title', 650, 16, 300, 56, p('رحلة قطرة', { size: 34, bold: true })),
      box('t_hint', 50, 22, 250, 46, {
        fill: WHITE,
        outline: '#A9CDEB',
        radius: 23,
        content: p('أربع محطّات، ثم من جديد', { size: 18, bold: true, color: MUTED, align: 'center' }),
      }),
      // The loop: right → top → left → bottom → right.
      ...arrow('t_a1', 640, 118, 140, 116, 'M124 112Q124 20 22 20', 'M2 20L24 6L24 34Z'),
      ...arrow('t_a2', 220, 118, 140, 116, 'M120 20Q20 20 20 94', 'M20 116L6 94L34 94Z'),
      ...arrow('t_a3', 220, 380, 140, 116, 'M20 4Q20 92 118 92', 'M140 92L118 78L118 106Z'),
      ...arrow('t_a4', 640, 380, 140, 116, 'M8 92Q124 92 124 24', 'M124 2L110 24L138 24Z'),
      ...stations.flatMap(card),
      // The centre: قطرة herself.
      ...qatra('t_drop', 456, 222, 88, { stroke: 2.5 }),
      text('t_loop', 380, 334, 240, 40, p('رحلةٌ لا تنتهي!', { size: 21, bold: true, color: SEA, align: 'center' })),
    ]);

    return [
      k.slide({
        title: 'تعرّفوا إلى قطرة',
        canvas: hook,
        actions: [
          spotlight('h_drop'),
          speech('مرحبًا يا أصدقاء! هذه صديقتنا قطرة، قطرةُ ماءٍ صغيرة تحبّ السفر.'),
          spotlight('h_question'),
          speech('قطرة تسألكم: من أين يأتي المطر؟ وإلى أين تذهب البِركة بعد المطر؟'),
          spotlight('h_chip1'),
          speech('هيّا بنا نتعلّم رحلتها، ثم نجرّب ونلعب معها.'),
        ],
      }),
      k.slide({
        title: 'أربع محطّات في رحلة قطرة',
        canvas: teach,
        actions: [
          spotlight('st_evap'),
          speech('المحطّة الأولى: التبخُّر. الشمسُ تُدفئ الماء، فيصعد بخارًا خفيفًا لا نراه.'),
          spotlight('st_cond'),
          speech('في الأعلى الجوّ بارد، فيبرد البخار ويصير قطرات صغيرة جدًّا. هذه غيمة! وهذا هو التكاثُف.'),
          spotlight('st_rain'),
          speech('حين تثقل الغيمة، تسقط قطراتها مطرًا. هذا هو الهطول.'),
          spotlight('st_gather'),
          speech('ثم يتجمّع الماء في الأنهار والبحار، وتبدأ الرحلة من جديد!'),
        ],
      }),
      k.interactive({
        title: 'محاكاة: ساعِدوا قطرة',
        page: 'simulation',
        widgetType: 'simulation',
        actions: [
          setState({ reset: true }),
          highlight('#act-btn', 'انقروا هنا'),
          speech('هيّا نساعد قطرة في رحلتها! انقروا زرّ الشمس لتُدفئوا ماء البحر.'),
          highlight('#stars', 'نجمة لكل محطّة'),
          speech('كلّما أكملتم محطّة لمعت نجمة. أربع محطّات، أربع نجمات.'),
          speech('ثم بَرِّدوا الجوّ لتصنعوا غيمة، وانقروا الغيمة الثقيلة لتُمطر.'),
          speech('وفي النهاية تابِعوا قطرة وهي تجري مع النهر إلى البحر.'),
        ],
      }),
      k.interactive({
        title: 'لعبة: رتّب الرحلة',
        page: 'game',
        widgetType: 'game',
        actions: [
          setState({ round: 1 }),
          speech('والآن لعبة: رتّبوا الرحلة! انقروا الصور بالترتيب، من الأولى إلى الأخيرة.'),
          highlight('#cards', 'انقروا الصور'),
          speech('إن أخطأتم فلا بأس، تهتزّ الصورة قليلًا، فتحاولون مرّة أخرى.'),
          highlight('#round-pill', 'ثلاث جولات'),
          speech('ثلاث جولات قصيرة، وفي آخرها نجمات لكم. هيّا بنا!'),
        ],
      }),
      k.quiz({
        title: 'اختبار صغير',
        questions: [
          {
            question: 'مِمَّ تتكوّن الغيمة؟',
            options: ['من دخان', 'من قطرات ماء صغيرة جدًّا', 'من قطن أبيض'],
            answer: ['B'],
            analysis: 'حين يبرد بخار الماء في الأعلى يصير قطرات صغيرة جدًّا، ومنها تتكوّن الغيمة.',
          },
          {
            question: 'ماذا يحدث حين تثقل الغيمة بالقطرات؟',
            options: ['تطير إلى الشمس', 'تصير ثلجًا دائمًا', 'يسقط المطر'],
            answer: ['C'],
            analysis: 'القطرات الكثيرة تثقل الغيمة، فتسقط مطرًا على الأرض. هذا هو الهطول.',
          },
          {
            question: 'البِركة في الشمس تصغر شيئًا فشيئًا. لماذا؟',
            options: ['لأن ماءها يتبخّر بحرارة الشمس', 'لأنها تصير ثلجًا', 'لأن المطر يزيدها'],
            answer: ['A'],
            analysis: 'حرارة الشمس تُبخّر ماء البِركة، فيصعد بخارًا لا نراه، ويصير يومًا ما غيمة جديدة.',
          },
        ],
        actions: [
          speech('ثلاثة أسئلة سهلة. اختاروا الجواب، ومع كل جواب شرحٌ قصير.'),
          speech('فكّروا في رحلة قطرة: تبخُّر، ثم تكاثُف، ثم هطول، ثم تجمُّع.'),
          speech('أحسنتم يا أصدقاء! صرتم تعرفون رحلة قطرة الماء.'),
        ],
      }),
    ];
  },
};

export default lesson;
