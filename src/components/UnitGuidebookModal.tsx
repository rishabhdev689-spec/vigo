"use client";

import React from "react";
import { X, BookOpen, Volume2, Lightbulb, Globe } from "lucide-react";
import { speakText } from "@/lib/native-speech";
import { sounds } from "@/lib/sound";
import { getLanguageMeta } from "@/lib/languages";

interface UnitGuidebookModalProps {
  unit: {
    unitNumber: number;
    title: string;
    description: string;
    color: string;
    languageCode?: string;
  };
  onClose: () => void;
}

interface GuidebookContent {
  keyPhrases: { term: string; translation: string; pronunciation: string }[];
  grammarTips: { rule: string; explanation: string; example: string }[];
  culturalTip: string;
}

/**
 * Guidebook content keyed by language then unit number.
 * Languages without a specific entry fall back to their own first-unit content
 * (never to Spanish) and then to a generic unit overview built from the unit
 * data passed in, so the modal always shows relevant material.
 */
const GUIDEBOOK_DATA: Record<string, Record<number, GuidebookContent>> = {
  es: {
    1: {
      keyPhrases: [
        { term: "¡Hola! ¿Cómo estás?", translation: "Hello! How are you?", pronunciation: "OH-lah, KOH-moh ehs-TAHS" },
        { term: "Buenos días", translation: "Good morning", pronunciation: "BWEH-nohs DEE-ahs" },
        { term: "Mucho gusto", translation: "Nice to meet you", pronunciation: "MOO-choh GOOS-toh" },
        { term: "Por favor y gracias", translation: "Please and thank you", pronunciation: "Pohr fah-VOHR ee GRAH-syahs" },
        { term: "Hasta luego", translation: "See you later", pronunciation: "AHS-tah LWEH-goh" },
      ],
      grammarTips: [
        {
          rule: "Subject Pronoun Dropping",
          explanation: "In Spanish, the verb ending usually shows who is doing the action. 'Yo hablo' is often just said as 'Hablo'.",
          example: "¿Cómo estás tú? → ¿Cómo estás?",
        },
        {
          rule: "Inverted Question & Exclamation Marks",
          explanation: "Written Spanish opens with upside-down marks (¿ and ¡) to prepare the speaker's vocal tone from the very start of the sentence.",
          example: "¿De dónde eres? / ¡Qué bueno!",
        },
      ],
      culturalTip:
        "In Spain and Latin America, greeting people when entering a cafe, store, or elevator with a friendly '¡Buenos días!' or '¡Buenas!' is standard courteous etiquette.",
    },
    2: {
      keyPhrases: [
        { term: "Un café con leche, por favor", translation: "A coffee with milk, please", pronunciation: "Oon kah-FEH kohn LEH-cheh" },
        { term: "¿Tiene usted té verde?", translation: "Do you have green tea?", pronunciation: "TYEH-neh oos-TEHD teh VEHR-deh" },
        { term: "La cuenta, por favor", translation: "The bill, please", pronunciation: "Lah KWEHN-tah, pohr fah-VOHR" },
        { term: "¿Puedo pagar con tarjeta?", translation: "Can I pay by credit card?", pronunciation: "PWEH-doh pah-GAHR kohn tahr-HEH-tah" },
      ],
      grammarTips: [
        {
          rule: "Polite Request: Quiero vs Me gustaría",
          explanation: "'Quiero' (I want) is direct and widely accepted in cafes with a polite tone and 'por favor'. You can also say 'Me gustaría' (I would like) or '¿Me pone...?'",
          example: "Quiero un café con leche, por favor.",
        },
        {
          rule: "Gender Agreement with Drinks & Foods",
          explanation: "Masculine nouns take 'un / el' (el café, el té, el cruasán). Feminine nouns take 'una / la' (la cuenta, la cerveza, la tostada).",
          example: "Un café (masc.) / Una limonada (fem.)",
        },
      ],
      culturalTip:
        "Tipping in Spain is modest: locals usually round up the change or leave 1-2 euros for great service, unlike North American 20% standards.",
    },
    3: {
      keyPhrases: [
        { term: "¿Dónde está la estación?", translation: "Where is the station?", pronunciation: "DOHN-deh ehs-TAH lah ehs-tah-SYOHN" },
        { term: "A la derecha / A la izquierda", translation: "To the right / To the left", pronunciation: "Ah lah deh-REH-chah / ees-KYEHR-dah" },
        { term: "Tengo una reserva de hotel", translation: "I have a hotel reservation", pronunciation: "TEHN-goh OO-nah reh-SEHR-vah" },
        { term: "¿A qué hora sale el tren?", translation: "What time does the train leave?", pronunciation: "Ah keh OH-rah SAH-leh" },
      ],
      grammarTips: [
        {
          rule: "Estar for Locations",
          explanation: "Always use ESTAR when talking about where places, buildings, and people are located in physical space.",
          example: "El museo ESTÁ cerca del parque.",
        },
      ],
      culturalTip:
        "If you get lost, approaching anyone with 'Disculpe, ¿me puede ayudar?' is warmly welcomed, and locals will often walk you right to your destination!",
    },
  },
  en: {
    1: {
      keyPhrases: [
        { term: "Hello! How are you?", translation: "A friendly greeting", pronunciation: "heh-LOH, how ar yoo" },
        { term: "My name is Alex.", translation: "Introducing yourself", pronunciation: "my naym iz A-leks" },
        { term: "Nice to meet you.", translation: "First-time introduction", pronunciation: "nys too MEET yoo" },
        { term: "Thank you very much.", translation: "Saying thanks", pronunciation: "thaynk yoo VEH-ree much" },
        { term: "See you later!", translation: "Saying goodbye", pronunciation: "see yoo LAY-ter" },
      ],
      grammarTips: [
        {
          rule: "Questions with 'to be'",
          explanation: "Put the verb before the subject to make a question: 'You are' becomes 'Are you?'.",
          example: "Are you from here? / How are you?",
        },
        {
          rule: "a / an / the",
          explanation: "Use 'a/an' for something new or non-specific and 'the' when your listener knows which one.",
          example: "I saw a dog. The dog was brown.",
        },
      ],
      culturalTip:
        "In the UK, people say 'the bill' and 'lift'; in the US, 'the check' and 'elevator'. Both are understood everywhere, but matching your listener sounds natural.",
    },
    2: {
      keyPhrases: [
        { term: "Could I have a coffee, please?", translation: "Polite ordering", pronunciation: "kood eye hav uh KAW-fee" },
        { term: "I'll pay by card.", translation: "Paying", pronunciation: "eyel pay by kard" },
        { term: "The bill, please.", translation: "Asking for the bill", pronunciation: "thuh bill, pleez" },
        { term: "A flat white, please.", translation: "Espresso with steamed milk (UK)", pronunciation: "uh flat WYT, pleez" },
      ],
      grammarTips: [
        {
          rule: "Polite requests with 'could'",
          explanation: "'Could I have…?' and 'Could you…?' sound softer than 'I want…' or 'Give me…'.",
          example: "Could I have a green tea, please?",
        },
        {
          rule: "Payment prepositions",
          explanation: "Use 'by' for payment methods: by card, by cash, by cheque.",
          example: "I'll pay by card. / Can I pay in cash?",
        },
      ],
      culturalTip:
        "Tipping in the UK is usually 10% in sit-down restaurants; in cafés, rounding up or leaving a pound or two is common.",
    },
    3: {
      keyPhrases: [
        { term: "What time is it?", translation: "Asking for the time", pronunciation: "wot TYM iz it" },
        { term: "It's half past eight.", translation: "8:30", pronunciation: "its hahf pahst AYT" },
        { term: "I get up at seven o'clock.", translation: "Daily routine", pronunciation: "ay get UP at SEV-en uh-KLOK" },
        { term: "I have breakfast at eight.", translation: "Morning meal", pronunciation: "ay hav BREK-fust at AYT" },
        { term: "In the evening / at night", translation: "Time prepositions", pronunciation: "in thee EEV-ning / at NYT" },
      ],
      grammarTips: [
        {
          rule: "at / on / in for time",
          explanation: "Use 'at' for clock times and 'at night', 'on' for days and dates, 'in' for months, years and parts of the day (in the morning).",
          example: "I get up at seven. → I go to work on Monday. → It rains in April.",
        },
        {
          rule: "Questions with 'What time…?'",
          explanation: "Put 'What time' + verb + subject: 'What time is it?', 'What time does breakfast start?'",
          example: "What time is breakfast? / It's at eight o'clock.",
        },
      ],
      culturalTip:
        "The UK switches between the 12-hour clock in speech ('half past seven') and the 24-hour clock on timetables and train tickets (07:30, 19:30).",
    },
    4: {
      keyPhrases: [
        { term: "Excuse me, where is the station?", translation: "Stopping someone to ask", pronunciation: "ik-SKYOOZ mee, wair iz thuh STAY-shun" },
        { term: "Go straight on.", translation: "Keep walking forward", pronunciation: "goh strayt ON" },
        { term: "Take the second right.", translation: "Turn right at the second street", pronunciation: "tayk thuh SEK-und RYT" },
        { term: "I have a reservation for two nights.", translation: "Hotel check-in", pronunciation: "ay hav uh rez-er-VAY-shun for too NYTS" },
        { term: "Could you call a taxi for me?", translation: "Polite request", pronunciation: "kood yoo kawl uh TAK-see for MEE" },
      ],
      grammarTips: [
        {
          rule: "by + transport",
          explanation: "Use 'by' with no article for transport: by bus, by train, by underground, by car — but 'on foot'.",
          example: "I go to the centre by underground. / I go on foot.",
        },
        {
          rule: "Polite requests with 'Could you…?'",
          explanation: "'Could you…' is more polite than 'Can you…' and is the normal choice with strangers and hotel staff.",
          example: "Could you call a taxi for me, please? / Could you give me a wake-up call at seven?",
        },
      ],
      culturalTip:
        "British English says 'the underground' (or 'the Tube' in London) and 'the city centre'; American English says 'the subway' and 'downtown'.",
    },

  },
  fr: {
    1: {
      keyPhrases: [
        { term: "Bonjour ! Comment ça va ?", translation: "Hello! How are you?", pronunciation: "bon-ZHOOR, koh-mahn sah-VAH" },
        { term: "Je m'appelle Alex.", translation: "My name is Alex.", pronunciation: "zhuh mah-PEL A-leks" },
        { term: "Enchanté !", translation: "Nice to meet you!", pronunciation: "ahn-shahn-TAY" },
        { term: "Merci beaucoup", translation: "Thank you very much", pronunciation: "mehr-SEE boh-KOO" },
        { term: "Au revoir !", translation: "Goodbye!", pronunciation: "oh ruh-VWAHR" },
      ],
      grammarTips: [
        {
          rule: "Tu vs Vous",
          explanation: "'Tu' is informal (friends, family, children); 'vous' is formal or plural. With strangers, always start with 'vous'.",
          example: "Comment ça va ? (tu) / Comment allez-vous ? (vous)",
        },
        {
          rule: "Silent final consonants",
          explanation: "Most final consonants are silent in French: 'vous' sounds like 'voo', 'beaucoup' like 'boh-KOO'.",
          example: "Paris → pah-REE (silent s)",
        },
      ],
      culturalTip:
        "In France, a polite 'Bonjour !' when entering a shop, café or bakery is essential — skipping it can seem rude.",
    },
    2: {
      keyPhrases: [
        { term: "Un café, s'il vous plaît", translation: "A coffee, please", pronunciation: "uhn kah-FEH, seel voo PLEH" },
        { term: "Je voudrais un croissant", translation: "I would like a croissant", pronunciation: "zhuh voo-DREH uhn kwa-SAHN" },
        { term: "L'addition, s'il vous plaît", translation: "The bill, please", pronunciation: "lah-dee-SYOHN, seel voo PLEH" },
        { term: "Je paie par carte", translation: "I'll pay by card", pronunciation: "zhuh peh par kart" },
      ],
      grammarTips: [
        {
          rule: "Polite ordering with 'Je voudrais'",
          explanation: "'Je voudrais…' (I would like) is the polite way to order; 'Je veux…' (I want) sounds abrupt.",
          example: "Je voudrais un café au lait, s'il vous plaît.",
        },
        {
          rule: "Un / une",
          explanation: "Masculine nouns take 'un' (un café, un croissant); feminine nouns take 'une' (une baguette, une limonade).",
          example: "un café / une tartine",
        },
      ],
      culturalTip:
        "In Parisian cafés, the price of a coffee can depend on where you sit — at the bar it's cheapest, at a terrace table it's most expensive.",
    },
  },
  ja: {
    1: {
      keyPhrases: [
        { term: "こんにちは", translation: "Hello (daytime)", pronunciation: "kon-nee-chee-WAH" },
        { term: "お元気ですか？", translation: "How are you?", pronunciation: "oh-gen-kee dess-KAH" },
        { term: "はじめまして", translation: "Nice to meet you (first time)", pronunciation: "hah-jee-meh-MASH-teh" },
        { term: "ありがとうございます", translation: "Thank you very much", pronunciation: "ah-ree-GAH-toh go-zai-MAHS" },
        { term: "すみません", translation: "Excuse me / Sorry", pronunciation: "soo-mee-mah-SEN" },
      ],
      grammarTips: [
        {
          rule: "Politeness: です / ます",
          explanation: "Adding です (desu) or ます (masu) at the end of a sentence makes it polite — the default for strangers and shop staff.",
          example: "元気です (I'm fine) / 行きます (I go)",
        },
        {
          rule: "Particles は and を",
          explanation: "'は' (read 'wa') marks the topic and 'を' marks the object: '私はコーヒーを飲みます' (I drink coffee).",
          example: "私は学生です (I am a student)",
        },
      ],
      culturalTip:
        "A slight bow while greeting or thanking someone is standard in Japan; 'すみません' (sumimasen) is used to call a waiter, apologise, or say excuse me.",
    },
  },
  de: {
    1: {
      keyPhrases: [
        { term: "Guten Tag! Wie geht es Ihnen?", translation: "Hello! How are you? (formal)", pronunciation: "GOO-ten tahg, vee GAYT es EE-nen" },
        { term: "Ich heiße Alex.", translation: "My name is Alex.", pronunciation: "ikh HY-suh A-leks" },
        { term: "Freut mich!", translation: "Nice to meet you!", pronunciation: "froyt mikh" },
        { term: "Bitte schön / Danke schön", translation: "You're welcome / Thank you", pronunciation: "BIT-tuh shurn / DAHN-kuh shurn" },
        { term: "Auf Wiedersehen!", translation: "Goodbye!", pronunciation: "owf VEE-der-zay-en" },
      ],
      grammarTips: [
        {
          rule: "Nouns are always capitalised",
          explanation: "Every German noun starts with a capital letter, no matter where it appears in the sentence.",
          example: "Der Hund schläft. (The dog is sleeping.)",
        },
        {
          rule: "Sie vs du",
          explanation: "'Sie' (always capitalised) is formal; 'du' is for friends, family and children.",
          example: "Wie heißen Sie? / Wie heißt du?",
        },
      ],
      culturalTip:
        "In Germany, people usually shake hands when greeting and addressing someone by name; arriving on time is considered a sign of respect.",
    },
  },
  it: {
    1: {
      keyPhrases: [
        { term: "Ciao! Come stai?", translation: "Hi! How are you?", pronunciation: "chow, KOH-meh sty" },
        { term: "Mi chiamo Alex.", translation: "My name is Alex.", pronunciation: "mee KYAH-moh A-leks" },
        { term: "Piacere!", translation: "Nice to meet you!", pronunciation: "pyah-CHEH-reh" },
        { term: "Grazie mille", translation: "Thanks a lot", pronunciation: "GRAH-tsyeh MEEL-leh" },
        { term: "Arrivederci!", translation: "Goodbye!", pronunciation: "ah-ree-veh-DER-chee" },
      ],
      grammarTips: [
        {
          rule: "Tu vs Lei",
          explanation: "'Tu' is informal; 'Lei' is the formal 'you' used with strangers, elders and shop staff.",
          example: "Come stai? (tu) / Come sta? (Lei)",
        },
        {
          rule: "Verb endings show the subject",
          explanation: "Italian verbs end differently for each person, so subject pronouns are often dropped: 'parlo' = I speak.",
          example: "Parlo italiano. (I speak Italian.)",
        },
      ],
      culturalTip:
        "In Italy, greeting people with 'Buongiorno' on entering a shop or café is polite, and a 'caffè' is an espresso unless you say otherwise.",
    },
  },
  pt: {
    1: {
      keyPhrases: [
        { term: "Olá! Como você está?", translation: "Hello! How are you?", pronunciation: "oh-LAH, KOH-moo voh-SEH ehs-TAH" },
        { term: "Meu nome é Alex.", translation: "My name is Alex.", pronunciation: "meh-oo NOH-mee eh A-leks" },
        { term: "Prazer em conhecê-lo!", translation: "Nice to meet you!", pronunciation: "prah-ZEHR ehn koh-neh-SEH-loo" },
        { term: "Muito obrigado", translation: "Thank you very much (said by a man)", pronunciation: "MOO-ee-too oh-bree-GAH-doo" },
        { term: "Até logo!", translation: "See you later!", pronunciation: "ah-TEH LOH-goo" },
      ],
      grammarTips: [
        {
          rule: "Obrigado / Obrigada",
          explanation: "Men say 'obrigado'; women say 'obrigada' — the adjective agrees with the speaker, not the listener.",
          example: "Muito obrigado! / Muito obrigada!",
        },
        {
          rule: "Você and the third person",
          explanation: "'Você' (you) takes third-person verb forms: 'você está' (you are), 'você tem' (you have).",
          example: "Você está bem? / Você tem café?",
        },
      ],
      culturalTip:
        "Brazilians greet with a handshake or a friendly hug and use 'você' almost everywhere; in Portugal, people often use 'tu' informally.",
    },
    2: {
      keyPhrases: [
        { term: "Um café com leite, por favor", translation: "A coffee with milk, please", pronunciation: "oom kah-FEH kohn LAY-chee" },
        { term: "Quero um pão de queijo", translation: "I want a cheese bread", pronunciation: "KEH-roo oom pown jee KAY-zhoo" },
        { term: "A conta, por favor", translation: "The bill, please", pronunciation: "ah KOHN-tah, pohr fah-VOHR" },
        { term: "Posso pagar com cartão?", translation: "Can I pay by card?", pronunciation: "POH-soo pah-GAHR kohn kar-TOWN" },
      ],
      grammarTips: [
        {
          rule: "Polite requests with 'por favor'",
          explanation: "Add 'por favor' at the end of any request to make it polite; 'pode trazer…?' (can you bring…?) is also very common.",
          example: "Pode trazer a conta, por favor?",
        },
        {
          rule: "Gendered articles",
          explanation: "Nouns ending in -o are usually masculine (o café, o pão) and nouns ending in -a usually feminine (a conta, a água).",
          example: "o café / a conta",
        },
      ],
      culturalTip:
        "In Brazil, a 'cafezinho' is offered to guests as a sign of hospitality — it is small, strong and sweet.",
    },
  },
  zh: {
    1: {
      keyPhrases: [
        { term: "你好", translation: "Hello", pronunciation: "nee HOW" },
        { term: "你好吗？", translation: "How are you?", pronunciation: "nee HOW mah" },
        { term: "我叫 Alex。", translation: "My name is Alex.", pronunciation: "waw JEE-ow Alex" },
        { term: "谢谢你", translation: "Thank you", pronunciation: "shyeh shyeh nee" },
        { term: "再见", translation: "Goodbye", pronunciation: "dzai jyen" },
      ],
      grammarTips: [
        {
          rule: "Four tones",
          explanation: "Mandarin is tonal: mā (mother), má (hemp), mǎ (horse), mà (scold). Each tone changes the meaning of a syllable.",
          example: "妈妈 māma (mum) vs 马 mǎ (horse)",
        },
        {
          rule: "Measure words",
          explanation: "Between a number and a noun you need a measure word: 一杯咖啡 (one cup of coffee), 一个人 (one person).",
          example: "一本书 (one book) / 一个人 (one person)",
        },
      ],
      culturalTip:
        "Chinese people often greet friends with '你吃了吗？' (Have you eaten?) — it's a friendly hello, not an invitation to dinner.",
    },
    2: {
      keyPhrases: [
        { term: "我要一杯咖啡", translation: "I want a cup of coffee", pronunciation: "waw yow yee bay kah fay" },
        { term: "请给我绿茶", translation: "Please give me green tea", pronunciation: "ching gay waw lü chah" },
        { term: "买单，谢谢", translation: "The bill, please", pronunciation: "my dahn, shyeh shyeh" },
        { term: "可以刷卡吗？", translation: "Can I pay by card?", pronunciation: "kuh-ee shwah kah mah" },
      ],
      grammarTips: [
        {
          rule: "Requests with 请",
          explanation: "Putting 请 (qǐng, 'please') before the verb makes any request polite: 请给我… (please give me…).",
          example: "请给我一杯茶。",
        },
        {
          rule: "是 and 要",
          explanation: "'是' (shì) means 'to be'; '要' (yào) means 'to want'. When ordering, use 我要… (I'd like…).",
          example: "我是学生 (I am a student) / 我要咖啡 (I'd like coffee)",
        },
      ],
      culturalTip:
        "In China, tea is often refilled by the host rather than yourself, and tapping two fingers on the table is a silent way to say thank you while tea is poured.",
    },
  },
  ko: {
    1: {
      keyPhrases: [
        { term: "안녕하세요", translation: "Hello", pronunciation: "ahn-nyong-ha-SEH-yo" },
        { term: "잘 지내요?", translation: "How are you?", pronunciation: "jahl JEE-neh-yo" },
        { term: "제 이름은 Alex입니다", translation: "My name is Alex.", pronunciation: "cheh EE-reum-eun Alex im-NEE-dah" },
        { term: "감사합니다", translation: "Thank you", pronunciation: "kahm-sah HAHM-nee-dah" },
        { term: "안녕히 가세요", translation: "Goodbye", pronunciation: "ahn-nyong-hee gah-SEH-yo" },
      ],
      grammarTips: [
        {
          rule: "요 endings = polite",
          explanation: "Adding '요' (yo) to a verb makes the sentence polite: 가요 (go), 있어요 (have), 먹어요 (eat).",
          example: "감사해요 / 감사합니다",
        },
        {
          rule: "은/는 vs 이/가",
          explanation: "'은/는' marks the topic (what we're talking about); '이/가' marks the subject (who does the action).",
          example: "저는 학생이에요 (As for me, I am a student)",
        },
      ],
      culturalTip:
        "In Korea, bowing slightly when greeting or thanking someone is common, and using two hands to give or receive something shows respect.",
    },
    2: {
      keyPhrases: [
        { term: "커피 한 잔 주세요", translation: "One cup of coffee, please", pronunciation: "KUH-pee hahn jahn JOO-seh-yo" },
        { term: "녹차 있어요?", translation: "Do you have green tea?", pronunciation: "nok-chah ee-SSuh-yo" },
        { term: "계산해 주세요", translation: "The bill, please", pronunciation: "kyeh-SAHN-heh JOO-seh-yo" },
        { term: "카드로 할게요", translation: "I'll pay by card", pronunciation: "kah-deu-ro hahl-GEH-yo" },
      ],
      grammarTips: [
        {
          rule: "Measure word 잔",
          explanation: "For drinks, Korean uses the measure word 잔 (jan): 커피 한 잔 (one cup of coffee).",
          example: "물 한 잔 (a glass of water)",
        },
        {
          rule: "주세요 = please give me",
          explanation: "Put 名 + 주세요 to ask for something politely: 커피 주세요 (coffee, please).",
          example: "메뉴 주세요 (the menu, please)",
        },
      ],
      culturalTip:
        "In Korean cafés, the word '아이스' (aiseu, iced) is an English loanword — asking for '아이스 아메리카노' is perfectly normal.",
    },
  },
};

