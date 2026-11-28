/**
 * «قانون أوم» — Ohm's law, Grade 10 physics: the showcase of the lesson
 * methods library, one scene per method (podcast dialogue, interactive
 * simulation, 3D model, educational game, mind map) between teaching slides
 * and a closing quiz. The guide course every new library starts with.
 *
 * Format: `content/sample-lessons/README.md`.
 */

const lesson = {
  title: 'قانون أوم — درس تجريبي بالطرق الخمس',
  shortTitle: 'قانون أوم',
  description:
    'درس فيزياء للصف العاشر يعرض طرق الدرس الخمس في الأستاذ: بودكاست حواري، محاكاة تفاعلية، مجسّم ثلاثي الأبعاد، لعبة تعليمية وخريطة ذهنية.',
  audience: 'الفيزياء · الصف العاشر',
  accent: '#F4796B',
  order: 1,
  requirement: 'قانون أوم للصف العاشر بالطرق الخمس',
  // The navy look (the kit's default theme, spelled out).
  theme: {
    background: '#0B1030',
    ink: '#EEF0FF',
    muted: '#B9BFE8',
    accents: ['#F4796B', '#A78BFA', '#5FD39A', '#F5B942'],
    font: 'Cairo',
    surface: 'rgba(255,255,255,0.06)',
  },
  agents: [
    {
      id: 'sample-teacher',
      name: 'الأستاذ',
      role: 'teacher',
      color: '#f4796b',
      avatar: '/avatars/assist.png',
      priority: 10,
      persona:
        'معلّم فيزياء صبور يشرح بجمل قصيرة وأمثلة من الحياة اليومية، ويترك للطلاب أن يجرّبوا قبل أن يعطيهم القاعدة.',
    },
    {
      id: 'sample-sara',
      name: 'سارة',
      role: 'student',
      color: '#a78bfa',
      avatar: '/avatars/teacher-2.png',
      priority: 5,
      persona:
        'طالبة فضولية تسأل السؤال الذي يدور في ذهن الجميع، وتحب أن تربط الدرس بما تراه في البيت.',
    },
    {
      id: 'sample-khalid',
      name: 'خالد',
      role: 'student',
      color: '#5fd39a',
      avatar: '/avatars/curious.png',
      priority: 5,
      persona: 'طالب عملي يحب التجربة، ويلخّص ما فهمه بكلماته بعد كل مشهد.',
    },
  ],

  build(k) {
    const { p, text, box, canvas, speech, spotlight, highlight, setState } = k;
    const { ink: INK, muted: MUTED } = k.theme;
    const [CORAL, PERI, , AMBER] = k.theme.accents;

    // ── Scene 1: the opening slide ──

    const intro = canvas('ohm-intro', [
      box('i_badge', 690, 58, 250, 36, {
        fill: 'rgba(167,139,250,0.18)',
        outline: 'rgba(167,139,250,0.5)',
        content: p('الفيزياء · الصف العاشر', {
          size: 15,
          color: '#D9CCFF',
          bold: true,
          align: 'center',
        }),
      }),
      text('i_title', 440, 108, 500, 84, p('قانون أوم', { size: 56, bold: true })),
      text(
        'i_question',
        400,
        196,
        540,
        92,
        p('لماذا يسطع المصباح حين نزيد الجهد،<br>ويخفت حين نزيد المقاومة؟', {
          size: 23,
          color: MUTED,
        }),
      ),
      box('i_goal1', 650, 318, 290, 52, {
        outline: 'rgba(244,121,107,0.55)',
        content: p('تتعرّف الكميات الثلاث', { size: 17, bold: true, align: 'center' }),
      }),
      box('i_goal2', 650, 384, 290, 52, {
        outline: 'rgba(167,139,250,0.55)',
        content: p('تستخدم العلاقة بينها', { size: 17, bold: true, align: 'center' }),
      }),
      box('i_goal3', 650, 450, 290, 52, {
        outline: 'rgba(95,211,154,0.55)',
        content: p('تتنبّأ بما يحدث في الدائرة', { size: 17, bold: true, align: 'center' }),
      }),
      // The three quantities as a visual lockup on the reading direction's far side.
      box('i_panel', 60, 96, 330, 406, {
        fill: 'rgba(255,255,255,0.05)',
        outline: 'rgba(255,255,255,0.12)',
        radius: 28,
      }),
      box('i_v', 165, 126, 120, 120, {
        fill: CORAL,
        radius: 60,
        content: p('V', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
      }),
      box('i_i', 92, 290, 120, 120, {
        fill: PERI,
        radius: 60,
        content: p('I', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
      }),
      box('i_r', 238, 290, 120, 120, {
        fill: AMBER,
        radius: 60,
        content: p('R', { size: 54, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
      }),
      text(
        'i_times',
        200,
        318,
        50,
        60,
        p('×', { size: 40, color: MUTED, bold: true, align: 'center', ltr: true }),
      ),
      text(
        'i_equals',
        200,
        244,
        50,
        50,
        p('=', { size: 36, color: MUTED, bold: true, align: 'center', ltr: true }),
      ),
      text(
        'i_caption',
        80,
        430,
        290,
        50,
        p('الجهد = التيار × المقاومة', { size: 19, color: INK, bold: true, align: 'center' }),
      ),
    ]);

    // ── Scene 3: the law ──

    const quantity = (id, left, color, symbol, name, unit, meaning) => [
      box(`${id}_card`, left, 150, 280, 196, { outline: color, radius: 22 }),
      box(`${id}_dot`, left + 196, 170, 64, 64, {
        fill: color,
        radius: 32,
        content: p(symbol, { size: 34, color: '#1A0F12', bold: true, align: 'center', ltr: true }),
      }),
      text(`${id}_name`, left + 16, 172, 172, 36, p(name, { size: 22, bold: true })),
      text(`${id}_unit`, left + 16, 208, 172, 30, p(unit, { size: 16, color: MUTED })),
      text(`${id}_meaning`, left + 20, 254, 240, 80, p(meaning, { size: 17.5, color: INK })),
    ];

    const law = canvas('ohm-law', [
      text('l_title', 300, 52, 640, 60, p('ثلاث كميات تحكم كل دائرة', { size: 36, bold: true })),
      text(
        'l_sub',
        300,
        104,
        640,
        36,
        p('كل واحدة منها تُقاس بوحدة، وبينها علاقة واحدة بسيطة.', { size: 18, color: MUTED }),
      ),
      ...quantity(
        'l_v',
        660,
        CORAL,
        'V',
        'فرق الجهد',
        'يُقاس بالفولت',
        'القوة التي تدفع الشحنات في الدائرة.',
      ),
      ...quantity(
        'l_i',
        360,
        PERI,
        'I',
        'شدة التيار',
        'تُقاس بالأمبير',
        'كمية الشحنة التي تمرّ في كل ثانية.',
      ),
      ...quantity(
        'l_r',
        60,
        AMBER,
        'R',
        'المقاومة',
        'تُقاس بالأوم',
        'ممانعة المادة لمرور التيار فيها.',
      ),
      box('l_formula', 60, 372, 880, 76, {
        fill: 'rgba(244,121,107,0.14)',
        outline: 'rgba(244,121,107,0.6)',
        radius: 24,
        content: p('V = I × R', { size: 38, bold: true, align: 'center', ltr: true }),
      }),
      text(
        'l_example',
        60,
        462,
        880,
        44,
        p('مثال: جهد اثني عشر فولتًا على مقاومة أربعة أوم يُمرّ تيارًا شدّته ثلاثة أمبير.', {
          size: 19,
          color: MUTED,
          align: 'center',
        }),
      ),
    ]);

    // ── Scene 2: the podcast ──

    const podcastScript = {
      title: 'لماذا يسخن شاحن الهاتف؟',
      hosts: { teacher: 'الأستاذ', student: 'سارة' },
      dir: 'rtl',
      labels: {
        show: 'بودكاست الدرس',
        teacherRole: 'المعلّم',
        studentRole: 'الطالبة',
        didYouKnow: 'هل تعلم؟',
        recap: 'خلاصة الحلقة',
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
          text: 'أستاذ، لاحظت أن شاحن هاتفي يسخن وهو يعمل. من أين تأتي هذه الحرارة؟',
        },
        {
          speaker: 'teacher',
          text: 'سؤال ممتاز يا سارة. داخل الشاحن تيار كهربائي يمرّ في أسلاك ومكوّنات تقاومه، وهذه المقاومة تحوّل جزءًا من الطاقة إلى حرارة.',
        },
        { speaker: 'student', text: 'وما التيار أصلًا؟ أسمع الكلمة كثيرًا ولا أتخيّلها.' },
        {
          speaker: 'teacher',
          text: 'تخيّلي ماءً يجري في أنبوب. التيار هو كمية الشحنات التي تعبر السلك في كل ثانية، ونقيسه بالأمبير.',
        },
        { speaker: 'student', text: 'وما الذي يدفع هذه الشحنات لتتحرّك؟' },
        {
          speaker: 'teacher',
          text: 'يدفعها فرق الجهد، وهو مثل ضغط الماء في الأنبوب. كلما زاد الجهد اندفعت الشحنات بقوة أكبر، ونقيسه بالفولت.',
        },
        { speaker: 'student', text: 'إذن المقاومة مثل تضييق الأنبوب؟ كلما ضاق مرّ ماء أقل؟' },
        {
          speaker: 'teacher',
          text: 'بالضبط. المقاومة تعيق مرور التيار، ونقيسها بالأوم. إذا زادت المقاومة والجهد ثابت، قلّ التيار.',
        },
        {
          speaker: 'teacher',
          kind: 'didYouKnow',
          text: 'العالم الألماني جورج أوم اكتشف هذه العلاقة قبل نحو مئتي سنة، وسُمّيت وحدة المقاومة باسمه.',
        },
        { speaker: 'student', text: 'فهمت. الجهد يدفع، والمقاومة تعيق، والتيار هو النتيجة.' },
        {
          speaker: 'teacher',
          kind: 'recap',
          text: 'أحسنتِ. هذا هو قانون أوم: فرق الجهد يساوي شدة التيار مضروبة في المقاومة. والآن سنجرّبه بأيدينا.',
        },
      ],
      takeaways: [
        'التيار: كمية الشحنات التي تمرّ في الثانية، ويُقاس بالأمبير.',
        'فرق الجهد يدفع الشحنات، ويُقاس بالفولت.',
        'المقاومة تعيق التيار، وتُقاس بالأوم.',
        'الجهد = التيار × المقاومة.',
      ],
    };
    // Built first: its actions take the first ids.
    const podcastScene = k.podcast({ script: podcastScript });

    // ── The widget pages ──

    const simulation = k.widget('simulation', 'simulation');
    const model3d = k.widget('model3d', 'visualization3d');
    const game = k.widget('game', 'game');
    const mindmap = k.widget('mindmap', 'diagram');
    const mindmapOrder = Array.isArray(mindmap.config.revealOrder)
      ? mindmap.config.revealOrder
      : [];
    /** The map's branch nodes (children of the centre), in reveal order. */
    const mindmapBranches = (Array.isArray(mindmap.config.nodes) ? mindmap.config.nodes : [])
      .filter((node) => node.parentId && node.parentId === mindmapOrder[0])
      .map((node) => node.id);
    const interactive = (page, widgetType) => k.interactive({ page, widgetType }).content;

    return [
      {
        id: 'scene-1',
        type: 'slide',
        title: 'قانون أوم',
        content: { type: 'slide', canvas: intro },
        actions: [
          spotlight('i_title'),
          speech(
            'أهلًا بكم. درس اليوم عن قانون أوم، القانون الذي يفسّر ما يحدث في كل دائرة كهربائية حولنا.',
          ),
          spotlight('i_question'),
          speech(
            'فكّروا في هذا السؤال: لماذا يسطع المصباح حين نزيد الجهد، ويخفت حين نزيد المقاومة؟',
          ),
          spotlight('i_panel'),
          speech(
            'في نهاية الدرس ستعرفون الكميات الثلاث، والعلاقة بينها، وستتنبّؤون بما يحدث في الدائرة قبل تشغيلها.',
          ),
        ],
      },
      {
        id: 'scene-2',
        type: 'interactive',
        title: 'بودكاست: لماذا يسخن شاحن الهاتف؟',
        content: podcastScene.content,
        actions: podcastScene.actions,
      },
      {
        id: 'scene-3',
        type: 'slide',
        title: 'ثلاث كميات تحكم كل دائرة',
        content: { type: 'slide', canvas: law },
        actions: [
          spotlight('l_v_card'),
          speech('الكمية الأولى فرق الجهد، ورمزه في، ويُقاس بالفولت. هو القوة التي تدفع الشحنات.'),
          spotlight('l_i_card'),
          speech(
            'الثانية شدة التيار، ورمزها آي، وتُقاس بالأمبير. هي كمية الشحنة التي تمرّ في كل ثانية.',
          ),
          spotlight('l_r_card'),
          speech('والثالثة المقاومة، ورمزها آر، وتُقاس بالأوم. هي ممانعة المادة لمرور التيار.'),
          spotlight('l_formula'),
          speech('إنّه قانون أوم: فرقُ الجُهد يساوي التيار مضروبًا في المقاومة.'),
        ],
      },
      {
        id: 'scene-4',
        type: 'interactive',
        title: 'محاكاة: حرّك الجهد والمقاومة',
        content: interactive(simulation, 'simulation'),
        actions: [
          speech(
            'الآن دوركم. هذه دائرة حقيقية تتحكّمون فيها. أجيبوا أولًا عن سؤال التوقّع، ثم جرّبوا.',
          ),
          highlight('#predict', 'توقّع أولًا، ثم تحقّق بالتجربة.'),
          // 6 V then 10 V on 4 Ω: a demo that leaves the «3 A» challenge unsolved.
          setState({ unlock: true, resistance: 4, voltage: 6 }),
          highlight('#v-slider', 'حرّك فرق الجهد.'),
          setState({ voltage: 10 }),
          speech('حرّكْ فرقَ الجُهد… فيزداد التيار، ويتوهّج المصباح، ويرتسم أمامك خطٌّ مستقيم.'),
          setState({ resistance: 8 }),
          highlight('#r-slider', 'ضاعف المقاومة وراقب التيار.'),
          speech('ضاعِفِ المقاومة… فيقلّ التيار إلى النصف، ويخفت الضوء.'),
          highlight('#challenge', 'التحدّي: اجعل شدة التيار ثلاثة أمبير.'),
          speech('جرّبوا الآن التحدّي: اجعلوا شدة التيار ثلاثة أمبير. هناك أكثر من حل صحيح.'),
        ],
      },
      {
        id: 'scene-5',
        type: 'interactive',
        title: 'مجسّم ثلاثي الأبعاد: داخل السلك',
        content: interactive(model3d, 'visualization3d'),
        actions: [
          speech('لنرَ ما يحدث داخل السلك نفسه. دوّروا المجسّم بأصابعكم وقرّبوه.'),
          setState({ focus: 'battery' }),
          speech('البطارية تدفع الإلكترونات في الدائرة، مثل مضخّة تدفع الماء.'),
          setState({ focus: 'resistor', resistance: 'high' }),
          speech(
            'عند المقاومة تتصادم الإلكترونات بذرّات المادة فتتباطأ. كلما كبرت المقاومة قلّ التيار في الدائرة كلها.',
          ),
          setState({ focus: 'lamp' }),
          speech('ولأن التيار قلّ، خفت المصباح. غيّروا المقاومة إلى منخفضة وشاهدوا الفرق.'),
          setState({ focus: 'all', resistance: 'low' }),
        ],
      },
      {
        id: 'scene-6',
        type: 'interactive',
        title: 'لعبة: مهندس الدوائر',
        content: interactive(game, 'game'),
        actions: [
          speech('اختبرْ نفسك: اثنا عشر فولتًا، وأربعة أوم… كم التيار؟ ثلاثة أمبير!'),
          highlight('#start-btn', 'اضغط «ابدأ» وأصلح الدوائر قبل انتهاء الوقت.'),
          speech(
            'أنتم الآن مهندسو دوائر. ثلاث جولات: أوجدوا التيار، ثم الجهد، ثم المقاومة. بالتوفيق.',
          ),
        ],
      },
      {
        id: 'scene-7',
        type: 'interactive',
        title: 'خريطة ذهنية: قانون أوم',
        content: interactive(mindmap, 'diagram'),
        actions: [
          speech('قبل الاختبار، لنجمع الدرس كله في خريطة واحدة.'),
          ...mindmapBranches.flatMap((id, index) => [
            setState({ [id]: true }),
            speech(
              [
                'نبدأ بالكميات الثلاث: الجهد والتيار والمقاومة.',
                'ثم العلاقة التي تربطها، بصورها الثلاث.',
                'وماذا يتغيّر حين نغيّر الجهد أو المقاومة.',
                'وكيف نقيس: الأميتر على التوالي، والفولتميتر على التوازي.',
                'وأخيرًا أين نرى القانون في حياتنا.',
              ][index] ?? 'وهذا فرع آخر من الخريطة.',
            ),
          ]),
          setState({ revealAll: true }),
          speech('انقروا على أي عنصر لتقرؤوا تفاصيله، ثم انتقلوا إلى الاختبار.'),
        ],
      },
      {
        id: 'scene-8',
        type: 'quiz',
        title: 'اختبار قصير',
        content: {
          type: 'quiz',
          questions: [
            {
              id: 'q1',
              type: 'single',
              question: 'دائرة فيها بطارية جهدها 12 V ومقاومة مقدارها 4 Ω. ما شدة التيار؟',
              options: [
                { label: '3 A', value: 'A' },
                { label: '8 A', value: 'B' },
                { label: '16 A', value: 'C' },
                { label: '48 A', value: 'D' },
              ],
              answer: ['A'],
              analysis: 'التيار = الجهد ÷ المقاومة = 12 ÷ 4 = 3 A.',
              points: 10,
              hasAnswer: true,
            },
            {
              id: 'q2',
              type: 'single',
              question: 'إذا ضاعفنا المقاومة وبقي الجهد ثابتًا، فإن شدة التيار:',
              options: [
                { label: 'تتضاعف', value: 'A' },
                { label: 'تقلّ إلى النصف', value: 'B' },
                { label: 'لا تتغيّر', value: 'C' },
                { label: 'تصبح صفرًا', value: 'D' },
              ],
              answer: ['B'],
              analysis: 'التيار يتناسب عكسيًّا مع المقاومة: مقاومة مضاعفة تعني نصف التيار.',
              points: 10,
              hasAnswer: true,
            },
            {
              id: 'q3',
              type: 'single',
              question: 'يمرّ تيار شدته 2 A في مقاومة مقدارها 5 Ω. ما فرق الجهد بين طرفيها؟',
              options: [
                { label: '2.5 V', value: 'A' },
                { label: '7 V', value: 'B' },
                { label: '10 V', value: 'C' },
                { label: '0.4 V', value: 'D' },
              ],
              answer: ['C'],
              analysis: 'الجهد = التيار × المقاومة = 2 × 5 = 10 V.',
              points: 10,
              hasAnswer: true,
            },
            {
              id: 'q4',
              type: 'single',
              question: 'كيف يوصَل الأميتر في الدائرة ليقيس شدة التيار؟',
              options: [
                { label: 'على التوازي مع المصباح', value: 'A' },
                { label: 'على التوالي في مسار التيار', value: 'B' },
                { label: 'بين قطبي البطارية مباشرة', value: 'C' },
                { label: 'لا يوصَل بالدائرة', value: 'D' },
              ],
              answer: ['B'],
              analysis: 'الأميتر يوصَل على التوالي ليمرّ فيه التيار نفسه الذي نريد قياسه.',
              points: 10,
              hasAnswer: true,
            },
          ],
        },
        actions: [speech('أربعة أسئلة سريعة للتأكّد من الفهم. خذوا وقتكم، ومع كل إجابة شرح قصير.')],
      },
    ];
  },
};

export default lesson;
