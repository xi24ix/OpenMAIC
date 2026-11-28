/**
 * «الحمض النووي DNA: شيفرة الحياة» — Grade 11 biology. The arc of the lesson
 * standard in six scenes: a hook slide, a teaching slide (nucleotide, the four
 * bases, base pairing, the double helix), a rotatable 3D double helix, a
 * "build the complementary strand" game (round 3 is transcription to mRNA),
 * a mind-map recap and a closing quiz.
 *
 * Visual identity: a light "clean lab" — near-white background, deep teal ink,
 * and one colour per base (A coral, T amber, C violet, G teal; U rose), shared
 * by the slides and every widget page.
 *
 * Format: `content/sample-lessons/README.md`.
 */

/** The base colours, used as fills with ink text on top (contrast ≥ 5:1). */
const BASE = {
  A: '#FF8A6B',
  T: '#F6B73C',
  C: '#A996F7',
  G: '#4CC9B8',
};
const PAIR_OF = { A: 'T', T: 'A', C: 'G', G: 'C' };

const lesson = {
  title: 'الحمض النووي DNA: شيفرة الحياة',
  shortTitle: 'الحمض النووي DNA',
  description:
    'درس أحياء للصف الحادي عشر: مكوّنات النيوكليوتيد، والقواعد الأربع وقاعدة الازدواج، والحلزون المزدوج، ونسخ الشريط إلى mRNA — بمجسّم ثلاثي الأبعاد ولعبة وخريطة ذهنية.',
  audience: 'الأحياء · الصف الحادي عشر',
  accent: '#0B7A75',
  order: 2,
  maxScenes: 6,
  requirement: 'الحمض النووي DNA للصف الحادي عشر: التركيب وقاعدة الازدواج والحلزون المزدوج',
  // Light "clean lab": every text colour below is ≥ 4.5:1 on the background.
  theme: {
    background: '#F7FAFC',
    ink: '#0D2B36',
    muted: '#4B6470',
    accents: ['#0B7A75', '#B93A1F', '#9A6700', '#6D4AE0'],
    font: 'Cairo',
    surface: 'rgba(13,43,54,0.04)',
  },
  agents: [
    {
      id: 'sample-teacher',
      name: 'الأستاذ',
      role: 'teacher',
      color: '#0b7a75',
      avatar: '/avatars/assist.png',
      priority: 10,
      persona:
        'معلّم أحياء هادئ يشرح بجمل قصيرة وتشبيهات من الحياة اليومية، ويطلب من الطلاب أن يجرّبوا ويلاحظوا قبل أن يعطيهم القاعدة.',
    },
    {
      id: 'sample-sara',
      name: 'سارة',
      role: 'student',
      color: '#6d4ae0',
      avatar: '/avatars/teacher-2.png',
      priority: 5,
      persona: 'طالبة فضولية تسأل عن صلة الدرس بجسمها وبالوراثة في عائلتها.',
    },
    {
      id: 'sample-khalid',
      name: 'خالد',
      role: 'student',
      color: '#b93a1f',
      avatar: '/avatars/curious.png',
      priority: 5,
      persona: 'طالب عملي يحب الألغاز، ويلخّص القاعدة بكلماته بعد كل تجربة.',
    },
  ],

  build(k) {
    const { p, text, box, canvas, speech, spotlight, highlight, setState } = k;
    const { ink: INK, muted: MUTED } = k.theme;
    const [TEAL, CORAL, AMBER, VIOLET] = k.theme.accents;
    const WHITE = '#FFFFFF';
    const LINE = 'rgba(13,43,54,0.14)';

    // ── Scene 1: the hook ──

    // A twisted ladder drawn with boxes: two backbones of dots that cross,
    // and rungs split in the middle into the two paired bases.
    const ladder = [];
    const strand1 = ['A', 'C', 'G', 'T', 'G', 'A', 'C', 'T', 'G'];
    const cx = 210;
    const R = 105;
    strand1.forEach((b1, i) => {
      const b2 = PAIR_OF[b1];
      const hw = Math.round(R * Math.cos((i * Math.PI) / 5));
      const top = 100 + i * 40;
      const x1 = cx + hw; // strand 1 (ink dots)
      const x2 = cx - hw; // strand 2 (muted dots)
      const left = Math.min(x1, x2) + 10;
      const right = Math.max(x1, x2) - 10;
      const wide = Math.abs(hw) >= 80;
      const h = wide ? 26 : 14;
      const y = top + (26 - h) / 2;
      const leftBase = x1 < x2 ? b1 : b2;
      const rightBase = x1 < x2 ? b2 : b1;
      const half = (right - left - 4) / 2;
      const letter = (ch) =>
        wide ? p(ch, { size: 15, bold: true, align: 'center', ltr: true }) : undefined;
      ladder.push(
        box(`h_r${i}l`, left, y, half, h, { fill: BASE[leftBase], radius: 7, content: letter(leftBase) }),
        box(`h_r${i}r`, left + half + 4, y, half, h, {
          fill: BASE[rightBase],
          radius: 7,
          content: letter(rightBase),
        }),
        box(`h_d${i}a`, x1 - 9, top + 4, 18, 18, { fill: INK, radius: 9 }),
        box(`h_d${i}b`, x2 - 9, top + 4, 18, 18, { fill: MUTED, radius: 9 }),
      );
    });

    const hook = canvas('dna-hook', [
      box('h_badge', 700, 52, 240, 36, {
        fill: 'rgba(11,122,117,0.10)',
        outline: 'rgba(11,122,117,0.45)',
        content: p('الأحياء · الصف الحادي عشر', { size: 15, color: TEAL, bold: true, align: 'center' }),
      }),
      text('h_title', 400, 96, 540, 80, p('الحمض النووي DNA', { size: 48, bold: true })),
      text('h_sub', 400, 170, 540, 44, p('شيفرة الحياة', { size: 26, bold: true, color: TEAL })),
      text(
        'h_question',
        400,
        224,
        540,
        100,
        p(
          'في كل خلية من خلايا جسمك نحو مترين من الـ DNA.<br>فكيف تتّسع لها نواة لا يتجاوز قطرها بضعة ميكرومترات؟',
          { size: 21, color: MUTED },
        ),
      ),
      box('h_goal1', 610, 334, 330, 48, {
        fill: WHITE,
        outline: 'rgba(185,58,31,0.5)',
        content: p('تتعرّف مكوّنات النيوكليوتيد', { size: 17, bold: true, align: 'center' }),
      }),
      box('h_goal2', 610, 392, 330, 48, {
        fill: WHITE,
        outline: 'rgba(109,74,224,0.5)',
        content: p('تطبّق قاعدة ازدواج القواعد', { size: 17, bold: true, align: 'center' }),
      }),
      box('h_goal3', 610, 450, 330, 48, {
        fill: WHITE,
        outline: 'rgba(11,122,117,0.5)',
        content: p('تبني الشريط المكمّل ونسخة mRNA', { size: 17, bold: true, align: 'center' }),
      }),
      box('h_panel', 60, 72, 300, 430, { fill: WHITE, outline: LINE, radius: 28 }),
      ...ladder,
      text(
        'h_caption',
        76,
        458,
        268,
        34,
        p('كل A يقابل T، وكل C يقابل G', { size: 17, bold: true, align: 'center' }),
      ),
    ]);

    // ── Scene 2: the structure ──

    const pairRow = (id, top, color, outline, a, aName, aKind, b, bName, bKind, bonds, bondText) => {
      const barTops = bonds === 2 ? [top + 46, top + 62] : [top + 40, top + 54, top + 68];
      return [
        box(`${id}_card`, 60, top, 510, 160, { fill: WHITE, outline, radius: 22 }),
        box(`${id}_a`, 474, top + 18, 76, 76, {
          fill: BASE[a],
          radius: 38,
          content: p(a, { size: 36, bold: true, align: 'center', ltr: true }),
        }),
        text(`${id}_an`, 454, top + 98, 116, 30, p(aName, { size: 17, bold: true, align: 'center' })),
        text(`${id}_ak`, 454, top + 126, 116, 26, p(aKind, { size: 14, color: MUTED, align: 'center' })),
        box(`${id}_b`, 80, top + 18, 76, 76, {
          fill: BASE[b],
          radius: 38,
          content: p(b, { size: 36, bold: true, align: 'center', ltr: true }),
        }),
        text(`${id}_bn`, 64, top + 98, 108, 30, p(bName, { size: 17, bold: true, align: 'center' })),
        text(`${id}_bk`, 64, top + 126, 108, 26, p(bKind, { size: 14, color: MUTED, align: 'center' })),
        // Hydrogen bonds: one dashed line per bond.
        ...barTops.flatMap((y, j) =>
          [255, 300, 345].map((x, s) => box(`${id}_h${j}${s}`, x, y, 30, 6, { fill: color, radius: 3 })),
        ),
        text(`${id}_bt`, 196, top + 92, 238, 30, p(bondText, { size: 17, bold: true, color, align: 'center' })),
        text(
          `${id}_eq`,
          196,
          top + 120,
          238,
          30,
          p(`${a} ${bonds === 2 ? '=' : '≡'} ${b}`, { size: 18, bold: true, color: MUTED, align: 'center', ltr: true }),
        ),
      ];
    };

    const structure = canvas('dna-structure', [
      text('s_title', 300, 36, 640, 56, p('من ماذا يتكوّن الـ DNA؟', { size: 34, bold: true })),
      text(
        's_sub',
        300,
        90,
        640,
        34,
        p('سلسلتان من النيوكليوتيدات، تتقابل قواعدهما في أزواج ثابتة.', { size: 18, color: MUTED }),
      ),
      // Right column: the nucleotide and the helix.
      box('s_nuc', 600, 140, 340, 170, { fill: WHITE, outline: 'rgba(11,122,117,0.55)', radius: 22 }),
      text('s_nuc_t', 616, 150, 308, 36, p('النيوكليوتيد: وحدة البناء', { size: 20, bold: true, color: TEAL })),
      box('s_nuc_1', 616, 192, 308, 32, {
        fill: 'rgba(11,122,117,0.08)',
        radius: 10,
        content: p('مجموعة فوسفات', { size: 15, align: 'center' }),
      }),
      box('s_nuc_2', 616, 230, 308, 32, {
        fill: 'rgba(11,122,117,0.08)',
        radius: 10,
        content: p('سكر خماسي: رايبوز منقوص الأكسجين', { size: 15, align: 'center' }),
      }),
      box('s_nuc_3', 616, 268, 308, 32, {
        fill: 'rgba(11,122,117,0.08)',
        radius: 10,
        content: p('قاعدة نيتروجينية واحدة من أربع', { size: 15, align: 'center' }),
      }),
      box('s_helix', 600, 326, 340, 150, { fill: WHITE, outline: 'rgba(109,74,224,0.55)', radius: 22 }),
      text('s_helix_t', 616, 336, 308, 36, p('الحلزون المزدوج', { size: 20, bold: true, color: VIOLET })),
      text(
        's_helix_b',
        616,
        374,
        308,
        96,
        p('• شريطان متعاكسان في الاتجاه<br>• هيكل من سكر وفوسفات في الخارج<br>• القواعد في الداخل كدرجات سلّم', {
          size: 16,
        }),
      ),
      // Left column: the two pairs.
      ...pairRow(
        's_at',
        140,
        CORAL,
        'rgba(185,58,31,0.45)',
        'A',
        'الأدينين',
        'بيورين: حلقتان',
        'T',
        'الثايمين',
        'بيريميدين: حلقة',
        2,
        'رابطتان هيدروجينيتان',
      ),
      ...pairRow(
        's_cg',
        316,
        VIOLET,
        'rgba(109,74,224,0.45)',
        'G',
        'الجوانين',
        'بيورين: حلقتان',
        'C',
        'السيتوسين',
        'بيريميدين: حلقة',
        3,
        'ثلاث روابط هيدروجينية',
      ),
      text(
        's_rule',
        60,
        488,
        880,
        56,
        p('القاعدة الكبيرة (بيورين) تقابل دائمًا قاعدة صغيرة (بيريميدين)، فيبقى عرض الجزيء ثابتًا على طوله.', {
          size: 17,
          color: MUTED,
          align: 'center',
        }),
      ),
    ]);

    // ── The widget pages ──

    const model3d = k.widget('model3d', 'visualization3d');
    const game = k.widget('game', 'game');
    const mindmap = k.widget('mindmap', 'diagram');
    const order = Array.isArray(mindmap.config.revealOrder) ? mindmap.config.revealOrder : [];
    const branches = (Array.isArray(mindmap.config.nodes) ? mindmap.config.nodes : [])
      .filter((node) => node.parentId && node.parentId === order[0])
      .map((node) => node.id);
    const reveal = (...ids) => setState(Object.fromEntries(ids.filter(Boolean).map((id) => [id, true])));

    return [
      k.slide({
        title: 'الحمض النووي DNA: شيفرة الحياة',
        canvas: hook,
        actions: [
          spotlight('h_title'),
          speech('أهلًا بكم. درسنا اليوم عن الحمض النووي، أو دي إن إيه: الشيفرة التي تحمل تعليمات بناء جسمك.'),
          spotlight('h_question'),
          speech('فكّروا في هذا اللغز: في كل خلية نحو مترين من هذا الجزيء، فكيف تتّسع لها نواة صغيرة جدًّا؟'),
          spotlight('h_panel'),
          speech('السرّ في شكله: سلّم ملتوٍ رفيع جدًّا، يلتفّ ويُطوى مرات كثيرة. لاحظوا الألوان المتقابلة على درجاته.'),
          spotlight('h_goal3'),
          speech('في نهاية الدرس ستعرفون مكوّناته وقاعدة ازدواج قواعده، وستبنون بأيديكم شريطًا مكمّلًا.'),
        ],
      }),
      k.slide({
        title: 'من ماذا يتكوّن الـ DNA؟',
        canvas: structure,
        actions: [
          spotlight('s_nuc'),
          speech('وحدة البناء اسمها النيوكليوتيد: فوسفات، وسكر رايبوز منقوص الأكسجين، وقاعدة نيتروجينية واحدة.'),
          spotlight('s_at_card'),
          speech('القواعد أربع. الأدينين، ورمزه إيه، يقابل دائمًا الثايمين، ورمزه تي، وبينهما رابطتان هيدروجينيتان.'),
          spotlight('s_cg_card'),
          speech('والجوانين، ورمزه جي، يقابل السيتوسين، ورمزه سي، وبينهما ثلاث روابط هيدروجينية.'),
          spotlight('s_helix'),
          speech('الشريطان متعاكسان في الاتجاه، والسكر والفوسفات يصنعان جانبي السلّم، والقواعد درجاته في الداخل.'),
          spotlight('s_rule'),
          speech('لاحظوا أن القاعدة الكبيرة تقابل دائمًا قاعدة صغيرة، لذلك يبقى عرض الجزيء ثابتًا.'),
        ],
      }),
      k.interactive({
        title: 'مجسّم ثلاثي الأبعاد: الحلزون المزدوج',
        page: model3d,
        widgetType: 'visualization3d',
        actions: [
          speech('هذا جزيء دي إن إيه ثلاثي الأبعاد. اسحبوا بإصبعكم لتدويره، وقرّبوه لتروا درجاته بوضوح.'),
          setState({ focus: 'AT' }),
          speech('هذه درجة من نوع إيه مع تي: الأدينين يقابل الثايمين، وبينهما نقطتان تمثّلان رابطتين هيدروجينيتين.'),
          setState({ focus: 'CG' }),
          speech('وهذه سي مع جي: ثلاث روابط بدل اثنتين، لذلك يكون هذا الزوج أمتن.'),
          setState({ focus: null }),
          highlight('#task', 'مهمتك: اعثر على الزوجين بنفسك.'),
          speech('الآن دوركم: اضغطوا درجة من كل نوع، وانظروا إلى طرفي الشريطين لتتأكّدوا أنهما متعاكسان.'),
        ],
      }),
      k.interactive({
        title: 'لعبة: ابنِ الشريط المكمّل',
        page: game,
        widgetType: 'game',
        actions: [
          speech('حان وقت اللعب. أمامكم شريط من الدي إن إيه، وعليكم بناء الشريط المقابل له قاعدة بعد قاعدة.'),
          highlight('#keypad', 'اضغط القاعدة التي تقابل القاعدة المضيئة.'),
          speech('اضغطوا القاعدة المناسبة: إيه مع تي، وسي مع جي. كل إجابة صحيحة تزيد نقاطكم.'),
          highlight('#start-btn', 'ابدأ اللعبة.'),
          speech('الجولة الثانية أسرع، وفي الثالثة تنسخون آر إن إيه رسولًا، وفيه يحلّ اليوراسيل محلّ الثايمين.'),
          speech('اضغطوا «ابدأ»، وبالتوفيق.'),
        ],
      }),
      k.interactive({
        title: 'خريطة ذهنية: الحمض النووي',
        page: mindmap,
        widgetType: 'diagram',
        actions: [
          reveal(branches[0]),
          speech('لنجمع الدرس في خريطة واحدة. نبدأ بالتركيب: النيوكليوتيد بأجزائه الثلاثة.'),
          reveal(branches[1], branches[2]),
          speech('ثم القواعد الأربع، وقاعدة الازدواج: إيه مع تي برابطتين، وسي مع جي بثلاث.'),
          reveal(branches[3]),
          speech('ثم شكل الجزيء: حلزون مزدوج من شريطين متعاكسين.'),
          reveal(branches[4]),
          speech('وأخيرًا وظيفته: يحفظ المعلومات الوراثية، ويُنسخ منه آر إن إيه رسول لصنع البروتين.'),
          setState({ revealAll: true }),
          speech('اضغطوا أي عنصر لتقرؤوا تفاصيله، ثم انتقلوا إلى الاختبار.'),
        ],
      }),
      k.quiz({
        title: 'اختبار قصير',
        questions: [
          {
            question: 'شريط من DNA تسلسل قواعده ATGC. ما تسلسل الشريط المكمّل المقابل له؟',
            options: ['TACG', 'ATGC', 'UACG', 'GCAT'],
            answer: ['A'],
            analysis: 'كل A يقابله T، وكل T يقابله A، وكل G يقابله C، وكل C يقابله G؛ فالمكمّل TACG. وحرف U لا يوجد في DNA.',
          },
          {
            question: 'كم رابطة هيدروجينية تربط الجوانين G بالسيتوسين C؟',
            options: ['رابطة واحدة', 'رابطتان', 'ثلاث روابط', 'أربع روابط'],
            answer: ['C'],
            analysis: 'يرتبط G مع C بثلاث روابط هيدروجينية، أما A مع T فبرابطتين؛ لذلك المناطق الغنية بأزواج C–G أكثر ثباتًا.',
          },
          {
            question: 'عيّنة من DNA نسبة الأدينين فيها 30%. ما نسبة الجوانين؟',
            options: ['30%', '20%', '40%', '70%'],
            answer: ['B'],
            analysis: 'نسبة الثايمين تساوي نسبة الأدينين 30%، فمجموعهما 60%، ويبقى 40% للسيتوسين والجوانين معًا، وهما متساويان، فنسبة الجوانين 20%.',
          },
          {
            question: 'أثناء النسخ يُقرأ الجزء TAC من الشريط القالب. ما القواعد المقابلة في الـ mRNA؟',
            options: ['ATG', 'AUG', 'UAC', 'TUG'],
            answer: ['B'],
            analysis: 'في الـ RNA يحلّ اليوراسيل U محلّ الثايمين، فيقابل A الحرفَ U، ويقابل T الحرفَ A، ويقابل C الحرفَ G؛ فالناتج AUG، وهو رمز بدء صنع البروتين.',
          },
        ],
        actions: [
          speech('أربعة أسئلة سريعة للتأكّد من الفهم.'),
          speech('خذوا وقتكم، وفكّروا في قاعدة الازدواج قبل كل إجابة.'),
          speech('ومع كل إجابة شرح قصير يوضّح السبب.'),
        ],
      }),
    ];
  },
};

export default lesson;
