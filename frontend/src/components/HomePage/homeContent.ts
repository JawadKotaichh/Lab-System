export type Lang = "ar" | "en";

// English opens first. prerender.mjs saves the pages at these addresses too.
export const homePath: Record<Lang, string> = { en: "/", ar: "/ar" };

export const SITE_URL = "https://www.alsahamed.com";
export const LAB_PHONE = { href: "tel:+9615467663", label: "05/467663" };

const ar = {
  pageTitle: "مختبرات وعيادات الساحة الطبية | الكفاءات",
  pageDescription: "مختبرات وعيادات الساحة الطبية في الكفاءات: تحاليل طبية، عيادات تخصصية، طب أسنان، وزيارات منزلية لأخذ العينات. اطّلع على نتائجك من هاتفك.",
  centerName: "مختبرات وعيادات الساحة الطبية",
  labName: "مختبرات الساحة للتحاليل الطبية",
  shortName: "مختبرات وعيادات الساحة الطبية",
  otherLanguage: "English",
  nav: {
    tests: "المختبر",
    clinics: "العيادات",
    insurance: "التأمين",
    questions: "أسئلة شائعة",
    contact: "اتصل بنا",
  },
  hours: {
    openUntil: "مفتوح الآن حتى",
    closedOpens: "مغلق الآن. نفتح",
    today: "اليوم",
    tomorrow: "غداً",
    monday: "يوم الاثنين",
    openingTime: "الساعة 7:30 صباحاً",
    weekdayClose: "5:00 مساءً",
    saturdayClose: "2:00 ظهراً",
  },
  results: "عرض نتائجي",
  resultsHint: "سجّل الدخول وافتح نتائجك",
  whatsapp: "واتساب",
  call: "اتصل بنا",
  location: "موقعنا",
  locationHint: "الكفاءات، بناية النور",
  finder: {
    title: "ابحث عن تحليلك",
    intro: "اكتب اسم التحليل كما هو في طلب الطبيب.",
    placeholder: "اسم التحليل",
    commonTests: ["تعداد الدم الكامل", "سكر الدم", "الكولسترول", "الغدة الدرقية", "فحص الحمل", "فحص البول"],
    loading: "نبحث في قائمة المختبر الكاملة…",
    nothingFound: "لم نجد هذا الاسم. قد يكون التحليل متوفراً باسم آخر، فاسألنا على واتساب.",
    panel: "مجموعة تحاليل",
    included: "عدد التحاليل:",
    showAll: "عرض الكل",
    ask: "لا تعرف اسم التحليل؟ أرسل لنا صورة طلب الطبيب.",
    askMessage: "مرحباً، أريد السؤال عن التحاليل في هذا الطلب.",
  },
  homeVisit: {
    title: "نأتي إلى بيتك",
    text: "نأخذ العينة من منزلك في أي منطقة. الزيارة مدفوعة، ويختلف سعرها بحسب المكان.",
    button: "اطلب زيارة منزلية",
    message: "مرحباً، أريد زيارة منزلية لأخذ عينة.",
  },
  steps: {
    title: "ثلاث خطوات فقط",
    photoAlt: "استقبال مركز الساحة: موظفة تساعد إحدى الزائرات، وزائرتان في الانتظار",
    items: [
      { title: "زُر المختبر", text: "أحضر طلب الطبيب إن وُجد." },
      { title: "نجري التحاليل", text: "نأخذ العينة ونراجع النتائج." },
      { title: "افتح نتائجك", text: "سجّل الدخول من هاتفك." },
    ],
  },
  clinics: {
    title: "عيادات الساحة",
    intro: "في المركز نفسه، إلى جانب المختبر.",
    dental: "عيادة طب الأسنان وجراحة الفكين",
    dentalServices: "تقويم، تبييض، زرع، تلبيس، سحب عصب، ترميم",
    dentalAlt: "كرسي ومعدات عيادة الأسنان",
    groups: [
      {
        title: "عيادات تخصصية",
        items: [
          "صحة عامة",
          "أطفال",
          "أمراض داخلية",
          "أمراض جلدية",
          "أمراض وجراحة نسائية",
          "عيون",
          "أنف وأذن وحنجرة",
          "أمراض الدم",
        ],
      },
      { title: "فحوص وتخطيط", items: ["تخطيط القلب والشرايين", "تخطيط ومعالجة السمع"] },
      { title: "تجميل وعناية", items: ["التجميل والعناية بالبشرة", "إزالة الشعر بالليزر"] },
    ],
    button: "اسأل عن موعد",
    message: "مرحباً، أريد السؤال عن موعد في العيادات.",
  },
  insurance: {
    title: "الجهات الضامنة",
    intro: "إن لم تجد جهتك هنا، اسألنا.",
    groups: [
      {
        title: "جهات رسمية وصناديق",
        items: [
          "الصندوق الوطني للضمان الاجتماعي",
          "تعاونية موظفي الدولة",
          "قوى الأمن الداخلي",
          "صندوق تعاضد أفراد الهيئة التعليمية في الجامعة اللبنانية",
        ],
      },
      { title: "شركات التأمين", items: ["Bankers Assurance", "NEXtCARE", "GlobeMed", "MedGulf", "SWAN", "MedNet", "Confidence"] },
    ],
  },
  questions: {
    title: "أسئلة شائعة",
    items: [
      { question: "هل يجب أن أصوم قبل التحليل؟", answer: "بعض التحاليل تحتاج إلى صيام. اتصل بنا قبل زيارتك لنخبرك." },
      {
        question: "هل أوقف أدويتي قبل التحليل؟",
        answer: "لا توقف أي دواء من دون استشارة طبيبك. أخبرنا بما تتناوله، فبعض الأدوية قد تؤثر في النتيجة.",
      },
      { question: "كيف أجمع عينة البول أو البراز؟", answer: "خذ الوعاء من المختبر، وسنشرح لك طريقة الجمع الصحيحة." },
      { question: "كيف أرى نتائجي؟", answer: "اضغط «عرض نتائجي» وسجّل الدخول إلى حسابك." },
    ],
  },
  contact: {
    title: "زورونا أو اتصلوا بنا",
    addressLabel: "العنوان",
    address: "الكفاءات، تقاطع هادي نصرالله، بناية النور، الطابق الأول",
    phoneLabel: "الهاتف",
    emailLabel: "البريد الإلكتروني",
    hoursLabel: "ساعات العمل",
    hours: [
      { day: "الاثنين إلى الجمعة", time: "7:30 صباحاً – 5:00 مساءً" },
      { day: "السبت", time: "7:30 صباحاً – 2:00 ظهراً" },
      { day: "الأحد", time: "مغلق" },
    ],
    map: "افتح في خرائط Google",
  },
  signIn: "تسجيل الدخول",
};

