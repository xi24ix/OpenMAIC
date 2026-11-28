/**
 * «صندوق الغداء المدرسي المتوازن» — a practical everyday-life lesson for
 * mothers and fathers of primary-school children: why the lunchbox comes back
 * full, the five parts of a balanced box, and a game that builds one in three
 * different situations. Warm light look (cream, warm brown, tomato, leaf,
 * sunflower, berry), shared by the slides, the podcast and the game.
 *
 * Nutrition content is general healthy-eating guidance, not medical advice.
 *
 * Format: `content/sample-lessons/README.md`.
 */

// ── Palette ──

const CREAM = '#FFF8EF';
const INK = '#4A2C1A';
const MUTED = '#75523B';
const LINE = '#EAD7C0';
const TOMATO = '#E2553A';
const LEAF = '#5B9F3F';
const SUN = '#F2B33D';
const BERRY = '#B8507F';
const WATER = '#3D8FB8';

/** The five parts: colour, light tint, and a dark text colour that reads on the tint (≥ 5:1). */
const GROUPS = {
  grain: { color: SUN, tint: '#FDEBC4', dark: '#7A4E00' },
  protein: { color: TOMATO, tint: '#FBDCD3', dark: '#A3341C' },
  veg: { color: LEAF, tint: '#DDEFD0', dark: '#2F6A1D' },
  fruit: { color: BERRY, tint: '#F6DCE7', dark: '#8A2F5A' },
  drink: { color: WATER, tint: '#D6ECF6', dark: '#1F5F80' },
};

// ── Food drawings for the slides (viewBox 64 × 64) ──

const PATHS = {
  bread:
    'M8 22C8 12 18 6 32 6S56 12 56 22C56 26 53 29 50 29V54A4 4 0 0 1 46 58H18A4 4 0 0 1 14 54V29C11 29 8 26 8 22Z',
  crumb: 'M14 23C14 16 22 12 32 12S50 16 50 23V52H14Z',
  egg: 'M32 6C20 6 12 24 12 37C12 50 21 59 32 59S52 50 52 37C52 24 44 6 32 6Z',
  carrot: 'M46 16L12 52C10 55 13 58 16 56L52 22C54 18 50 14 46 16Z',
  carrotTop: 'M48 17L50 4L54 15L62 10L53 21',
  apple: 'M32 18C26 12 12 13 10 28C8 44 20 58 32 56C44 58 56 44 54 28C52 13 38 12 32 18Z',
  leaf: 'M32 18C33 10 40 6 47 7C46 14 40 18 32 18Z',
  bottle:
    'M26 4H38V11C38 14 45 16 45 23V55C45 58 43 60 40 60H24C21 60 19 58 19 55V23C19 16 26 14 26 11Z',
  wave: 'M19 34C24 31 28 37 32 34S40 31 45 34V44H19Z',
  handle: 'M6 48V24A18 18 0 0 1 24 6H76A18 18 0 0 1 94 24V48',
};

