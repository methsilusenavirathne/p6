import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.question.count();
  if (existing > 0) {
    console.log(
      `Database already has ${existing} questions. Skipping duplicate seed.`
    );
    return;
  }

  console.log("Seeding Sri Lankan G.C.E. A/L Physics questions...");

  const q1 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "මිනුම්",
      difficulty: "STANDARD",
      bodyText:
        "පීඩනය ($P$) සහ පරිමාව ($V$) අතර ගුණිතය වන $PV$ හි මාන සමාන වන්නේ පහත කුමන භෞතික රාශියේ මානවලටද?",
      optionsJson: [
        { index: 1, text: "බලය" },
        { index: 2, text: "ක්ෂමතාව" },
        { index: 3, text: "කාර්යය" },
        { index: 4, text: "ගම්‍යතාව" },
        { index: 5, text: "ආවේගය" },
      ],
      optionColumns: 2,
      answerKey: "3",
      explanation:
        "$[PV] = [\\text{ML}^{-1}\\text{T}^{-2}][\\text{L}^3] = \\text{ML}^2\\text{T}^{-2}$ වේ. මෙය කාර්යය හෝ ශක්තියෙහි මාන වේ.",
      diagramsJson: [],
    },
  });

  const q2 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "බලය හා චලිත නියම",
      difficulty: "HARD",
      bodyText:
        "ස්කන්ධය $2\\text{ kg}$ වන වස්තුවක් මත $10\\text{ N}$ තිරස් බලයක් සුමට තිරස් තලයක් මත යෙදූ විට එහි ත්වරණය කොපමණද?",
      optionsJson: [
        { index: 1, text: "$2\\text{ m s}^{-2}$" },
        { index: 2, text: "$5\\text{ m s}^{-2}$" },
        { index: 3, text: "$10\\text{ m s}^{-2}$" },
        { index: 4, text: "$20\\text{ m s}^{-2}$" },
        { index: 5, text: "$0.2\\text{ m s}^{-2}$" },
      ],
      optionColumns: 5,
      answerKey: "2",
      explanation:
        "නිව්ටන්ගේ දෙවන නියමය වන $F = ma$ සමීකරණයට අනුව, $$a = \\frac{F}{m} = \\frac{10}{2} = 5\\text{ m s}^{-2}$$ වේ.",
      diagramsJson: [],
    },
  });

  const q3 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "යාන්ත්‍ර විද්‍යාව - චලිතය",
      difficulty: "STANDARD",
      bodyText:
        "නිසලතාවයේ සිට $4\\text{ m s}^{-2}$ ඒකාකාර ත්වරණයකින් සරල රේඛීයව චලනය වන වස්තුවක් පළමු තත්පර $5$ තුළ ගමන් කරන දුර කොපමණද?",
      optionsJson: [
        { index: 1, text: "$20\\text{ m}$" },
        { index: 2, text: "$40\\text{ m}$" },
        { index: 3, text: "$50\\text{ m}$" },
        { index: 4, text: "$100\\text{ m}$" },
        { index: 5, text: "$200\\text{ m}$" },
      ],
      optionColumns: 2,
      answerKey: "3",
      explanation:
        "$s = ut + \\frac{1}{2}at^2$ අනුව $u = 0$ බැවින්, $s = \\frac{1}{2} \\times 4 \\times 5^2 = 50\\text{ m}$ වේ.",
      diagramsJson: [],
    },
  });

  const q4 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "විද්‍යුත් ක්ෂේත්‍ර",
      difficulty: "VERY_HARD",
      bodyText:
        "රික්තයක $r$ දුරකින් තබා ඇති $+q$ සහ $-2q$ ලක්ෂ්‍යීය ආරෝපණ දෙකක් අතර කූලෝම් ආකර්ෂණ බලය $F$ වේ. ආරෝපණ දෙක අතර දුර $2r$ දක්වා වැඩි කර $+q$ ආරෝපණය $+2q$ දක්වා දෙගුණ කළහොත් නව ආකර්ෂණ බලය කොපමණද?",
      optionsJson: [
        { index: 1, text: "$\\frac{F}{4}$" },
        { index: 2, text: "$\\frac{F}{2}$" },
        { index: 3, text: "$F$" },
        { index: 4, text: "$2F$" },
        { index: 5, text: "$4F$" },
      ],
      optionColumns: 5,
      answerKey: "2",
      explanation:
        "කූලෝම් නියමය අනුව $F = \\frac{1}{4\\pi\\varepsilon_0}\\frac{q(2q)}{r^2}$. නව බලය $F' = \\frac{1}{4\\pi\\varepsilon_0}\\frac{(2q)(2q)}{(2r)^2} = \\frac{1}{2}F$ වේ.",
      diagramsJson: [],
    },
  });

  const q5 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "ධාරා විද්‍යුතය",
      difficulty: "HARD",
      bodyText:
        "$6\\,\\Omega$ සහ $3\\,\\Omega$ ප්‍රතිරෝධක දෙකක් සමාන්තරගතව සම්බන්ධ කර $12\\text{ V}$ ක නොසැලකිය හැකි අභ්‍යන්තර ප්‍රතිරෝධයක් ඇති කෝෂයකට සවි කර ඇත. පරිපථය හරහා ගලන මුළු ධාරාව කොපමණද?",
      optionsJson: [
        { index: 1, text: "$1.33\\text{ A}$" },
        { index: 2, text: "$2\\text{ A}$" },
        { index: 3, text: "$4\\text{ A}$" },
        { index: 4, text: "$6\\text{ A}$" },
        { index: 5, text: "$9\\text{ A}$" },
      ],
      optionColumns: 5,
      answerKey: "4",
      explanation:
        "සමක ප්‍රතිරෝධය $R_{\\text{eq}} = \\frac{6 \\times 3}{6 + 3} = 2\\,\\Omega$. එබැවින් $I = \\frac{V}{R_{\\text{eq}}} = \\frac{12}{2} = 6\\text{ A}$ වේ.",
      diagramsJson: [],
    },
  });

  const q6 = await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "දෝලන හා තරංග",
      difficulty: "STANDARD",
      bodyText:
        "සංඛ්‍යාතය $500\\text{ Hz}$ වන ධ්වනි තරංගයක් වාතය තුළ $340\\text{ m s}^{-1}$ වේගයෙන් ගමන් කරයි. එම තරංගයේ තරංග ආයාමය කොපමණද?",
      optionsJson: [
        { index: 1, text: "$0.34\\text{ m}$" },
        { index: 2, text: "$0.68\\text{ m}$" },
        { index: 3, text: "$1.47\\text{ m}$" },
        { index: 4, text: "$1.70\\text{ m}$" },
        { index: 5, text: "$6.80\\text{ m}$" },
      ],
      optionColumns: 2,
      answerKey: "2",
      explanation: null,
      diagramsJson: [],
    },
  });

  await prisma.question.create({
    data: {
      type: "MCQ",
      topic: "ආලෝකය හා ප්‍රකාශ විද්‍යාව",
      difficulty: "VERY_HARD",
      bodyText:
        "නාභීය දුර $20\\text{ cm}$ වන උත්තල කාචයක් ඉදිරියෙන් $30\\text{ cm}$ දුරින් තබා ඇති වස්තුවක තාත්වික ප්‍රතිබිම්බය සෑදෙන දුර කොපමණද?",
      optionsJson: [
        { index: 1, text: "$12\\text{ cm}$" },
        { index: 2, text: "$30\\text{ cm}$" },
        { index: 3, text: "$40\\text{ cm}$" },
        { index: 4, text: "$60\\text{ cm}$" },
        { index: 5, text: "$120\\text{ cm}$" },
      ],
      optionColumns: 5,
      answerKey: "4",
      explanation:
        "කාච සමීකරණය $\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ (නව කාටීසීය ලකුණු සම්මුතිය අනුව $u = -30\\text{ cm}, f = +20\\text{ cm}$) මගින් $\\frac{1}{v} = \\frac{1}{20} - \\frac{1}{30} = \\frac{1}{60} \\Rightarrow v = +60\\text{ cm}$.",
      diagramsJson: [],
    },
  });

  await prisma.question.create({
    data: {
      type: "STRUCTURED_ESSAY",
      topic: "තාපය",
      difficulty: "STANDARD",
      bodyText:
        "(a) විශිෂ්ට තාප ධාරිතාව ($c$) යන්න අර්ථ දක්වා එහි SI ඒකකය ලියන්න.\n(b) ස්කන්ධය $0.5\\text{ kg}$ වන තඹ බඳුනක $25^\\circ\\text{C}$ උෂ්ණත්වයේ පවතින ජලය $1.0\\text{ kg}$ අඩංගු වේ. මෙම පද්ධතියේ උෂ්ණත්වය $75^\\circ\\text{C}$ දක්වා ඉහළ නැංවීමට අවශ්‍ය මුළු තාප ප්‍රමාණය ගණනය කරන්න.\n(තඹ සඳහා $c_{\\text{Cu}} = 400\\text{ J kg}^{-1}\\text{ K}^{-1}$, ජලය සඳහා $c_{\\text{w}} = 4200\\text{ J kg}^{-1}\\text{ K}^{-1}$)",
      optionsJson: undefined,
      optionColumns: 1,
      answerKey:
        "(a) ඒකක ස්කන්ධයක උෂ්ණත්වය $1\\text{ K}$ කින් ඉහළ නැංවීමට අවශ්‍ය තාප ප්‍රමාණයයි. SI ඒකකය: $\\text{J kg}^{-1}\\text{ K}^{-1}$.\n(b) $Q = (m_{\\text{Cu}}c_{\\text{Cu}} + m_{\\text{w}}c_{\\text{w}})\\Delta\\theta = (200 + 4200) \\times 50 = 2.2 \\times 10^5\\text{ J}$ ($220\\text{ kJ}$)",
      explanation:
        "තඹ බඳුනේ තාප ධාරිතාව $C_{\\text{Cu}} = 0.5 \\times 400 = 200\\text{ J K}^{-1}$. ජලයේ තාප ධාරිතාව $C_{\\text{w}} = 1.0 \\times 4200 = 4200\\text{ J K}^{-1}$. $\\Delta\\theta = 75 - 25 = 50\\text{ K}$.",
      diagramsJson: [],
    },
  });

  await prisma.question.create({
    data: {
      type: "ESSAY",
      topic: "කාර්යය, ශක්තිය හා ක්ෂමතාව",
      difficulty: "HARD",
      bodyText:
        "තිරසට $30^\\circ$ කෝණයකින් ආනත රළු ආනත තලයක් දිගේ පහළ සිට ඉහළට ස්කන්ධය $4\\text{ kg}$ වන කුට්ටියක් $10\\text{ m s}^{-1}$ ආරම්භක ප්‍රවේගයකින් ප්‍රක්ෂේපණය කරනු ලැබේ. කුට්ටිය සහ තලය අතර ගතික ඝර්ෂණ සංගුණකය $\\mu = 0.25$ වේ.\n(i) කුට්ටිය මත ක්‍රියා කරන සියලුම බල දක්වන නිදහස් වස්තු සටහනක් අඳින්න.\n(ii) කුට්ටිය ඉහළට ගමන් කරන විට එහි මන්දනය ගණනය කරන්න.\n(iii) කුට්ටිය ක්ෂණිකව නිසල වීමට පෙර තලය දිගේ ගමන් කරන උපරිම දුර සොයන්න. ($g = 10\\text{ m s}^{-2}$, $\\sqrt{3} \\approx 1.73$)",
      optionsJson: undefined,
      optionColumns: 1,
      answerKey:
        "(ii) $a = g(\\sin 30^\\circ + \\mu\\cos 30^\\circ) \\approx 7.16\\text{ m s}^{-2}$\n(iii) $s = \\frac{u^2}{2a} = \\frac{100}{2 \\times 7.16} \\approx 6.98\\text{ m}$",
      explanation:
        "අභිලම්බ ප්‍රතික්‍රියාව $R = mg\\cos 30^\\circ$, ඝර්ෂණ බලය $f = \\mu R$. $F_{\\text{net}} = mg\\sin 30^\\circ + \\mu mg\\cos 30^\\circ = ma$.",
      diagramsJson: [],
    },
  });

  // Create one sample paper using 6 MCQs so Usage Tracking badges show immediately
  await prisma.paper.create({
    data: {
      title: "2027 Paper 01 — යාන්ත්‍ර විද්‍යාව හා භෞතික විද්‍යාව MCQ",
      batch: "2027",
      paperType: "MCQ",
      headerConfigJson: {
        instituteName: "භෞතික විද්‍යා අධ්‍යයන ආයතනය",
        teacherName: "G.C.E. A/L භෞතික විද්‍යාව (2027 Theory)",
        subtitle: "අ.පො.ස. (උසස් පෙළ) පුහුණු බහුවරණ ප්‍රශ්න පත්‍රය — I කොටස",
        batch: "2027",
        paperNumber: "Paper 01",
        duration: "පැය 01",
        date: "2026-11-27",
        instructions:
          "සෑම ප්‍රශ්නයකටම වඩාත්ම නිවැරදි පිළිතුර තෝරන්න. අවශ්‍ය තැන්හි $g = 10\\text{ m s}^{-2}$ ලෙස භාවිතා කරන්න.",
      },
      layoutConfigJson: {
        spacing: "normal",
        fontFamily: "abhaya",
        fontSizePt: 10.5,
        columnCount: 1,
        shuffleOptions: false,
      },
      questions: {
        create: [q1, q2, q3, q4, q5, q6].map((q, idx) => ({
          questionId: q.id,
          orderIndex: idx + 1,
          manualBreakBefore: "NONE",
        })),
      },
    },
  });

  console.log("Seed completed: 9 questions + 1 sample paper created.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
