/**
 * «التصيّد الاحتيالي والهندسة الاجتماعية» — cybersecurity fundamentals for
 * university students. Awareness and defence only: recognise a phishing
 * message, read a link, verify through another channel, report.
 *
 * Every name and domain is invented; domains use the reserved `.example`
 * top-level name so none of them can resolve to a real site.
 *
 * Look: a dark "security console" (near-black blue-green, mint primary,
 * amber for warnings, red for threats). Format: `content/sample-lessons/README.md`.
 */

const BG = '#0A1416';
const INK = '#E6F2EF';
const MUTED = '#9DB8B2';
const MINT = '#3DDC97';
const CYAN = '#4CC9E0';
const AMBER = '#F5B942';
const RED = '#FF6B6B';
const MONO = "font-family:'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace;";

/** A Latin run (an address, a URL) inside an Arabic paragraph. */
const mono = (value, color) =>
  `<span dir="ltr" style="${MONO}direction:ltr;unicode-bidi:isolate;${color ? `color:${color};` : ''}">${value}</span>`;

/** A left-to-right string isolated for an Arabic quiz option. */
const isolate = (value) => `⁦${value}⁩`;

/**
 * The podcast page comes from the shared renderer in Ohm's navy and coral.
 * Re-tint it to this lesson's console palette (a string remap of its CSS
 * colours), so slides and pages share one look.
 */
const PODCAST_TINT = [
  ['#0b1030', '#0a1416'],
  ['244,121,107', '61,220,151'],
  ['#f4796b', '#3ddc97'],
  ['#ffb4a8', '#a8f5d2'],
  ['167,139,250', '76,201,224'],
  ['#a78bfa', '#4cc9e0'],
  ['#d9ccff', '#c4f0fa'],
  ['125,135,230', '40,120,130'],
  ['#b9bfe8', '#9db8b2'],
  ['#eef0ff', '#e6f2ef'],
  ['8,11,36', '5,12,13'],
  ['#1a0f12', '#04140d'],
  ['#ffd08a', '#f5b942'],
];
/** The renderer's small captions (12-13px) raised to the 14px phone minimum. */
const PODCAST_TEXT_FLOOR =
  '<style>.role,.turn .by,.turn .tag,.count,.chip,.all{font-size:14px}</style>';
const tintPodcast = (html) =>
  PODCAST_TINT.reduce((out, [from, to]) => out.split(from).join(to), html).replace(
    '</head>',
    `${PODCAST_TEXT_FLOOR}</head>`,
  );