const lesson = {
  title: 'صندوق الغداء المدرسي المتوازن',
  shortTitle: 'صندوق الغداء المتوازن',
  description:
    'درس عملي للأمهات والآباء: لماذا يعود صندوق الغداء ممتلئًا، وكيف نجهّز صندوقًا متوازنًا من خمسة أجزاء في خمس دقائق، مع لعبة لبناء الصندوق في ثلاثة مواقف من الحياة اليومية.',
  audience: 'للأهل · من الحياة اليومية',
  accent: TOMATO,
  order: 4,
  maxScenes: 5,
  requirement: 'صندوق غداء مدرسي متوازن لأطفال المرحلة الابتدائية، درس عملي للأهل',
  theme: {
    background: CREAM,
    ink: INK,
    muted: MUTED,
    accents: [TOMATO, LEAF, SUN, BERRY],
    font: 'Cairo',
    surface: 'rgba(74,44,26,0.05)',
  },

  build(k) {
    const { p, text, box, canvas, speech, spotlight, highlight, setState } = k;

    /** A free-form shape: `path` drawn in `viewBox`, stretched to the element box. */
    const shape = (id, left, top, width, height, path, opts = {}) => {
      const { fill = 'rgba(0,0,0,0)', outline, outlineWidth = 2, viewBox = [64, 64], rotate = 0 } =
        opts;
      return {
        id,
        type: 'shape',
        left,
        top,
        width,
        height,
        rotate,
        viewBox,
        path,
        fixedRatio: false,
        fill,
        ...(outline ? { outline: { style: 'solid', width: outlineWidth, color: outline } } : {}),
      };
    };
    /** A circle (or ellipse) of the given box. */
    const disc = (id, left, top, width, height, fill, outline) =>
      box(id, left, top, width, height, {
        fill,
        radius: Math.min(width, height) / 2,
        ...(outline ? { outline } : {}),
      });

    // ── Scene 1: the hook ──

    const hook = canvas('lb-hook', [
      // The art panel: an open lunchbox seen from above, five filled compartments.
      box('h_panel', 60, 64, 360, 440, { fill: '#FFFFFF', outline: LINE, radius: 32 }),
      shape('h_handle', 190, 124, 100, 48, PATHS.handle, {
        viewBox: [100, 48],
        outline: '#8A5A3C',
        outlineWidth: 7,
      }),
      box('h_body', 90, 168, 300, 250, { fill: '#F5E3CC', outline: '#B07A4F', radius: 28 }),
      box('h_c_grain', 102, 180, 146, 108, { fill: GROUPS.grain.tint, radius: 18 }),
      box('h_c_protein', 256, 180, 122, 108, { fill: GROUPS.protein.tint, radius: 18 }),
      box('h_c_veg', 102, 296, 88, 110, { fill: GROUPS.veg.tint, radius: 18 }),
      box('h_c_fruit', 196, 296, 88, 110, { fill: GROUPS.fruit.tint, radius: 18 }),
      box('h_c_drink', 290, 296, 88, 110, { fill: GROUPS.drink.tint, radius: 18 }),
      // bread
      shape('h_bread', 133, 194, 84, 80, PATHS.bread, { fill: '#C98A4B' }),
      shape('h_crumb', 133, 194, 84, 80, PATHS.crumb, { fill: '#EBC28A' }),
      // two boiled eggs
      shape('h_egg1', 274, 206, 42, 56, PATHS.egg, { fill: '#FFFFFF', outline: '#E3CDB2' }),
      disc('h_yolk1', 285, 232, 20, 20, SUN),
      shape('h_egg2', 320, 206, 42, 56, PATHS.egg, { fill: '#FFFFFF', outline: '#E3CDB2' }),
      disc('h_yolk2', 331, 232, 20, 20, SUN),
      // cucumber slices
      disc('h_cu1', 115, 311, 30, 30, LEAF),
      disc('h_cu1i', 119, 315, 22, 22, '#CFE8B5'),
      disc('h_cu2', 147, 335, 30, 30, LEAF),
      disc('h_cu2i', 151, 339, 22, 22, '#CFE8B5'),
      disc('h_cu3', 115, 363, 30, 30, LEAF),
      disc('h_cu3i', 119, 367, 22, 22, '#CFE8B5'),
      // an apple and two dates
      shape('h_apple', 212, 314, 56, 56, PATHS.apple, { fill: TOMATO }),
      shape('h_leaf', 212, 314, 56, 56, PATHS.leaf, { fill: LEAF }),
      disc('h_date1', 208, 380, 30, 16, '#8A4B2A'),
      disc('h_date2', 242, 380, 30, 16, '#8A4B2A'),
      // a water bottle
      shape('h_bottle', 302, 314, 64, 84, PATHS.bottle, { fill: '#BFE3F2', outline: WATER }),
      shape('h_wave', 302, 314, 64, 84, PATHS.wave, { fill: '#8CCAE4' }),
      text(
        'h_caption',
        80,
        432,
        320,
        44,
        p('كل صباح · خمسة أجزاء', { size: 18, bold: true, color: MUTED, align: 'center' }),
      ),

      // The words, on the reading side.
      box('h_badge', 690, 64, 250, 36, {
        fill: GROUPS.grain.tint,
        outline: '#E9C27A',
        content: p('للأهل · من الحياة اليومية', {
          size: 15,
          bold: true,
          color: GROUPS.grain.dark,
          align: 'center',
        }),
      }),
      text(
        'h_title',
        450,
        108,
        490,
        142,
        p('صندوق الغداء<br>المدرسي المتوازن', { size: 44, bold: true }),
      ),
      text(
        'h_question',
        450,
        254,
        490,
        78,
        p('هل يعود صندوق طفلك ممتلئًا<br>كما خرج في الصباح؟', { size: 22, color: MUTED }),
      ),
      box('h_goal1', 470, 346, 470, 48, {
        fill: '#FFFFFF',
        outline: TOMATO,
        content: p('صندوق متوازن من خمسة أجزاء', { size: 18, bold: true, align: 'center' }),
      }),
      box('h_goal2', 470, 404, 470, 48, {
        fill: '#FFFFFF',
        outline: LEAF,
        content: p('يُجهَّز في خمس دقائق كل صباح', { size: 18, bold: true, align: 'center' }),
      }),
      box('h_goal3', 470, 462, 470, 48, {
        fill: '#FFFFFF',
        outline: SUN,
        content: p('وطفلك يشارك في الاختيار فيأكل', { size: 18, bold: true, align: 'center' }),
      }),
    ]);

    // ── Scene 3: the five compartments ──

    const parts = [
      {
        key: 'grain',
        name: 'نشويات كاملة',
        examples: 'خبز أسمر<br>فطيرة زعتر<br>شوفان',
        why: 'طاقة تدوم',
        art: (id, l, t) => [
          shape(`${id}_a`, l, t, 48, 48, PATHS.bread, { fill: '#C98A4B' }),
          shape(`${id}_b`, l, t, 48, 48, PATHS.crumb, { fill: '#EBC28A' }),
        ],
      },
      {
        key: 'protein',
        name: 'بروتين',
        examples: 'بيض مسلوق<br>حمّص<br>دجاج مشوي',
        why: 'شِبع حتى الظهر',
        art: (id, l, t) => [
          shape(`${id}_a`, l + 6, t, 36, 48, PATHS.egg, { fill: '#FFFFFF', outline: '#E3CDB2' }),
          disc(`${id}_b`, l + 16, t + 22, 16, 16, SUN),
        ],
      },
      {
        key: 'veg',
        name: 'خضار',
        examples: 'خيار<br>أصابع جزر<br>طماطم كرزية',
        why: 'قرمشة وألياف',
        art: (id, l, t) => [
          shape(`${id}_a`, l, t, 48, 48, PATHS.carrot, { fill: '#F08A24' }),
          shape(`${id}_b`, l, t, 48, 48, PATHS.carrotTop, { outline: LEAF, outlineWidth: 3 }),
        ],
      },
      {
        key: 'fruit',
        name: 'فاكهة',
        examples: 'تفاح<br>تمر<br>موز',
        why: 'حلاوة طبيعية',
        art: (id, l, t) => [
          shape(`${id}_a`, l, t, 48, 48, PATHS.apple, { fill: TOMATO }),
          shape(`${id}_b`, l, t, 48, 48, PATHS.leaf, { fill: LEAF }),
        ],
      },
      {
        key: 'drink',
        name: 'ماء وألبان',
        examples: 'ماء<br>لبن<br>لبنة أو جبنة',
        why: 'ارتواء وكالسيوم',
        art: (id, l, t) => [
          shape(`${id}_a`, l, t, 48, 48, PATHS.bottle, { fill: '#BFE3F2', outline: WATER }),
          shape(`${id}_b`, l, t, 48, 48, PATHS.wave, { fill: '#8CCAE4' }),
        ],
      },
    ];

    const CARD_W = 164;
    const CARD_GAP = 12;
    const compartment = (part, index) => {
      const g = GROUPS[part.key];
      const left = 934 - CARD_W * (index + 1) - CARD_GAP * index;
      const id = `c_${part.key}`;
      return [
        box(id, left, 164, CARD_W, 268, { fill: g.tint, radius: 22 }),
        disc(`${id}_disc`, left + 46, 174, 72, 72, '#FFFFFF', g.color),
        ...part.art(`${id}_art`, left + 58, 186),
        text(
          `${id}_name`,
          left + 6,
          254,
          CARD_W - 12,
          38,
          p(part.name, { size: 19, bold: true, color: g.dark, align: 'center' }),
        ),
        text(
          `${id}_ex`,
          left + 6,
          292,
          CARD_W - 12,
          92,
          p(part.examples, { size: 16, color: INK, align: 'center' }),
        ),
        text(
          `${id}_why`,
          left + 6,
          386,
          CARD_W - 12,
          36,
          p(part.why, { size: 15, bold: true, color: g.dark, align: 'center' }),
        ),
      ];
    };

    const teach = canvas('lb-parts', [
      text('t_title', 300, 36, 640, 60, p('خمسة أجزاء في صندوق واحد', { size: 34, bold: true })),
      text(
        't_sub',
        300,
        94,
        640,
        40,
        p('قليل من كل جزء يكفي: اختاري واحدًا أو اثنين من كل قسم.', { size: 18, color: MUTED }),
      ),
      box('t_badge', 60, 52, 200, 42, {
        fill: SUN,
        radius: 21,
        content: p('جاهز في 5 دقائق', { size: 17, bold: true, align: 'center' }),
      }),
      box('t_frame', 50, 148, 900, 300, { fill: '#FFFFFF', outline: '#C9A37E', radius: 30 }),
      ...parts.flatMap(compartment),
      box('t_tip', 50, 466, 900, 58, {
        fill: GROUPS.fruit.tint,
        outline: BERRY,
        content: p('الحلوى ضيفٌ أحيانًا لا كل يوم · واسألي المدرسة عن قواعد المكسّرات', {
          size: 18,
          bold: true,
          color: GROUPS.fruit.dark,
          align: 'center',
        }),
      }),
    ]);

    // ── Scene 2: the podcast ──

    const podcastScript = {
      title: 'لماذا يعود صندوق الغداء ممتلئًا؟',
      hosts: { teacher: 'د. سامي', student: 'أم يوسف' },
      dir: 'rtl',
      labels: {
        show: 'حوار الدرس',
        teacherRole: 'مثقّف تغذية',
        studentRole: 'أمّ لطفلين',
        didYouKnow: 'هل تعلمين؟',
        recap: 'خلاصة الحوار',
        play: 'تشغيل',
        pause: 'إيقاف مؤقت',
        next: 'التالي',
        previous: 'السابق',
        showAll: 'عرض الحوار كاملًا',
      },
      turns: [
        {
          speaker: 'student',
          kind: 'hook',
          text: 'دكتور سامي، أجهّز لابني صندوق الغداء كل صباح، ويعود في المساء ممتلئًا تقريبًا. أين أخطئ؟',
        },
        {
          speaker: 'teacher',
          text: 'لستِ وحدكِ يا أم يوسف، هذا يحدث في بيوت كثيرة. والحل أبسط مما تظنين: صندوق من خمسة أجزاء، يُجهَّز في خمس دقائق.',
        },
        { speaker: 'student', text: 'خمسة أجزاء؟ وما هي بالضبط؟' },
        {
          speaker: 'teacher',
          text: 'نشويات من الحبوب الكاملة للطاقة، وبروتين يُشبع، وخضار، وفاكهة، ثم ماء ومعه شيء من الألبان. وقليل من كل جزء يكفي.',
        },
        { speaker: 'student', text: 'لكن يوسف لا يحب الخضار أبدًا، يتركها في كل مرة.' },
        {
          speaker: 'teacher',
          text: 'لا تضغطي عليه. قدّميها بشكل آخر: أصابع جزر أو خيار مع قليل من الحمّص للغمس، وقطعة صغيرة بجانب طعام يحبه.',
        },
        {
          speaker: 'teacher',
          kind: 'didYouKnow',
          text: 'كثير من الأطفال يحتاجون أن يروا الطعام الجديد مرات عديدة قبل أن يتذوّقوه. فلا تيأسي من المحاولة الأولى.',
        },
        { speaker: 'student', text: 'وماذا عن الحلوى؟ يطلبها كل يوم تقريبًا.' },
        {
          speaker: 'teacher',
          text: 'اجعليها ضيفًا أحيانًا لا كل يوم. وأشركيه في الاختيار: فاكهتان أمامه وهو يقرّر. ما يختاره بنفسه يأكله غالبًا.',
        },
        {
          speaker: 'teacher',
          kind: 'recap',
          text: 'إذن: خمسة أجزاء، وطفل يشارك، وصبر هادئ مع الخضار. واسألي المدرسة عن قواعد المكسّرات قبل أن تضعيها. والآن جرّبي بنفسك.',
        },
      ],
      takeaways: [
        'خمسة أجزاء: نشويات كاملة، بروتين، خضار، فاكهة، وماء مع شيء من الألبان.',
        'الطفل الذي يختار بنفسه من خيارين يأكل أكثر.',
        'الخضار المرفوضة تعود بشكل آخر: مقرمشة، مقطّعة، مع غموس.',
        'الحلوى ضيف أحيانًا، والماء كل يوم.',
        'اسألي المدرسة عن قواعد المكسّرات.',
      ],
    };
    // Built first: its actions take the first ids.
    const podcastScene = k.podcast({
      title: 'حوار: لماذا يعود صندوق الغداء ممتلئًا؟',
      script: podcastScript,
    });
    // The shared podcast renderer has one fixed (navy) look; re-dress this
    // lesson's copy in its warm light palette, here and nowhere else.
    podcastScene.content.html = podcastScene.content.html.replace(
      '</head>',
      `<style>${PODCAST_WARM_STYLE}</style>\n</head>`,
    );

    return [
      k.slide({
        title: 'صندوق الغداء المدرسي المتوازن',
        canvas: hook,
        actions: [
          spotlight('h_question'),
          speech('أهلًا بكِ. هل يعود صندوق غداء طفلك ممتلئًا كما خرج في الصباح؟ لستِ وحدكِ في هذا.'),
          spotlight('h_panel'),
          speech('في هذا الدرس القصير نتعلّم معًا صندوقًا متوازنًا من خمسة أجزاء، يُجهَّز في خمس دقائق.'),
          spotlight('h_goal3'),
          speech('والسرّ الثالث أن يشارك طفلك في الاختيار. تابعي معنا حوارًا قصيرًا مع مثقّف تغذية.'),
        ],
      }),
      podcastScene,
      k.slide({
        title: 'خمسة أجزاء في صندوق واحد',
        canvas: teach,
        actions: [
          spotlight('c_grain'),
          speech('الجزء الأول نشويات من الحبوب الكاملة، مثل الخبز الأسمر. تعطي طفلك طاقة تدوم حتى آخر حصة.'),
          spotlight('c_protein'),
          speech('الثاني بروتين يُشبع، مثل البيض المسلوق أو الحمّص.'),
          spotlight('c_veg'),
          speech('ثم خضار مقرمشة كالخيار والجزر، وبجانبها فاكهة كالتفاح أو حبّات التمر.'),
          spotlight('c_drink'),
          speech('والجزء الخامس ماء، ومعه شيء من الألبان كاللبن أو الجبنة.'),
          spotlight('t_tip'),
          speech('أما الحلوى فضيفٌ أحيانًا. واسألي المدرسة عن قواعد المكسّرات قبل أن تضعيها.'),
        ],
      }),
      k.interactive({
        title: 'لعبة: ابني صندوق الغداء',
        page: 'game',
        widgetType: 'game',
        actions: [
          setState({ round: 1 }),
          speech('الآن دورك. اختاري الأطعمة من الرفّ وضعيها في أقسام الصندوق، بالنقر أو بالسحب.'),
          highlight('#meter', 'مؤشّر التوازن يمتلئ مع كل جزء جديد.'),
          speech('راقبي مؤشّر التوازن: يمتلئ كلما أضفتِ جزءًا جديدًا من الأجزاء الخمسة.'),
          highlight('#check-btn', 'حين يمتلئ الصندوق، تحقّقي منه.'),
          speech('ثلاث جولات: يوم عادي، ثم طفلة لا تحب الخضار، ثم يوم رياضة. بالتوفيق.'),
        ],
      }),
      k.quiz({
        title: 'اختبار قصير: صباح الغد',
        questions: [
          {
            question: 'أيّ هذه الصناديق هو الأكثر توازنًا ليوم دراسي عادي؟',
            options: [
              'خبز أسمر، بيض مسلوق، خيار، تفاحة، ماء',
              'بسكويت محشو، عصير محلّى، رقائق بطاطس',
              'تفاحة، موز، تمر، عنب',
              'خبز أبيض، شوكولاتة، مشروب غازي',
            ],
            answer: ['A'],
            analysis:
              'الصندوق الأول فيه الأجزاء الخمسة: نشويات كاملة، وبروتين، وخضار، وفاكهة، وماء. الصندوق الثالث صحي لكنه فاكهة فقط.',
          },
          {
            question: 'طفلك يترك الخضار في كل مرة. ما الخطوة الأنسب؟',
            options: [
              'أمنع عنه الحلوى حتى يأكلها',
              'أتوقّف عن وضعها نهائيًا',
              'أقدّمها بشكل آخر، كأصابع جزر مع حمّص، وأدعه يختار بين خيارين',
              'أضع كمية كبيرة منها ليعتاد عليها',
            ],
            answer: ['C'],
            analysis:
              'الشكل الجديد والغموس والاختيار من خيارين تجعل الخضار أقرب إلى الطفل، والتكرار الهادئ أنفع من الضغط والعقاب.',
          },
          {
            question: 'غدًا يوم رياضة في المدرسة. ماذا تضيفين إلى الصندوق المعتاد؟',
            options: [
              'مشروبًا غازيًا للطاقة',
              'ماءً إضافيًا وقطعة طاقة مثل موزة أو حبّات تمر',
              'قطعة شوكولاتة كبيرة',
              'لا شيء، فالطفل يشرب في المدرسة',
            ],
            answer: ['B'],
            analysis:
              'الحركة تحتاج ماءً أكثر وطاقة إضافية. الموز والتمر يعطيان طاقة طبيعية، والماء أفضل من المشروبات المحلّاة.',
          },
          {
            question: 'تريدين وضع زبدة الفول السوداني أو المكسّرات في الصندوق. ماذا تفعلين أولًا؟',
            options: [
              'أضعها مباشرة، فهي بروتين مفيد',
              'أسأل المدرسة عن قواعد المكسّرات',
              'أخفيها داخل الساندويتش',
              'أعطيها لطفلي ليتقاسمها مع زملائه',
            ],
            answer: ['B'],
            analysis:
              'بعض المدارس تمنع المكسّرات حفاظًا على الأطفال المصابين بالحساسية، فالسؤال أولًا يحمي الجميع. وإن مُنعت، فالبيض والحمّص بديلان جيدان.',
          },
        ],
        actions: [
          speech('أربعة أسئلة عملية قصيرة. اختاري الإجابة، ومع كل إجابة شرح قصير.'),
          speech('خذي وقتكِ، ففي كل سؤال موقف تعرفينه من صباحاتكِ.'),
          speech('وقائمتكِ كل صباح: نشويات كاملة، بروتين، خضار، فاكهة، وماء أو لبن، والحلوى أحيانًا فقط.'),
        ],
      }),
    ];
  },
};