const en: typeof ar = {
  pageTitle: "Al Saha Medical Laboratory and Polyclinic | Al Kafaat",
  pageDescription: "Al Saha Medical Laboratory and Polyclinic in Al Kafaat, Lebanon: medical tests, specialist clinics, dentistry and home sample visits. See your results on your phone.",
  centerName: "Al Saha Medical Laboratory and Polyclinic",
  labName: "Al Saha Laboratory for Medical Analysis",
  shortName: "Al Saha Lab and Polyclinic",
  otherLanguage: "العربية",
  nav: {
    tests: "Laboratory",
    clinics: "Clinics",
    insurance: "Insurance",
    questions: "Questions",
    contact: "Contact",
  },
  hours: {
    openUntil: "Open now until",
    closedOpens: "Closed. Opens",
    today: "today",
    tomorrow: "tomorrow",
    monday: "on Monday",
    openingTime: "at 7:30 AM",
    weekdayClose: "5:00 PM",
    saturdayClose: "2:00 PM",
  },
  results: "See my results",
  resultsHint: "Sign in and open your results",
  whatsapp: "WhatsApp",
  call: "Call us",
  location: "Find us",
  locationHint: "Al Kafaat, Al Nour Building",
  finder: {
    title: "Find your test",
    intro: "Type the test name from your doctor’s request.",
    placeholder: "Test name",
    commonTests: ["CBC", "Blood sugar", "Cholesterol", "Thyroid", "Pregnancy test", "Urine test"],
    loading: "Checking the lab’s full list…",
    nothingFound: "We couldn’t find that name. We may have the test under another name, so ask us on WhatsApp.",
    panel: "Panel",
    included: "Tests included:",
    showAll: "Show all",
    ask: "Don’t know the test name? Send us a photo of the request.",
    askMessage: "Hello, I have a question about the tests in this request.",
  },
  homeVisit: {
    title: "We come to your home",
    text: "We take the sample at your home, in any area. The visit is paid, and the price depends on the place.",
    button: "Ask for a home visit",
    message: "Hello, I would like a home visit to take a sample.",
  },
  steps: {
    title: "Three simple steps",
    photoAlt: "Al Saha reception: a staff member helps a visitor while two visitors wait",
    items: [
      { title: "Visit the lab", text: "Bring your doctor’s request if you have one." },
      { title: "We run the tests", text: "We take the sample and review the results." },
      { title: "Open your results", text: "Sign in from your phone." },
    ],
  },
  clinics: {
    title: "Al Saha clinics",
    intro: "In the same centre, next to the lab.",
    dental: "Dentistry and jaw surgery",
    dentalServices: "Braces, whitening, implants, crowns, root canal, fillings",
    dentalAlt: "Dental clinic chair and equipment",
    groups: [
      {
        title: "Specialist clinics",
        items: [
          "General health",
          "Children",
          "Internal medicine",
          "Skin",
          "Women’s health and surgery",
          "Eyes",
          "Ear, nose and throat",
          "Blood diseases",
        ],
      },
      { title: "Heart and hearing", items: ["Heart and artery tests", "Hearing tests and treatment"] },
      { title: "Beauty and laser", items: ["Beauty and skin care", "Laser hair removal"] },
    ],
    button: "Ask about an appointment",
    message: "Hello, I would like to ask about a clinic appointment.",
  },
  insurance: {
    title: "Insurance we accept",
    intro: "If yours isn’t listed, ask us.",
    groups: [
      {
        title: "Public bodies and funds",
        items: [
          "National Social Security Fund (NSSF)",
          "Civil Servants Cooperative",
          "Internal Security Forces",
          "Lebanese University Faculty Mutual Fund",
        ],
      },
      { title: "Insurance companies", items: ["Bankers Assurance", "NEXtCARE", "GlobeMed", "MedGulf", "SWAN", "MedNet", "Confidence"] },
    ],
  },
  questions: {
    title: "Common questions",
    items: [
      {
        question: "Do I need to fast before my test?",
        answer: "Some tests need fasting. Call us before your visit and we’ll tell you.",
      },
      {
        question: "Should I stop my medicines before the test?",
        answer: "Don’t stop any medicine without asking your doctor. Tell us what you take, because some medicines can affect a result.",
      },
      {
        question: "How do I collect a urine or stool sample?",
        answer: "Get the container from the lab. We’ll show you the right way to collect the sample.",
      },
      { question: "How do I see my results?", answer: "Press “See my results” and sign in to your account." },
    ],
  },
  contact: {
    title: "Visit us or call",
    addressLabel: "Address",
    address: "Al Kafaat, Hadi Nasrallah intersection, Al Nour Building, 1st floor",
    phoneLabel: "Phone",
    emailLabel: "Email",
    hoursLabel: "Opening hours",
    hours: [
      { day: "Monday to Friday", time: "7:30 AM – 5:00 PM" },
      { day: "Saturday", time: "7:30 AM – 2:00 PM" },
      { day: "Sunday", time: "Closed" },
    ],
    map: "Open in Google Maps",
  },
  signIn: "Sign in",
};

export const homeText = { ar, en };
