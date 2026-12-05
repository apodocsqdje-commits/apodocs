export interface LegalClause {
  titleAr: string;
  bodyAr: string;
  titleFr: string;
  bodyFr: string;
}

export const PROFESSOR_RULES_CONTENT = {
  headingAr: "نافذة قوانين النشر والتداول المفتوح للأستاذ",
  headingFr: "Charte de Publication & Diffusion Ouverte — Enseignant(e)",
  introAr:
    "مرحباً بكم في منصة ApoDocs (النسخة الأكاديمية v1.0). قبل نشر أي محتوى بيداغوجي، يُرجى قراءة الضوابط التالية والموافقة عليها:",
  introFr:
    "Avant toute publication sur ApoDocs v1.0, veuillez lire et accepter les règles suivantes :",
  clauses: [
    {
      titleAr: "1. نوعية الملفات ونطاق النشر المباشر",
      bodyAr:
        "يقتصر النشر المباشر للأستاذ على ملفات PDF الأكاديمية الخاصة بسلك الإجازة (الدروس Cours، الأعمال الموجهة TD، الأعمال التطبيقية TP، سلاسل التمارين Exercices، والامتحانات Examens بما فيها عناصر التصحيح عند توفرها)، ويُتاح المحتوى مباشرة في الفهرس العام دون انتظار مراجعة.",
      titleFr: "1. Contenu pédagogique autorisé (PDF)",
      bodyFr:
        "La publication directe concerne strictement les supports PDF académiques (Cours, TD, TP, Exercices et Examens, avec corrections le cas échéant), mis en ligne immédiatement.",
    },
    {
      titleAr: "2. الموافقة على التداول الواسع والمفتوح مع الطلبة",
      bodyAr:
        "بنشر أي ملف PDF على ApoDocs، يوافق الأستاذ صراحةً على إتاحته ومشاركته على نطاق واسع ومجاني مع طلبة الكليات الأربع بالناظور (FEGN، FLLAN، FSAN، FSJPN) لأغراض الدراسة والتحصيل العلمي.",
      titleFr: "2. Accord de diffusion académique ouverte",
      bodyFr:
        "En publiant un PDF, vous autorisez sa libre consultation et son partage pédagogique auprès des étudiants des facultés de Nador (FEGN, FLLAN, FSAN, FSJPN).",
    },
    {
      titleAr: "3. الإقرار بحدود السيطرة التقنية بعد التحميل",
      bodyAr:
        "يُقر الأستاذ بأن قيام الطلبة بتحميل الملفات يتيح عملياً إعادة تقاسمها وتداولها بين الزملاء عبر قنوات رقمية أخرى خارج السيطرة التقنية المطلقة للمنصة، مع التزام ApoDocs بالإبقاء على نسبة التأليف والبيانات الأكاديمية واضحة والتنسيق مع الإدارة والكلية عند أي ملاحظة.",
      titleFr: "3. Limites techniques après téléchargement",
      bodyFr:
        "Une fois téléchargé, un document peut être redistribué entre pairs hors du contrôle technique absolu de la plateforme ; ApoDocs préserve l'attribution claire de l'auteur et demeure alignée avec les facultés.",
    },
  ] as readonly LegalClause[],
  checkboxLabelAr:
    "أُقرّ بقراءة قوانين الأستاذ وفهمي والموافقة على نشر وتداول ملفاتي البيداغوجية بشكل مفتوح للطلبة.",
  checkboxLabelFr:
    "J'ai lu et j'accepte les règles de publication et de diffusion ouverte destinées aux enseignants.",
} as const;

export const STUDENT_TERMS_CONTENT = {
  headingAr: "شروط الاستخدام والنشر للطلبة",
  headingFr: "Conditions d'Utilisation — Étudiant(e)",
  introAr:
    "تخضع الاستفادة من منصة ApoDocs v1.0 أو إرسال ملخصات الطلبة للضوابط القانونية والأكاديمية التالية:",
  introFr:
    "L'inscription étudiante et le dépôt de résumés sont soumis aux conditions suivantes :",
  clauses: [
    {
      titleAr: "1. صحة بيانات الحساب وسرية الوصول",
      bodyAr:
        "يلتزم الطالب بتقديم معلومات صحيحة (الاسم الكامل، البريد الإلكتروني، ورقم الهاتف) والحفاظ على سرية كلمة المرور. وفي حالة نسيانها، يمكن للإدارة إعادة تعيين كلمة مرور مؤقتة بعد التحقق.",
      titleFr: "1. Exactitude du compte",
      bodyFr:
        "L'étudiant s'engage à fournir des informations exactes (nom, e-mail, téléphone) et à protéger ses identifiants.",
    },
    {
      titleAr: "2. حصرية نشر الملخصات ومراجعة الإدارة",
      bodyAr:
        "يُسمح للطلبة بإرسال الملخصات الدراسية (Résumés) فقط — إما كملف PDF جاهز أو بجمع وضغط صور الصفحات داخل التطبيق إلى PDF واحد. ولا تُنشر ملخصات الطلبة تلقائياً بل تخضع لمراجعة الإدارة قبل الاعتماد.",
      titleFr: "2. Dépôt réservé aux Résumés & modération",
      bodyFr:
        "Les étudiants ne peuvent soumettre que des Résumés (PDF ou images compressées en PDF via l'application), publiés uniquement après validation par l'administration.",
    },
    {
      titleAr: "3. المحظورات الصارمة",
      bodyAr:
        "يُمنع منعاً باتاً على الطلبة رفع الدروس الرسمية أو الامتحانات أو الكتب المقرصنة المحمية بحقوق النشر أو أي ملفات غير مصرح بها أو محتوى مزعج (Spam). كما يقتصر التصفح والتحميل على الاستعمال الدراسي الشخصي.",
      titleFr: "3. Contenus strictement interdits",
      bodyFr:
        "Il est interdit aux étudiants de déposer des cours/examens, des ouvrages protégés sans autorisation, ou tout contenu abusif ou promotionnel.",
    },
    {
      titleAr: "4. تداول الملفات المنشورة",
      bodyAr:
        "يُقر الطالب بأن الملخصات المعتمدة والمواد المنشورة على المنصة تُتاح للتداول الحر بين الطلبة ولا تخضع بعد تحميلها لسيطرة تقنية مطلقة تمنع تناقلها بين الزملاء.",
      titleFr: "4. Libre circulation des supports approuvés",
      bodyFr:
        "Tout résumé approuvé devient consultable et téléchargeable par les étudiants et peut circuler librement entre pairs hors contrôle technique absolu.",
    },
  ] as readonly LegalClause[],
  checkboxLabelAr:
    "أوافق على شروط الاستخدام للطلبة وأتعهد برفع ملخصاتي الشخصية المفيدة فقط دون ملفات محظورة أو امتحانات.",
  checkboxLabelFr:
    "J'accepte les conditions d'utilisation étudiantes et certifie ne soumettre que des résumés autorisés.",
} as const;