/** The warm light dress for the shared podcast page (overrides its navy defaults). */
const PODCAST_WARM_STYLE = `
body{color:${INK};background:radial-gradient(1100px 560px at 85% -10%,rgba(242,179,61,.22),transparent 60%),
  radial-gradient(900px 500px at 0% 110%,rgba(91,159,63,.14),transparent 60%),${CREAM}}
.chip{background:#FDEBC4;color:#7A4E00;border-color:#E9C27A}
.host{background:#FFFFFF;border-color:${LINE};opacity:.8}
.host.on{background:#FFFFFF;box-shadow:0 6px 18px rgba(74,44,26,.10)}
.host[data-speaker=teacher].on{border-color:${LEAF}}
.host[data-speaker=student].on{border-color:${BERRY}}
.avatar{color:#FFFFFF}
.host[data-speaker=teacher] .avatar{background:linear-gradient(135deg,#7DB862,#3F7F2A)}
.host[data-speaker=student] .avatar{background:linear-gradient(135deg,#D27AA1,#9A3D68)}
.role{color:${MUTED}}
.host[data-speaker=teacher] .eq{color:${LEAF}}
.host[data-speaker=student] .eq{color:${BERRY}}
.talk{scrollbar-color:rgba(74,44,26,.25) transparent}
.turn{background:#FFFFFF;border-color:${LINE};opacity:.78}
.turn.student{background:#FBEFF4}
.turn.on{opacity:1;background:#F1F8EC;border-color:${LEAF}}
.turn.student.on{background:#F6DCE7;border-color:${BERRY}}
.turn .tag{color:#A3341C}
.turn .by{color:${MUTED}}
.recap{background:#EEF7E8;border-color:#9BC889}
.recap h2{color:#2F6A1D}
.bar{border-top-color:${LINE};background:rgba(255,248,239,.9)}
.btn{border-color:#D9C1A6;background:#FFFFFF;color:${INK}}
.btn.main{background:#B93E25;border-color:#B93E25;color:#FFFFFF}
.btn:focus-visible,.turn:focus-visible{outline-color:${INK}}
.track{background:rgba(74,44,26,.12)}
.fill{background:linear-gradient(90deg,${SUN},${TOMATO})}
[dir=rtl] .fill{background:linear-gradient(270deg,${SUN},${TOMATO})}
.count{color:${MUTED}}
`;

export default lesson;