const lesson = {
  title: 'التصيّد الاحتيالي والهندسة الاجتماعية',
  shortTitle: 'التصيّد الاحتيالي',
  description:
    'درس في أساسيات الأمن السيبراني لطلاب الجامعة: كيف تعمل رسائل التصيّد على عقولنا، وكيف نقرأ المرسل والرابط، وماذا نفعل قبل النقر وبعده.',
  audience: 'الأمن السيبراني · الجامعة',
  accent: MINT,
  order: 3,
  maxScenes: 6,
  requirement: 'التصيّد الاحتيالي والهندسة الاجتماعية: التعرّف والإبلاغ، لطلاب الجامعة',
  theme: {
    background: BG,
    ink: INK,
    muted: MUTED,
    accents: [MINT, CYAN, AMBER, RED],
    font: 'Cairo',
    surface: 'rgba(255,255,255,0.05)',
  },
  agents: [
    {
      id: 'sample-teacher',
      name: 'الأستاذ',
      role: 'teacher',
      color: '#3ddc97',
      avatar: '/avatars/assist.png',
      priority: 10,
      persona:
        'أستاذ أمن معلومات هادئ، يشرح الهجمات من زاوية الدفاع فقط، ويعلّم طلابه أن يبطئوا ويتحقّقوا قبل أن ينقروا.',
    },
    {
      id: 'sample-laila',
      name: 'ليلى',
      role: 'student',
      color: '#4cc9e0',
      avatar: '/avatars/teacher-2.png',
      priority: 5,
      persona:
        'طالبة جامعية كادت تقع في رسالة تصيّد، فصارت تسأل عن كل رابط قبل أن تنقره، وتشارك تجربتها بصراحة.',
    },
  ],

  build(k) {
    const { p, text, box, canvas, speech, spotlight, highlight, setState } = k;

    // ── Scene 1: the hook — an urgent email at 23:04 ──

    const hook = canvas('ph-hook', [
      box('h_badge', 690, 50, 250, 36, {
        fill: 'rgba(61,220,151,0.14)',
        outline: 'rgba(61,220,151,0.5)',
        content: p('الأمن السيبراني · الجامعة', {
          size: 15,
          color: '#A8F5D2',
          bold: true,
          align: 'center',
        }),
      }),
      text('h_title', 520, 96, 420, 72, p('التصيّد الاحتيالي', { size: 46, bold: true })),
      text(
        'h_sub',
        520,
        164,
        420,
        44,
        p('والهندسة الاجتماعية', { size: 26, color: MINT, bold: true }),
      ),
      text(
        'h_question',
        520,
        222,
        420,
        104,
        p('رسالة عاجلة من «قسم التقنية» في الحادية عشرة ليلًا، وزرّ أحمر يقول: تحقّق الآن.<br><b style="color:#E6F2EF">هل ستنقر؟</b>', {
          size: 20,
          color: MUTED,
        }),
      ),
      box('h_goal1', 600, 342, 340, 46, {
        outline: 'rgba(61,220,151,0.55)',
        content: p('تكشف علامات الرسالة المزيّفة', { size: 17, bold: true, align: 'center' }),
      }),
      box('h_goal2', 600, 400, 340, 46, {
        outline: 'rgba(76,201,224,0.55)',
        content: p('تقرأ الرابط قبل أن تنقره', { size: 17, bold: true, align: 'center' }),
      }),
      box('h_goal3', 600, 458, 340, 46, {
        outline: 'rgba(245,185,66,0.55)',
        content: p('تعرف ماذا تفعل إن وقعت', { size: 17, bold: true, align: 'center' }),
      }),

      // The mock email on the far side of the reading direction.
      box('h_mail', 60, 62, 440, 378, {
        fill: 'rgba(255,255,255,0.04)',
        outline: 'rgba(255,107,107,0.45)',
        radius: 22,
      }),
      box('h_mail_bar', 60, 62, 440, 44, {
        fill: 'rgba(255,107,107,0.16)',
        radius: 22,
        content: p(`بريد وارد · ${mono('23:04')} · غير مقروء`, {
          size: 15,
          color: '#FFC2C2',
          bold: true,
          align: 'center',
        }),
      }),
      text('h_from', 84, 120, 392, 30, p('من: الدعم الفني', { size: 17, bold: true })),
      text(
        'h_addr',
        84,
        150,
        392,
        28,
        p(mono('it-helpdesk@uni-a1mithal.example', AMBER), { size: 15, align: 'right' }),
      ),
      text(
        'h_subject',
        84,
        188,
        392,
        40,
        p('عاجل: سيُغلق حسابك الجامعي خلال ساعة', { size: 19, bold: true }),
      ),
      text(
        'h_body',
        84,
        234,
        392,
        88,
        p('عزيزي المستخدم، رصدنا نشاطًا غير معتاد في حسابك. أكّد كلمة المرور الآن، وإلا فقدت رسائلك وملفاتك.', {
          size: 16,
          color: MUTED,
        }),
      ),
      box('h_btn', 180, 330, 200, 48, {
        fill: RED,
        radius: 14,
        content: p('تحقّق الآن', { size: 18, color: '#2A0A0A', bold: true, align: 'center' }),
      }),
      text(
        'h_hint',
        84,
        390,
        392,
        40,
        p('في هذه الرسالة خمس علامات خفيّة. ستكشفها بنفسك.', {
          size: 15,
          color: AMBER,
          align: 'center',
        }),
      ),
      text(
        'h_note',
        60,
        454,
        440,
        34,
        p('كل الأسماء والنطاقات في الدرس وهمية.', { size: 14, color: MUTED, align: 'center' }),
      ),
    ]);

    // ── Scene 3: anatomy of a phishing message + its forms ──

    const marker = (id, top, n) =>
      box(id, 74, top, 28, 28, {
        fill: AMBER,
        radius: 14,
        content: p(String(n), { size: 15, color: '#1D1503', bold: true, align: 'center', ltr: true }),
      });
    const sign = (id, top, n, html) => [
      box(`${id}_n`, 900, top + 6, 36, 36, {
        fill: AMBER,
        radius: 18,
        content: p(String(n), { size: 17, color: '#1D1503', bold: true, align: 'center', ltr: true }),
      }),
      box(`${id}`, 540, top, 350, 48, {
        fill: 'rgba(255,255,255,0.045)',
        radius: 14,
        content: p(html, { size: 16, align: 'right' }),
      }),
    ];
    const kind = (id, left, title, detail, color) =>
      box(id, left, 450, 205, 92, {
        outline: color,
        radius: 16,
        content: p(`<b style="color:${color}">${title}</b><br>${detail}`, {
          size: 15,
          align: 'center',
        }),
      });

    const anatomy = canvas('ph-anatomy', [
      text('a_title', 400, 26, 540, 54, p('تشريح رسالة تصيّد', { size: 32, bold: true })),
      text(
        'a_sub',
        400,
        76,
        540,
        34,
        p('خمس علامات تكشف أغلب الرسائل المزيّفة.', { size: 17, color: MUTED }),
      ),
      ...sign('a_s1', 120, 1, '<b>المرسل</b> — اسم مألوف ونطاق لا يطابقه'),
      ...sign('a_s2', 176, 2, '<b>الرابط</b> — النص الظاهر غير الوجهة الحقيقية'),
      ...sign('a_s3', 232, 3, '<b>الاستعجال</b> — «خلال ساعة» وتهديد بالإغلاق'),
      ...sign('a_s4', 288, 4, '<b>المرفق</b> — ملف لم تطلبه ولم تتوقّعه'),
      ...sign('a_s5', 344, 5, '<b>التحية العامة</b> — «عزيزي العميل» بدل اسمك'),

      box('a_mail', 60, 116, 450, 284, {
        fill: 'rgba(255,255,255,0.035)',
        outline: 'rgba(255,255,255,0.14)',
        radius: 20,
      }),
      marker('a_m1', 140, 1),
      text('a_from', 112, 126, 380, 28, p('من: بنك المثال', { size: 16, bold: true })),
      text(
        'a_addr',
        112,
        154,
        380,
        26,
        p(mono('support@a1mithal-bank.example', AMBER), { size: 14, align: 'right' }),
      ),
      marker('a_m5', 186, 5),
      text('a_greet', 112, 184, 380, 28, p('عزيزي العميل،', { size: 16 })),
      marker('a_m3', 220, 3),
      text(
        'a_body',
        112,
        214,
        380,
        54,
        p('سيُعلَّق حسابك خلال 24 ساعة ما لم تؤكّد بياناتك.', { size: 16, color: MUTED }),
      ),
      marker('a_m2', 278, 2),
      text(
        'a_link',
        112,
        272,
        380,
        28,
        p('<u>أكّد حسابك من هنا</u>', { size: 16, color: CYAN, bold: true }),
      ),
      text(
        'a_real',
        112,
        300,
        380,
        26,
        p(mono('https://almithal-bank.verify-id.example/login', RED), { size: 13, align: 'right' }),
      ),
      marker('a_m4', 346, 4),
      box('a_attach', 112, 338, 380, 44, {
        fill: 'rgba(245,185,66,0.12)',
        radius: 12,
        content: p(`مرفق: ${mono('statement.html', AMBER)}`, { size: 15, align: 'center' }),
      }),

      box('a_kinds', 48, 414, 904, 140, { fill: 'rgba(61,220,151,0.05)', radius: 22 }),
      text('a_kinds_t', 520, 418, 420, 30, p('أشكال التصيّد', { size: 17, bold: true, color: MINT })),
      kind('a_k1', 735, 'بالبريد الجماعي', 'رسالة واحدة لآلاف المستلمين', MINT),
      kind('a_k2', 510, 'الموجَّه', 'مكتوب لك باسمك وتفاصيل عملك', CYAN),
      kind('a_k3', 285, 'بالرسائل النصية', 'رابط في رسالة هاتف أو محادثة', AMBER),
      kind('a_k4', 60, 'الصوتي', 'مكالمة تنتحل البنك أو الدعم الفني', RED),
    ]);

    // ── Scene 2: the podcast ──

    const podcastScript = {
      title: 'كدتُ أنقر: روافع الهندسة الاجتماعية',
      hosts: { teacher: 'الأستاذ', student: 'ليلى' },
      dir: 'rtl',
      labels: {
        show: 'بودكاست الدرس',
        teacherRole: 'أستاذ أمن المعلومات',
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
          text: 'أستاذ، كدتُ أمس أكتب كلمة مروري في رسالة تقول إن حسابي الجامعي سيُغلق خلال ساعة.',
        },
        {
          speaker: 'teacher',
          text: 'لستِ وحدك يا ليلى. هذه الرسائل لا تخترق الجهاز، بل تخترق طريقة تفكيرنا. وهذا ما نسمّيه الهندسة الاجتماعية.',
        },
        { speaker: 'student', text: 'لكن لماذا صدّقتُها؟ أنا أعرف أن هذه الحيل موجودة.' },
        {
          speaker: 'teacher',
          text: 'لأنها ضغطت على الرافعة الأولى: الاستعجال. حين يضيق الوقت نتصرّف قبل أن نفكّر، وهذا بالضبط ما يريده المهاجم.',
        },
        {
          speaker: 'student',
          text: 'وكانت موقَّعة باسم قسم التقنية، فشعرتُ أنني مضطرة إلى الطاعة.',
        },
        {
          speaker: 'teacher',
          text: 'هذه الرافعة الثانية: السلطة. ثم الخوف من خسارة شيء، كحسابك أو ملفاتك. والرابعة المكافأة: جائزة لم تشتركي في سحبها أصلًا.',
        },
        {
          speaker: 'teacher',
          kind: 'didYouKnow',
          text: 'تقارير الاختراقات السنوية تُظهر أن أغلب الحوادث فيها عنصر بشري: نقرة، أو كلمة مرور، أو رمز تحقّق شاركه أحدهم.',
        },
        { speaker: 'student', text: 'إذن ماذا أفعل حين أشعر بهذا الضغط؟' },
        {
          speaker: 'teacher',
          text: 'توقّفي، واعتبري الضغط نفسه علامة تحذير. ثم تحقّقي من قناة أخرى: افتحي الموقع بنفسك، أو اتصلي بالجهة من رقمها المعروف.',
        },
        {
          speaker: 'teacher',
          kind: 'recap',
          text: 'الخلاصة: الاستعجال والسلطة والخوف والمكافأة أربع روافع. إن شعرتِ بإحداها فأبطئي وتحقّقي. والآن لنفحص صندوق بريد بأنفسنا.',
        },
      ],
      takeaways: [
        'الهندسة الاجتماعية تستهدف قراراتنا لا أجهزتنا.',
        'أربع روافع: الاستعجال، والسلطة، والخوف، والمكافأة.',
        'الشعور بالضغط علامة تحذير بحدّ ذاته: أبطئ.',
        'تحقّق من قناة أخرى تعرفها أنت، لا من الرسالة نفسها.',
      ],
    };
    // Built first: its actions take the first ids.
    const podcastScene = k.podcast({ script: podcastScript });
    podcastScene.content.html = tintPodcast(podcastScene.content.html);

    // ── The widget pages ──

    const inbox = k.widget('inbox', 'simulation');
    const mindmap = k.widget('mindmap', 'diagram');
    const mindmapOrder = Array.isArray(mindmap.config.revealOrder)
      ? mindmap.config.revealOrder
      : [];
    const mindmapBranches = (Array.isArray(mindmap.config.nodes) ? mindmap.config.nodes : [])
      .filter((node) => node.parentId && node.parentId === mindmapOrder[0])
      .map((node) => node.id);
    const branchLines = [
      'نبدأ بالعلامات: مرسل بنطاق مختلف، ورابط يذهب إلى مكان آخر، وضغط نفسي، وطلب غريب.',
      'وقبل النقر: لا تنقروا، وتحقّقوا من قناة أخرى، وأبلغوا فريق الأمن، وفعّلوا التحقق متعدد العوامل.',
      'وإن نقرتم: غيّروا كلمة المرور فورًا، وأبلغوا دون تردّد، وراقبوا حساباتكم.',
      'وأخيرًا أشكال التصيّد. انقروا أي عقدة لتقرؤوا تفاصيلها، ثم انتقلوا إلى الاختبار.',
    ];

    return [
      k.slide({
        title: 'هل ستنقر؟',
        canvas: hook,
        actions: [
          spotlight('h_title'),
          speech('أهلًا بكم. درسنا اليوم عن التصيّد الاحتيالي، أكثر الهجمات شيوعًا وأبسطها في الوقت نفسه.'),
          spotlight('h_mail'),
          speech('تخيّلوا هذه الرسالة في الحادية عشرة ليلًا: قسم التقنية يقول إن حسابكم سيُغلق خلال ساعة.'),
          spotlight('h_question'),
          speech('فكّروا بصدق: هل كنتم ستنقرون الزرّ الأحمر؟ احتفظوا بإجابتكم، وسنعود إليها.'),
          spotlight('h_goal2'),
          speech('في نهاية الدرس ستكشفون العلامات، وتقرؤون الرابط قبل نقره، وتعرفون ماذا تفعلون إن وقعتم.'),
        ],
      }),
      {
        type: 'interactive',
        title: 'بودكاست: كدتُ أنقر',
        content: podcastScene.content,
        actions: podcastScene.actions,
      },
      k.slide({
        title: 'تشريح رسالة تصيّد',
        canvas: anatomy,
        actions: [
          spotlight('a_addr'),
          speech('ابدؤوا بالمرسل: الاسم يقول بنك المثال، لكن العنوان بعد علامة آت فيه رقم مكان حرف.'),
          spotlight('a_real'),
          speech('ثم الرابط: النص الظاهر شيء والوجهة شيء آخر. العبرة بآخر النطاق قبل أول شرطة مائلة.'),
          spotlight('a_body'),
          speech('ولاحظوا الاستعجال والتهديد، والتحية العامة، والمرفق الذي لم تطلبوه.'),
          spotlight('a_kinds'),
          speech('وللتصيّد أشكال: بريد جماعي، ورسائل موجّهة باسمك، ورسائل نصية، ومكالمات هاتفية.'),
        ],
      }),
      k.interactive({
        title: 'تحقيق: صندوق بريد ليلى',
        page: inbox,
        widgetType: 'simulation',
        actions: [
          speech('هذا صندوق بريد ليلى، وفيه ست رسائل. افتحوا كل رسالة وافحصوها قبل أن تحكموا.'),
          setState({ open: 'm1' }),
          highlight('#sender-btn', 'اضغط اسم المرسل ليظهر عنوانه الكامل.'),
          speech('اضغطوا اسم المرسل ليظهر عنوانه الكامل، والمسوا الرابط لتظهر وجهته الحقيقية.'),
          highlight('#verdict', 'احكم: آمن أم تصيّد؟ ثم حدّد علامة واحدة على الأقل.'),
          speech('ثم احكموا: آمن أم تصيّد؟ وإن اخترتم تصيّد، فحدّدوا علامة تحذير واحدة على الأقل.'),
          speech('تذكّروا أن القفل في المتصفّح لا يعني أن الموقع صادق. افحصوا الرسائل الست حتى تظهر نتيجتكم.'),
        ],
      }),
      k.interactive({
        title: 'خريطة ذهنية: من العلامة إلى التصرّف',
        page: mindmap,
        widgetType: 'diagram',
        actions: [
          speech('قبل الاختبار، لنجمع الدرس في خريطة واحدة: من العلامة إلى التصرّف.'),
          ...mindmapBranches.flatMap((id, index) => [
            setState({ [id]: true }),
            ...(index === mindmapBranches.length - 1 ? [setState({ revealAll: true })] : []),
            speech(branchLines[index] ?? 'وهذا فرع آخر من الخريطة.'),
          ]),
        ],
      }),
      k.quiz({
        title: 'اختبار قصير',
        questions: [
          {
            question: `أيّ هذه الروابط يقودك فعلًا إلى موقع بنك المثال، ونطاقه ${isolate('almithal-bank.example')}؟`,
            options: [
              isolate('https://almithal-bank.example.login-secure.example/account'),
              isolate('https://login.almithal-bank.example/account'),
              isolate('https://almithal-bank-login.example/account'),
              isolate('https://almithal-bank.example@login-check.example/account'),
            ],
            answer: ['B'],
            analysis:
              'الوجهة هي آخر النطاق قبل أول شرطة مائلة. الصحيح هو login.almithal-bank.example، لأن login نطاق فرعي لنطاق البنك نفسه. أما الأول فوجهته login-secure.example، والثالث نطاق مختلف بإضافة كلمة، والرابع يُتجاهل فيه كل ما قبل @ فوجهته login-check.example.',
          },
          {
            question: 'ظهر القفل (HTTPS) بجانب عنوان صفحة تطلب كلمة مرورك. ماذا يعني ذلك؟',
            options: [
              'أن الموقع موثوق وآمن',
              'أن الاتصال بالموقع مشفّر فقط، وقد يكون الموقع نفسه مزيّفًا',
              'أن الجامعة أو البنك فحص الموقع',
              'أن الرابط لا يمكن أن يكون تصيّدًا',
            ],
            answer: ['B'],
            analysis:
              'القفل يعني أن بياناتك تنتقل مشفّرة إلى هذا الخادم أيًّا كان صاحبه. مواقع التصيّد تحصل على شهادات مجانية بسهولة؛ افحص النطاق لا القفل.',
          },
          {
            question: 'وصلتك رسالة من «مديرك» يطلب شراء بطاقات هدايا بسرعة وبسرّية. ما التصرّف الصحيح؟',
            options: [
              'أردّ على الرسالة نفسها وأسأله إن كان هو المرسل',
              'أنفّذ الطلب بسرعة لأنه من المدير',
              'أتّصل به من رقم أعرفه مسبقًا، ثم أبلغ فريق الأمن',
              'أحذفها بصمت دون أن أخبر أحدًا',
            ],
            answer: ['C'],
            analysis:
              'الردّ على الرسالة يصل إلى المهاجم نفسه. التحقّق يكون من قناة أخرى تعرفها أنت، والإبلاغ يحمي زملاءك الذين وصلتهم الرسالة نفسها.',
          },
          {
            question: 'فعّلتَ التحقق متعدد العوامل على حسابك. أيّ عبارة صحيحة؟',
            options: [
              'لم أعد بحاجة إلى الحذر من التصيّد',
              'يصعّب استخدام كلمة مروري المسروقة، لكن لا أعطي الرمز لأحد ولا أوافق على طلب دخول لم أبدأه',
              'يمكنني مشاركة الرمز مع الدعم الفني إذا طلبه',
              'يغني عن تغيير كلمة المرور إذا أدخلتها في صفحة مزيّفة',
            ],
            answer: ['B'],
            analysis:
              'العامل الثاني يوقف معظم من يملك كلمة مرورك وحدها، لكن بعض صفحات التصيّد تمرّر الرمز في اللحظة نفسها، وبعض المهاجمين يُغرقونك بطلبات الموافقة. مفاتيح الأمان ومفاتيح المرور أقوى لأنها مرتبطة بالنطاق الحقيقي.',
          },
        ],
        actions: [
          speech('أربعة أسئلة لتثبيت ما تعلّمتموه.'),
          speech('اقرؤوا كل رابط حتى آخر النطاق قبل أن تختاروا.'),
          speech('ومع كل إجابة شرح قصير. بالتوفيق.'),
        ],
      }),
    ];
  },
};

export default lesson;