function genericGuidebook(unit: UnitGuidebookModalProps["unit"]): GuidebookContent {
  return {
    keyPhrases: [],
    grammarTips: [],
    culturalTip: `This unit ("${unit.title}") introduces ${unit.description.toLowerCase()} Complete the lessons on the path to see the new phrases and rules in action.`,
  };
}

export function UnitGuidebookModal({ unit, onClose }: UnitGuidebookModalProps) {
  const languageCode = unit.languageCode || "es";
  const languageMeta = getLanguageMeta(languageCode);
  const languageBook = GUIDEBOOK_DATA[languageCode];
  const content: GuidebookContent =
    languageBook?.[unit.unitNumber] ??
    languageBook?.[1] ??
    (() => {
      const base = genericGuidebook(unit);
      return base;
    })();

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl border-2 border-slate-200 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs border-b-2 border-slate-100 p-6 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {languageMeta.flag} {languageMeta.name} · Unit {unit.unitNumber} Guidebook
              </div>
              <h2 className="text-xl font-black text-slate-800">{unit.title}</h2>
            </div>
          </div>
          <button
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="p-2 rounded-2xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {content.keyPhrases.length > 0 && (
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-emerald-500" />
                Essential Spoken Phrases
              </h3>
              <div className="space-y-2">
                {content.keyPhrases.map((phrase, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between transition"
                  >
                    <div>
                      <div className="font-extrabold text-slate-800 text-base">
                        {phrase.term}
                      </div>
                      <div className="text-xs text-slate-500 font-medium">
                        {phrase.translation} •{" "}
                        <span className="text-slate-400 italic">{phrase.pronunciation}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(phrase.term, languageMeta.speechCode);
                      }}
                      className="p-2.5 rounded-xl bg-white text-emerald-600 hover:bg-emerald-50 border border-slate-200 shadow-2xs hover:scale-105 transition"
                      title="Listen pronunciation"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {content.grammarTips.length > 0 && (
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                Key Grammar Insights
              </h3>
              <div className="space-y-3">
                {content.grammarTips.map((tip, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
                    <div className="font-black text-amber-900 text-sm mb-1">{tip.rule}</div>
                    <p className="text-xs text-slate-700 leading-relaxed mb-2">
                      {tip.explanation}
                    </p>
                    <div className="px-3 py-1.5 rounded-xl bg-white/90 border border-amber-200 text-xs font-mono text-amber-800">
                      💡 {tip.example}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cultural Tip */}
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 flex items-start gap-3">
            <Globe className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sky-900 text-xs uppercase tracking-wider mb-1">
                Cultural Context
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {content.culturalTip}
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t-2 border-slate-100 flex justify-end">
          <button
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="duo-btn-green px-6 py-2.5 rounded-2xl font-black text-sm uppercase tracking-wider"
          >
            Got it, Let&apos;s Learn!
          </button>
        </div>
      </div>
    </div>
  );
}
