import { checkTypedAnswer } from "./answer";
import { LANGUAGE_META, isLanguageCode, type LanguageCode } from "./languages";

export interface AIResponse {
  reply: string;
  translation?: string;
  correction?: string;
  grammarTip?: string;
  suggestedReplies?: string[];
  audioText: string;
  scenario: string;
}

export interface ExerciseExplanation {
  verdict: "correct" | "incorrect" | "close";
  summary: string;
  rule: string;
  breakdown: { word: string; meaning: string }[];
  culturalNote?: string;
  encouragement: string;
}

export type { LanguageCode };

interface ScenarioEntry {
  trigger: RegExp;
  reply: string;
  translation: string;
  tip?: string;
}

interface ScenarioKnowledge {
  greetings: string[];
  responses: ScenarioEntry[];
  defaults: string[];
  suggested: string[];
}

type LanguageKnowledge = Record<string, ScenarioKnowledge>;

const LANGUAGE_NAMES: Record<string, string> = Object.fromEntries(
  Object.values(LANGUAGE_META).map((meta) => [meta.code, meta.label])
);

const LANGUAGE_ALIASES: Record<string, string> = {
  "en-gb": "en",
  "en-us": "en",
  "es-es": "es",
  "es-mx": "es",
  "fr-fr": "fr",
  "ja-jp": "ja",
  "de-de": "de",
  "it-it": "it",
  "pt-br": "pt",
  "pt-pt": "pt",
  "zh-cn": "zh",
  "zh-tw": "zh",
  "zh-hans": "zh",
  "zh-hant": "zh",
  "ko-kr": "ko",
  english: "en",
  spanish: "es",
  french: "fr",
  japanese: "ja",
  german: "de",
  italian: "it",
  portuguese: "pt",
  chinese: "zh",
  mandarin: "zh",
  korean: "ko",
};

/** Normalise a language code ("es-ES", "Spanish", "es") to a supported code. */
export function normalizeLanguageCode(code: string | null | undefined): LanguageCode {
  const raw = (code ?? "").trim().toLowerCase();
  const direct = raw.slice(0, 2);
  if (isLanguageCode(direct)) {
    return direct;
  }
  const alias = LANGUAGE_ALIASES[raw];
  return alias && isLanguageCode(alias) ? alias : "es";
}


/**
 * Word-boundary regex that works with accented letters.
 * JavaScript's \b treats "é" as a non-word character, so /\b(café)\b/ does NOT
 * match "un café" — this uses Unicode letter lookarounds instead.
 */
export function wordBoundary(alternatives: string, flags = "iu"): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`, flags);
}

/** Built-in offline language coach knowledge, used when OPENAI_API_KEY is unset. */
export const ROLEPLAY_KNOWLEDGE: Record<LanguageCode, LanguageKnowledge> = {
  es: {
    cafe_order: {
      greetings: [
        "¡Hola! Bienvenido al Café Sol ☕. ¿Qué le gustaría tomar hoy?",
        "¡Buenos días! ¿Mesa para uno o para dos? ¿Le gustaría un café con leche?",
      ],
      responses: [
        {
          trigger: wordBoundary("caf[eé]|cortado|con leche|espresso|americano"),
          reply: "¡Excelente elección! Un café delicioso. ¿Lo quiere caliente o con hielo? ¿Y con azúcar o sacarina?",
          translation: "Great choice! A delicious coffee. Do you want it hot or iced? And with sugar or sweetener?",
          tip: "In Spain, 'un café con leche' is standard morning fuel. In the afternoon, locals often order 'un cortado' (espresso cut with a splash of milk).",
        },
        {
          trigger: wordBoundary("t[eé]|infusi[oó]n|manzanilla"),
          reply: "Muy bien, un té caliente. ¿Le apetece algo para picar, como un cruasán recién horneado o tostadas?",
          translation: "Very well, hot tea. Fancy something to snack on, like a freshly baked croissant or toast?",
          tip: "Notice '¿Le apetece?' - a polite, common way in Spain to ask 'Do you feel like / fancy something?'",
        },
        {
          trigger: wordBoundary("cuenta|pagar|cobrar|cu[aá]nto"),
          reply: "Por supuesto. Son cuatro euros con cincuenta céntimos (4,50 €). ¿Va a pagar con tarjeta o en efectivo?",
          translation: "Of course. That comes to four euros and fifty cents (€4.50). Will you pay by card or cash?",
          tip: "Remember: '¿Puedo pagar con tarjeta?' is accepted almost everywhere in Spain and Latin America now.",
        },
        {
          trigger: wordBoundary("tarjeta|efectivo"),
          reply: "¡Perfecto, cobro realizado con éxito! Muchas gracias por su visita. ¡Que tenga un día maravilloso!",
          translation: "Perfect, payment successful! Thank you so much for your visit. Have a wonderful day!",
        },
      ],
      defaults: [
        "¡Entendido! Lo preparo enseguida. ¿Desea algo más de nuestra carta?",
        "¡Qué rico! Enseguida se lo traigo a su mesa.",
      ],
      suggested: [
        "Quiero un café con leche y una tostada, por favor.",
        "¿Tiene té verde o manzanilla?",
        "¿Me trae la cuenta, por favor?",
        "¿Puedo pagar con tarjeta de crédito?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "¡Buenas tardes! Bienvenido al Hotel Gran Vía 🏨. ¿Tiene una reserva con nosotros?",
        "¡Hola! Bienvenido. ¿En qué le puedo ayudar hoy?",
      ],
      responses: [
        {
          trigger: wordBoundary("reserva|nombre|habitaci[oó]n"),
          reply: "¡Perfecto! Veo su reserva aquí. Su habitación es la 304 con vistas al jardín. El desayuno se sirve de 7:30 a 10:30. ¿Tiene alguna maleta?",
          translation: "Perfect! I see your reservation here. Your room is 304 with garden views. Breakfast is 7:30 to 10:30. Do you have luggage?",
          tip: "In Spanish, 'habitación' refers to a hotel room, while 'cuarto' or 'dormitorio' is used in houses.",
        },
        {
          trigger: wordBoundary("wi-?fi|clave|internet|contrase[nñ]a"),
          reply: "El Wi-Fi es gratuito en todo el hotel. La contraseña es 'HuespedFeliz2026'. ¿Necesita algo más?",
          translation: "Wi-Fi is free throughout the hotel. The password is 'HuespedFeliz2026'. Anything else?",
        },
        {
          trigger: wordBoundary("desayuno|hora|restaurante"),
          reply: "El desayuno buffet está en la planta baja. Incluye fruta fresca, jamón ibérico, café y zumo de naranja natural.",
          translation: "The breakfast buffet is on the ground floor. It includes fresh fruit, Iberian ham, coffee, and fresh orange juice.",
        },
      ],
      defaults: [
        "¡Estupendo! Aquí tiene la llave magnética de su habitación. El ascensor está a la derecha.",
      ],
      suggested: [
        "Sí, tengo una reserva a nombre de Alex.",
        "¿A qué hora se sirve el desayuno?",
        "¿Cuál es la contraseña del Wi-Fi, por favor?",
        "¿Tienen servicio de consigna para guardar las maletas?",
      ],
    },
    speaking_coach: {
      greetings: [
        "¡Hola! Soy tu Speaking Coach 🎙️. Send me any Spanish phrase, and I'll break down the pronunciation, accent marks, and mouth rhythm!",
      ],
      responses: [
        {
          trigger: wordBoundary("rr|perro|carro|ferrocarril|erre|rolling|trill"),
          reply: "¡El sonido de la 'RR'! Tip: Place the tip of your tongue against the alveolar ridge (just behind your upper front teeth). Don't blow too hard—relax your tongue muscles so the airstream causes the tongue tip to vibrate 2-3 times: 'pe-rro'!",
          translation: "The 'RR' sound! Relax tongue tip behind upper teeth and let air vibrate.",
          tip: "Single 'r' inside a word like 'pero' (but) is a quick tap. Double 'rr' like 'perro' (dog) is a trill!",
        },
        {
          trigger: wordBoundary("j|g|gente|jam[oó]n|jota"),
          reply: "The Spanish 'J' and soft 'G' (like in 'jamón', 'gente') are pronounced further back in the throat, similar to the Scottish 'loch' or a soft rasping 'h' in English.",
          translation: "Throat-friction sound, much softer than English hard 'g'.",
        },
        {
          trigger: wordBoundary("z|c|cerveza|gracias|theta|seseo|ceceo"),
          reply: "In Castilian Spanish (Spain), 'z' and 'c' before 'e' or 'i' are pronounced like the English 'th' in 'think'. In Latin America, they are pronounced like a crisp 's' (seseo)!",
          translation: "Ceceo vs Seseo: 'th' in Spain vs 's' in Latin America.",
        },
      ],
      defaults: [
        "¡Buen intento! Recuerda mantener las vocales españolas (a, e, i, o, u) muy limpias y cortas, sin deslizar a diptongos largos como en inglés.",
      ],
      suggested: [
        "¿Cómo pronuncio la doble erre 'rr' en español?",
        "¿Cuál es la diferencia entre la 'B' y la 'V'?",
        "Quiero practicar decir: 'El perro de San Roque no tiene rabo'",
      ],
    },
    grammar_doctor: {
      greetings: [
        "¡Bienvenido a la Clínica de Gramática 🩺! Ask me any question about verbs, tenses, ser vs estar, or subjunctive, and I'll make it crystal clear!",
      ],
      responses: [
        {
          trigger: wordBoundary("ser.*estar|estar.*ser|diferencia"),
          reply: "Quick rule of thumb: Use SER for identity, origin, time, characteristics, and profession (DOCTOR: Description, Occupation, Characteristic, Time, Origin, Relationship). Use ESTAR for temporary states, locations, and health (PLACE: Position, Location, Action, Condition, Emotion)!",
          translation: "SER = permanent identity / essence; ESTAR = temporary state / location.",
          tip: "Compare: 'Soy aburrido' (I am a boring person) vs 'Estoy aburrido' (I am currently bored)!",
        },
        {
          trigger: wordBoundary("por.*para|para.*por"),
          reply: "POR expresses reason, cause, duration, or exchange ('Gracias por la ayuda' / 'Viajo por tres semanas'). PARA expresses goal, destination, recipient, or deadline ('Este regalo es para ti' / 'Es para mañana')!",
          translation: "POR = cause / motive / route; PARA = destination / recipient / purpose.",
        },
        {
          trigger: wordBoundary("subjuntivo|subjunctive"),
          reply: "The Subjunctive mood is used for wishes, doubt, emotions, and possibilities (WEIRDO: Wishes, Emotions, Impersonal expressions, Recommendations, Doubt, Ojalá). Formula: 'Quiero que tú VENGAS' (not vienes)!",
          translation: "Expresses subjective desires and uncertainty rather than objective reality.",
        },
      ],
      defaults: [
        "¡Excelente duda gramatical! En español, la concordancia de género (masculino/femenino) y número (singular/plural) entre sustantivo y adjetivo es fundamental.",
      ],
      suggested: [
        "¿Cuál es la diferencia entre 'Por' y 'Para'?",
        "¿Cuándo uso 'Ser' y cuándo 'Estar'?",
        "¿Cómo funciona el tiempo pretérito vs imperfecto?",
      ],
    },
    free_chat: {
      greetings: [
        "¡Hola! ¿Cómo estás hoy? Cuéntame, ¿qué planes tienes para este fin de semana?",
        "¡Qué alegría verte de nuevo! ¿De qué te gustaría charlar hoy?",
      ],
      responses: [
        {
          trigger: wordBoundary("bien|estoy genial|genial"),
          reply: "¡Me alegro muchísimo! ¿Has aprendido alguna palabra nueva hoy en la app?",
          translation: "I'm so glad! Have you learned any new words today in the app?",
        },
        {
          trigger: wordBoundary("trabajo|estudio|escuela|universidad"),
          reply: "¡Qué interesante! Es muy importante encontrar tiempo para aprender un idioma mientras trabajas o estudias. ¡Vas por muy buen camino!",
          translation: "How interesting! Finding time to learn a language while working/studying is huge. You're on a great path!",
        },
      ],
      defaults: [
        "¡Muy bien dicho! Me encanta cómo estás construyendo tus frases en español. Sigue así y pronto hablarás con total soltura.",
      ],
      suggested: [
        "Estoy muy bien, aprendiendo español todos los días.",
        "¿Me puedes contar una curiosidad sobre la cultura hispana?",
        "¿Qué música en español me recomiendas escuchar?",
      ],
    },
  },
  fr: {
    cafe_order: {
      greetings: ["Bonjour ! Bienvenue au Café Parisien ☕. Que désirez-vous commander aujourd'hui ?"],
      responses: [
        {
          trigger: wordBoundary("caf[eé]|croissant|thé"),
          reply: "Très bien ! Un délicieux café avec un croissant au beurre croustillant. Vous désirez du sucre ?",
          translation: "Very well! A delicious coffee with a crisp butter croissant. Would you like sugar?",
        },
        {
          trigger: wordBoundary("l'addition|addition|payer|combien"),
          reply: "Certainement ! L'addition s'élève à 5 euros et 20 centimes. Vous réglez par carte bancaire ou en espèces ?",
          translation: "Certainly! The check comes to 5.20 euros. Paying by credit card or cash?",
        },
      ],
      defaults: ["C'est noté ! Je vous sers cela immédiatement. Bonne dégustation !"],
      suggested: [
        "Je voudrais un café au lait et un croissant, s'il vous plaît.",
        "L'addition, s'il vous plaît.",
        "Est-ce que je peux payer par carte ?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "Bonjour ! Bienvenue à l'Hôtel Lumière 🏨. Avez-vous une réservation ?",
        "Bonsoir ! Souhaitez-vous vous enregistrer ?",
      ],
      responses: [
        {
          trigger: wordBoundary("r[ée]servation|nom|chambre|reservation|room"),
          reply: "Je vois votre réservation. Votre chambre est la 304. Le petit-déjeuner est servi de 7 h à 10 h.",
          translation: "I see your reservation. Your room is 304. Breakfast is served from 7 to 10.",
        },
        {
          trigger: wordBoundary("wi-?fi|mot de passe|internet|cl[ée]"),
          reply: "Le Wi-Fi est gratuit. Le mot de passe est « lumiere2026 ».",
          translation: "Wi-Fi is free. The password is 'lumiere2026'.",
        },
      ],
      defaults: ["Voici votre clé. L'ascenseur est à droite."],
      suggested: [
        "J'ai une réservation au nom d'Alex.",
        "À quelle heure est le petit-déjeuner ?",
        "Quel est le mot de passe du Wi-Fi ?",
      ],
    },
    free_chat: {
      greetings: [
        "Salut ! Comment vas-tu aujourd'hui ? Qu'as-tu fait ?",
        "Content de te revoir ! De quoi veux-tu parler aujourd'hui ?",
      ],
      responses: [
        {
          trigger: wordBoundary("bien|super|g[ée]nial|good|fine"),
          reply: "Super ! As-tu appris un nouveau mot aujourd'hui ?",
          translation: "Great! Did you learn a new word today?",
        },
        {
          trigger: wordBoundary("travail|[ée]tude|[ée]cole|universit[ée]|work|study"),
          reply: "C'est intéressant ! Il faut pratiquer un peu chaque jour.",
          translation: "That's interesting! You should practise a little every day.",
        },
      ],
      defaults: ["Très bien dit ! Continuons à pratiquer ensemble."],
      suggested: [
        "Je vais très bien, merci.",
        "Parle-moi un peu de la culture française.",
        "Quelle musique française me recommandes-tu ?",
      ],
    },
  },

  ja: {
    cafe_order: {
      greetings: [
        "いらっしゃいませ！カフェ・サクラへようこそ ☕。ご注文は何になさいますか？",
        "おはようございます！本日は何名様ですか？",
      ],
      responses: [
        {
          trigger: /(コーヒー|珈琲|カフェラテ|ラテ|カフェ|\bcoffee\b)/i,
          reply: "かしこまりました。コーヒーですね。ホットとアイス、どちらになさいますか？",
          translation: "Certainly. Coffee, right? Would you like it hot or iced?",
          tip: "At a Japanese cafe, 'かしこまりました' is the polite way staff acknowledge an order.",
        },
        {
          trigger: /(お茶|緑茶|\btea\b|抹茶|茶)/i,
          reply: "緑茶をどうぞ。甘いものもいかがですか？",
          translation: "Here is your green tea. Would you like something sweet as well?",
        },
        {
          trigger: /(会計|お勘定|チェック|\bbill\b|\bcheck\b|払)/i,
          reply: "はい、会計は五百円です。現金とカード、どちらでお支払いになりますか？",
          translation: "Yes, the total is 500 yen. Will you pay by cash or card?",
        },
      ],
      defaults: [
        "かしこまりました。すぐにお持ちします。",
        "ありがとうございます。他にご注文はございますか？",
      ],
      suggested: [
        "ホットコーヒーを一つお願いします。",
        "緑茶はありますか？",
        "お会計お願いします。",
        "カードで払えますか？",
      ],
    },
    hotel_checkin: {
      greetings: [
        "いらっしゃいませ。ホテル・ソラへようこそ 🏨。ご予約はございますか？",
        "こんにちは。本日はご宿泊ですか？",
      ],
      responses: [
        {
          trigger: /(予約|名前|部屋|\breservation\b|\broom\b)/i,
          reply: "ご予約を確認しました。304号室です。朝食は七時から十時までです。",
          translation: "I see your reservation. You are in room 304. Breakfast is from 7 to 10.",
        },
        {
          trigger: /(\bwi-?fi\b|パスワード|インターネット|\bkey\b)/i,
          reply: "Wi-Fiは無料です。パスワードは「sakura2026」です。",
          translation: "Wi-Fi is free. The password is 'sakura2026'.",
        },
      ],
      defaults: ["こちらが鍵です。エレベーターは右側にございます。"],
      suggested: [
        "予約しています。名前はアレックスです。",
        "朝食は何時ですか？",
        "Wi-Fiのパスワードは何ですか？",
      ],
    },
    free_chat: {
      greetings: [
        "こんにちは！お元気ですか？今日は何をしましたか？",
        "やあ！日本語の練習をしましょう。今日の気分はどうですか？",
      ],
      responses: [
        {
          trigger: /(元気|げんき|\bgood\b|\bfine\b)/i,
          reply: "それはよかったです！今日は何を勉強しましたか？",
          translation: "That's great! What did you study today?",
        },
        {
          trigger: /(仕事|勉強|学校|大学|\bwork\b|\bstudy\b|\bschool\b)/i,
          reply: "すごいですね！毎日少しずつ続けることが大切です。",
          translation: "That's impressive! Continuing a little every day is what matters.",
        },
      ],
      defaults: ["とても上手ですね！一緒に練習を続けましょう。"],
      suggested: [
        "元気です。ありがとうございます。",
        "日本語の文化について教えてください。",
        "好きな日本の音楽は何ですか？",
      ],
    },
  },
  de: {
    cafe_order: {
      greetings: [
        "Guten Tag! Willkommen im Café Berlin ☕. Was darf ich Ihnen bringen?",
        "Hallo! Möchten Sie einen Kaffee oder etwas anderes?",
      ],
      responses: [
        {
          trigger: wordBoundary("kaffee|latte|espresso|cappuccino"),
          reply: "Sehr gerne! Einen Kaffee. Möchten Sie ihn schwarz oder mit Milch?",
          translation: "Very gladly! One coffee. Would you like it black or with milk?",
          tip: "In Germany, 'Ich möchte…' is a polite way to order: 'Ich möchte einen Kaffee, bitte.'",
        },
        {
          trigger: wordBoundary("tee|kräutertee|kräuter"),
          reply: "Ein Tee, natürlich. Möchten Sie dazu etwas Süßes?",
          translation: "A tea, of course. Would you like something sweet with it?",
        },
        {
          trigger: wordBoundary("rechnung|bezahlen|zahlen|karte|bar"),
          reply: "Die Rechnung beträgt vier Euro fünfzig. Zahlen Sie mit Karte oder bar?",
          translation: "The bill is four euros fifty. Are you paying by card or cash?",
        },
      ],
      defaults: [
        "Alles klar! Ich bringe es Ihnen sofort.",
        "Danke schön! Möchten Sie noch etwas bestellen?",
      ],
      suggested: [
        "Ich möchte einen Kaffee mit Milch, bitte.",
        "Haben Sie Grünen Tee?",
        "Die Rechnung, bitte.",
        "Kann ich mit Karte bezahlen?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "Guten Tag! Willkommen im Hotel Mitte 🏨. Haben Sie eine Reservierung?",
        "Hallo! Möchten Sie einchecken?",
      ],
      responses: [
        {
          trigger: wordBoundary("reservierung|name|zimmer|reservation|room"),
          reply: "Ich sehe Ihre Reservierung. Ihr Zimmer ist Nummer 304. Das Frühstück gibt es von 7 bis 10 Uhr.",
          translation: "I see your reservation. Your room is number 304. Breakfast is from 7 to 10.",
        },
        {
          trigger: wordBoundary("wi-?fi|passwort|internet|schlüssel"),
          reply: "Das WLAN ist kostenlos. Das Passwort lautet „berlin2026“.",
          translation: "Wi-Fi is free. The password is 'berlin2026'.",
        },
      ],
      defaults: ["Hier ist Ihr Schlüssel. Der Aufzug ist rechts."],
      suggested: [
        "Ich habe eine Reservierung auf den Namen Alex.",
        "Wann gibt es Frühstück?",
        "Wie lautet das WLAN-Passwort?",
      ],
    },
    free_chat: {
      greetings: [
        "Hallo! Wie geht es dir heute? Was hast du vor?",
        "Schön, dich zu sehen! Worüber möchtest du heute sprechen?",
      ],
      responses: [
        {
          trigger: wordBoundary("gut|super|prima|fine|good"),
          reply: "Das freut mich! Hast du heute ein neues Wort gelernt?",
          translation: "I'm glad! Did you learn a new word today?",
        },
        {
          trigger: wordBoundary("arbeit|studium|schule|universität|work|study"),
          reply: "Interessant! Es ist wichtig, jeden Tag ein bisschen zu üben.",
          translation: "Interesting! It's important to practise a little every day.",
        },
      ],
      defaults: ["Sehr gut gesagt! Lass uns weiter üben."],
      suggested: [
        "Mir geht es gut, danke.",
        "Erzähl mir etwas über die deutsche Kultur.",
        "Welche deutsche Musik magst du?",
      ],
    },
  },
  it: {
    cafe_order: {
      greetings: [
        "Buongiorno! Benvenuto al Caffè Roma ☕. Cosa desidera oggi?",
        "Salve! Vuole un caffè o qualcos'altro?",
      ],
      responses: [
        {
          trigger: wordBoundary("caff[eè]|espresso|cappuccino|latte"),
          reply: "Perfetto! Un caffè. Lo vuole semplice o macchiato?",
          translation: "Perfect! One coffee. Do you want it plain or with a splash of milk?",
          tip: "In Italy 'cappuccino' is a morning drink; after lunch locals order 'un caffè' (espresso).",
        },
        {
          trigger: wordBoundary("t[eè]|camomilla|tisana"),
          reply: "Certo, una tisana calda. Desidera qualcosa da mangiare?",
          translation: "Of course, a hot herbal tea. Would you like something to eat?",
        },
        {
          trigger: wordBoundary("conto|pagare|pagamento|carta|contanti"),
          reply: "Il conto è di quattro euro e cinquanta. Paga con carta o in contanti?",
          translation: "The bill is four euros fifty. Are you paying by card or cash?",
        },
      ],
      defaults: [
        "Va bene! Glielo porto subito.",
        "Grazie mille! Desidera altro?",
      ],
      suggested: [
        "Vorrei un caffè con il latte, per favore.",
        "Avete del tè verde?",
        "Il conto, per favore.",
        "Posso pagare con la carta?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "Buon pomeriggio! Benvenuto all'Hotel Roma 🏨. Ha una prenotazione?",
        "Salve! Desidera fare il check-in?",
      ],
      responses: [
        {
          trigger: wordBoundary("prenotazione|nome|camera|reservation|room"),
          reply: "Vedo la sua prenotazione. La sua camera è la 304. La colazione è dalle 7 alle 10.",
          translation: "I see your reservation. Your room is 304. Breakfast is from 7 to 10.",
        },
        {
          trigger: wordBoundary("wi-?fi|password|internet|chiave"),
          reply: "Il Wi-Fi è gratuito. La password è «roma2026».",
          translation: "Wi-Fi is free. The password is 'roma2026'.",
        },
      ],
      defaults: ["Ecco la chiave della sua camera. L'ascensore è a destra."],
      suggested: [
        "Ho una prenotazione a nome Alex.",
        "A che ora è la colazione?",
        "Qual è la password del Wi-Fi?",
      ],
    },
    free_chat: {
      greetings: [
        "Ciao! Come stai oggi? Cosa hai fatto?",
        "Che bello vederti! Di cosa vuoi parlare oggi?",
      ],
      responses: [
        {
          trigger: wordBoundary("bene|benissimo|ottimo|good|fine"),
          reply: "Mi fa piacere! Hai imparato una parola nuova oggi?",
          translation: "I'm glad! Did you learn a new word today?",
        },
        {
          trigger: wordBoundary("lavoro|studio|scuola|università|work|study"),
          reply: "Interessante! È importante trovare tempo per imparare ogni giorno.",
          translation: "Interesting! It's important to find time to learn every day.",
        },
      ],
      defaults: ["Detto molto bene! Continuiamo a esercitarci insieme."],
      suggested: [
        "Sto bene, grazie.",
        "Raccontami qualcosa sulla cultura italiana.",
        "Che musica italiana mi consigli?",
      ],
    },
  },
  en: {
    cafe_order: {
      greetings: [
        "Hi there! Welcome to the Riverside Café ☕. What can I get for you today?",
        "Good morning! Table for one or two? Would you like a coffee to start?",
      ],
      responses: [
        {
          trigger: wordBoundary("coffee|latte|espresso|americano|cappuccino"),
          reply: "Great choice! One coffee coming up. Would you like it hot or iced, and with milk or sugar?",
          translation: "Practise answering with: 'Hot, with a little milk, please.'",
          tip: "In British English, 'a flat white' is an espresso with steamed milk — a very natural order in a café.",
        },
        {
          trigger: wordBoundary("tea|green tea|herbal"),
          reply: "Of course — a pot of tea. Would you like anything to eat with that, like a scone or some toast?",
          translation: "Practise answering with: 'Yes, a scone please.'",
        },
        {
          trigger: wordBoundary("bill|check|pay|card|cash"),
          reply: "Sure — that comes to four pounds fifty. Will you be paying by card or in cash?",
          translation: "Practise answering with: 'By card, please.'",
          tip: "In the UK people say 'the bill' more often than 'the check'; 'check' is more common in the US.",
        },
      ],
      defaults: [
        "Lovely — I'll bring that right over. Anything else for you today?",
        "Coming right up! Let me know if you need anything else.",
      ],
      suggested: [
        "Could I have a coffee with milk, please?",
        "Do you have any green tea?",
        "The bill, please.",
        "Can I pay by card?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "Good afternoon! Welcome to the Harbour Hotel 🏨. Do you have a reservation with us?",
        "Hello! Checking in today? I'll just need your name, please.",
      ],
      responses: [
        {
          trigger: wordBoundary("reservation|name|room|booked|booking"),
          reply: "I've found your reservation — room 304, with a view of the garden. Breakfast is served from 7 to 10 in the dining room. Do you have any luggage?",
          translation: "Practise answering with: 'Yes, just one suitcase.'",
          tip: "Useful words: 'lift' (UK) / 'elevator' (US), 'ground floor' (UK) / 'first floor' (US).",
        },
        {
          trigger: wordBoundary("wi-?fi|password|internet|key"),
          reply: "Wi-Fi is free throughout the hotel. The password is 'harbour2026'. Do you need anything else?",
          translation: "Practise answering with: 'No, that's everything, thank you.'",
        },
      ],
      defaults: ["Here's your key card. The lift is just to your right."],
      suggested: [
        "Yes, I have a reservation under Alex.",
        "What time is breakfast served?",
        "Could I have the Wi-Fi password, please?",
      ],
    },
    speaking_coach: {
      greetings: [
        "Hi! I'm your speaking coach 🎙️. Send me any English phrase and I'll break down the stress, linking and rhythm.",
      ],
      responses: [
        {
          trigger: wordBoundary("th|th sound|think|this|that"),
          reply: "The 'th' sound: put the tip of your tongue lightly between your teeth and blow air — 'think' (voiceless) and 'this' (voiced, add your voice).",
          translation: "Keep the tongue relaxed; don't press it hard against the teeth.",
          tip: "Minimal pairs to practise: think/sink, three/tree, thin/tin.",
        },
        {
          trigger: wordBoundary("stress|syllable|pronunciation|liaison|linking"),
          reply: "English is stress-timed: give the important words more length and volume, and squash the small words. In 'I want to go', 'want to' usually becomes 'wanna' in fast speech.",
          translation: "Practise: 'I WANT to GO to the SHOP.'",
        },
      ],
      defaults: [
        "Nice try! Remember: English words carry stress — say the stressed syllable a little louder and longer.",
      ],
      suggested: [
        "How do I pronounce the 'th' sound?",
        "Can you explain word stress?",
        "Practise with me: 'Could you say that again, please?'",
      ],
    },
    grammar_doctor: {
      greetings: [
        "Welcome to the Grammar Clinic 🩺! Ask me about tenses, articles (a/an/the), prepositions or word order.",
      ],
      responses: [
        {
          trigger: wordBoundary("a.*the|articles|article|a an the"),
          reply: "Use 'a/an' for something new or non-specific ('I saw a dog'), and 'the' when your listener already knows which one ('The dog was brown'). Use no article for general ideas ('Dogs are friendly').",
          translation: "Rule of thumb: first mention → a/an; second mention → the.",
          tip: "'an' goes before a vowel SOUND: an hour (silent h), a university (you-niversity).",
        },
        {
          trigger: wordBoundary("present perfect|past simple|since|for|been|went"),
          reply: "Present perfect connects the past to now ('I've lived here for two years' — still true). Past simple is finished ('I lived there for two years' — not any more). Use 'for' with a duration and 'since' with a starting point.",
          translation: "since 2020 = for four years.",
        },
        {
          trigger: wordBoundary("preposition|in on at|in|on|at"),
          reply: "For time: 'at' a clock time, 'on' a day, 'in' a month/year ('at 5', 'on Monday', 'in July'). For place: 'at' a point, 'on' a surface, 'in' an area.",
          translation: "'At the door', 'on the table', 'in the box'.",
        },
      ],
      defaults: ["Good question! In English, word order is usually subject → verb → object: 'She reads books.'"],
      suggested: [
        "When do I use 'a' and 'the'?",
        "Present perfect or past simple?",
        "In, on or at — how do they work?",
      ],
    },
    free_chat: {
      greetings: [
        "Hey! How's it going today? Tell me what you've been up to.",
        "Good to see you! What would you like to chat about?",
      ],
      responses: [
        {
          trigger: wordBoundary("good|great|fine|well|okay|ok"),
          reply: "That's great to hear! Have you learned any new English words today?",
          translation: "Try extending your answer: 'I'm good, thanks — I've just finished work.'",
        },
        {
          trigger: wordBoundary("work|study|school|university|job"),
          reply: "That sounds interesting! It's important to find time to practise a little English every day.",
          translation: "Try: 'I work as a ... and I study English in the evenings.'",
        },
      ],
      defaults: ["Well said! You're building real fluency — let's keep practising."],
      suggested: [
        "I'm doing well, thanks for asking.",
        "Can you tell me something about British culture?",
        "What English music would you recommend?",
      ],
    },
  },
  pt: {
    cafe_order: {
      greetings: [
        "Olá! Bem-vindo ao Café Paulista ☕. O que deseja tomar hoje?",
        "Bom dia! Quer um café ou algo para comer?",
      ],
      responses: [
        {
          trigger: wordBoundary("caf[eé]|cafezinho|latte|espresso|cappuccino|pingado"),
          reply: "Ótima escolha! Um café. Quer quente ou gelado, com leite ou açúcar?",
          translation: "Great choice! One coffee. Do you want it hot or iced, with milk or sugar?",
          tip: "In Brazil, 'um cafezinho' is a small, strong coffee; in Portugal 'uma bica' is the local word for an espresso.",
        },
        {
          trigger: wordBoundary("ch[aá]|ch[aá] verde|chimarrão|erva"),
          reply: "Claro, um chá quente. Deseja algo para acompanhar, como um pão de queijo?",
          translation: "Sure, a hot tea. Would you like something to go with it, like cheese bread?",
        },
        {
          trigger: wordBoundary("conta|pagar|pagamento|cart[aã]o|dinheiro"),
          reply: "A conta dá quatro reais e cinquenta. Vai pagar no cartão ou em dinheiro?",
          translation: "The bill is four reais fifty. Will you pay by card or cash?",
        },
      ],
      defaults: [
        "Tudo bem! Já trago para você.",
        "Obrigado! Deseja mais alguma coisa?",
      ],
      suggested: [
        "Quero um café com leite, por favor.",
        "Vocês têm chá verde?",
        "A conta, por favor.",
        "Posso pagar com cartão?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "Boa tarde! Bem-vindo ao Hotel Atlântico 🏨. O senhor tem reserva conosco?",
        "Olá! Quer fazer o check-in agora?",
      ],
      responses: [
        {
          trigger: wordBoundary("reserva|nome|quarto|reservation|room"),
          reply: "Encontrei a sua reserva. Seu quarto é o 304. O café da manhã é servido das 7 às 10.",
          translation: "I found your reservation. Your room is 304. Breakfast is served from 7 to 10.",
        },
        {
          trigger: wordBoundary("wi-?fi|senha|internet|chave"),
          reply: "O Wi-Fi é gratuito em todo o hotel. A senha é «atlantico2026».",
          translation: "Wi-Fi is free throughout the hotel. The password is 'atlantico2026'.",
        },
      ],
      defaults: ["Aqui está a sua chave. O elevador fica à direita."],
      suggested: [
        "Tenho uma reserva no nome de Alex.",
        "A que horas é o café da manhã?",
        "Qual é a senha do Wi-Fi?",
      ],
    },
    free_chat: {
      greetings: [
        "Oi! Como você está hoje? O que fez?",
        "Que bom te ver! Sobre o que você quer conversar?",
      ],
      responses: [
        {
          trigger: wordBoundary("bem|bom|tudo bem|ótimo|good|fine"),
          reply: "Que bom! Você aprendeu alguma palavra nova hoje?",
          translation: "I'm glad! Did you learn a new word today?",
        },
        {
          trigger: wordBoundary("trabalho|estudo|escola|universidade|work|study"),
          reply: "Interessante! É importante praticar um pouco todos os dias.",
          translation: "Interesting! It's important to practise a little every day.",
        },
      ],
      defaults: ["Muito bem dito! Vamos continuar praticando juntos."],
      suggested: [
        "Estou bem, obrigado.",
        "Me fale algo sobre a cultura brasileira.",
        "Que música brasileira você recomenda?",
      ],
    },
    speaking_coach: {
      greetings: [
        "Oi! Sou seu treinador de fala 🎙️. Me mande uma frase em português e eu explico o ritmo e a pronúncia.",
      ],
      responses: [
        {
          trigger: wordBoundary("rr|erre|carro|porta|trill|rolled|r"),
          reply: "O 'r' forte no início das palavras ('rio', 'rua') é aspirado, como um 'h' suave em inglês. O 'rr' no meio ('carro') é vibrado com a língua.",
          translation: "The initial 'r' in 'rio' sounds like a soft 'h'; the 'rr' in 'carro' is trilled.",
        },
        {
          trigger: wordBoundary("[aã]o|nasal|nasaliza[cç][aã]o|som nasal|nasal vowel"),
          reply: "Os sons nasais como 'ão' em 'não' saem pelo nariz: comece com 'a' e feche os lábios para o 'o' nasal.",
          translation: "Nasal sounds like 'ão' in 'não' are pronounced through the nose.",
        },
      ],
      defaults: [
        "Bom esforço! As vogais em português são claras e abertas — evite arrastá-las como em inglês.",
      ],
      suggested: [
        "Como eu pronuncio o 'rr' em português?",
        "Como faço o som nasal 'ão'?",
        "Quero praticar: 'Muito obrigado pela ajuda'",
      ],
    },
    grammar_doctor: {
      greetings: [
        "Bem-vindo à Clínica de Gramática 🩺! Pode perguntar sobre verbos, gênero (o/a), ser vs estar ou preposições.",
      ],
      responses: [
        {
          trigger: wordBoundary("ser.*estar|estar.*ser|diferença|ser vs estar"),
          reply: "Use SER para identidade, origem e características permanentes ('Sou brasileiro'). Use ESTAR para estados temporários, locais e emoções ('Estou cansado').",
          translation: "SER = identity/origin; ESTAR = temporary states/locations.",
        },
        {
          trigger: wordBoundary("gênero|masculino|feminino|artigo|artigos|gender"),
          reply: "Substantivos terminados em -o costumam ser masculinos ('o livro') e os terminados em -a femininos ('a casa'). Alguns comuns fogem à regra: 'o dia', 'a mão'.",
          translation: "Nouns in -o are usually masculine, nouns in -a usually feminine.",
        },
      ],
      defaults: [
        "Boa pergunta! Em português, o artigo deve concordar em gênero e número com o substantivo.",
      ],
      suggested: [
        "Qual é a diferença entre 'ser' e 'estar'?",
        "Como funcionam os artigos 'o' e 'a'?",
        "Quando uso 'muito' e 'mui'?",
      ],
    },

  },
  zh: {
    cafe_order: {
      greetings: [
        "你好！欢迎来到茶与咖啡 ☕。您想喝点什么？",
        "早上好！请问一位还是两位？想先来杯咖啡吗？",
      ],
      responses: [
        {
          trigger: /(咖啡|拿铁|美式|卡布奇诺|coffee|latte)/i,
          reply: "好的，一杯咖啡。您要热的还是冰的？要加奶和糖吗？",
          translation: "Great, one coffee. Hot or iced? Would you like milk and sugar?",
          tip: "In Chinese, '一杯咖啡' (yì bēi kāfēi) is 'one cup of coffee' — the measure word '杯' (bēi) is for cups.",
        },
        {
          trigger: /(茶|绿茶|奶茶|tea|green tea)/i,
          reply: "好的，一杯绿茶。要不要来点点心？",
          translation: "Sure, one green tea. Would you like a snack with it?",
        },
        {
          trigger: /(买单|结账|多少钱|bill|check|pay)/i,
          reply: "一共四块五。您用现金还是刷卡？",
          translation: "That comes to 4.50. Cash or card?",
        },
      ],
      defaults: ["好的，马上为您准备。", "谢谢！还要点别的吗？"],
      suggested: [
        "我要一杯咖啡，谢谢。",
        "有绿茶吗？",
        "买单，谢谢。",
        "可以刷卡吗？",
      ],
    },
    hotel_checkin: {
      greetings: [
        "下午好！欢迎入住海景酒店 🏨。请问您有预订吗？",
        "您好！现在办理入住吗？",
      ],
      responses: [
        {
          trigger: /(预订|名字|房间|reservation|room)/i,
          reply: "我看到您的预订了。您的房间是304号。早餐时间是早上七点到十点。",
          translation: "I see your reservation. Your room is 304. Breakfast is from 7 to 10 am.",
        },
        {
          trigger: /(wi-?fi|密码|网络|钥匙|password)/i,
          reply: "全酒店都有免费Wi-Fi。密码是 haijing2026。",
          translation: "Wi-Fi is free throughout the hotel. The password is haijing2026.",
        },
      ],
      defaults: ["这是您的房卡。电梯在右边。"],
      suggested: [
        "我有预订，名字是 Alex。",
        "早餐是几点？",
        "Wi-Fi 密码是多少？",
      ],
    },
    free_chat: {
      greetings: [
        "你好！你今天怎么样？做了什么？",
        "很高兴见到你！今天想聊什么？",
      ],
      responses: [
        {
          trigger: /(好|很好|不错|good|fine)/i,
          reply: "太好了！你今天学了新词吗？",
          translation: "Great! Did you learn a new word today?",
        },
        {
          trigger: /(工作|学习|学校|大学|work|study)/i,
          reply: "很有意思！每天坚持练一点很重要。",
          translation: "Very interesting! Practising a little every day is what matters.",
        },
      ],
      defaults: ["说得不错！我们继续一起练习吧。"],
      suggested: [
        "我很好，谢谢。",
        "给我讲讲中国的文化吧。",
        "你推荐什么中文歌？",
      ],
    },
    speaking_coach: {
      greetings: [
        "你好！我是你的普通话发音教练 🎙️。发一句中文给我，我来分析声调和发音。",
      ],
      responses: [
        {
          trigger: /(声调|四声|tone|tones|声)/i,
          reply: "普通话有四个声调：第一声高平（妈 mā），第二声上升（麻 má），第三声先降后升（马 mǎ），第四声下降（骂 mà）。声调变了，意思就变了！",
          translation: "Mandarin has four tones — changing the tone changes the meaning of the word.",
        },
        {
          trigger: /(拼音|pinyin|发音|pronunciation)/i,
          reply: "拼音里有送气和不送气之分：'p' 是送气音，'b' 是不送气音。把手放在嘴前，说 'p' 时应该感到一股气。",
          translation: "In pinyin, 'p' is aspirated and 'b' is not — hold your hand in front of your mouth to feel the air.",
        },
      ],
      defaults: [
        "不错！记住：每个汉字一个音节，声调要清楚，音高要稳定。",
      ],
      suggested: [
        "普通话的四个声调怎么区分？",
        "拼音里 'j' 和 'zh' 有什么区别？",
        "帮我练习：'请再说一遍'",
      ],
    },
    grammar_doctor: {
      greetings: [
        "欢迎来到语法诊所 🩺！可以问我量词、'的/得/地'、把字句或时态的问题。",
      ],
      responses: [
        {
          trigger: /(量词|measure word)/i,
          reply: "汉语名词前面要用量词：'一本书'（书）、'一个人'（人）、'一杯咖啡'（杯）。最通用的是'个'，但不同物品有固定搭配。",
          translation: "Chinese needs a measure word between a number and a noun: '一本书' (one book), '一个人' (one person).",
        },
        {
          trigger: /(的|得|地|particle)/i,
          reply: "'的' 用在名词前表示所属或描述（'我的书'）；'得' 用在动词后表示程度（'说得好'）；'地' 用在动词前，把形容词变成副词（'慢慢地走'）。",
          translation: "'的' links a modifier to a noun, '得' follows a verb for degree, '地' turns adjectives into adverbs.",
        },
        {
          trigger: /(了|le|aspect|完成)/i,
          reply: "'了' 表示动作完成或情况变化：'我吃了饭'（动作完成），'天冷了'（情况变化）。",
          translation: "'了' marks a completed action or a change of state.",
        },
      ],
      defaults: [
        "好问题！汉语的基本语序是：主语 + 动词 + 宾语（'我喝茶'）。",
      ],
      suggested: [
        "量词应该怎么用？",
        "'的'、'得'、'地' 有什么区别？",
        "什么时候用 '了'？",
      ],
    },

  },
  ko: {
    cafe_order: {
      greetings: [
        "안녕하세요! 서울 카페 ☕에 오신 것을 환영합니다. 무엇을 드릴까요?",
        "좋은 아침이에요! 한 분이세요, 두 분이세요?",
      ],
      responses: [
        {
          trigger: /(커피|라테|아메리카노|카푸치노|coffee|latte)/i,
          reply: "네, 커피 한 잔이요. 뜨겁게 드릴까요, 차갑게 드릴까요? 우유나 설탕은요?",
          translation: "Yes, one coffee. Would you like it hot or iced? Milk or sugar?",
          tip: "'아메리카노 한 잔 주세요' (americano han jan juseyo) is the most common coffee order in Korea.",
        },
        {
          trigger: /(차|녹차|tea|green tea)/i,
          reply: "네, 녹차 한 잔이요. 같이 드실 간식도 필요하세요?",
          translation: "Yes, one green tea. Would you like a snack with it?",
        },
        {
          trigger: /(계산|영수증|얼마|bill|check|pay|card)/i,
          reply: "모두 사천오백 원입니다. 카드로 하시겠어요, 현금으로 하시겠어요?",
          translation: "That's 4,500 won. Will you pay by card or cash?",
        },
      ],
      defaults: ["네, 바로 준비해 드릴게요.", "감사합니다! 더 필요한 건 없으세요?"],
      suggested: [
        "커피 한 잔 주세요.",
        "녹차 있어요?",
        "계산해 주세요.",
        "카드로 계산할 수 있어요?",
      ],
    },
    hotel_checkin: {
      greetings: [
        "안녕하세요! 한강 호텔 🏨에 오신 것을 환영합니다. 예약하셨나요?",
        "어서 오세요! 지금 체크인하시겠어요?",
      ],
      responses: [
        {
          trigger: /(예약|이름|방|호텔|reservation|room)/i,
          reply: "예약을 확인했습니다. 304호입니다. 조식은 오전 7시부터 10시까지입니다.",
          translation: "I've found your reservation. Room 304. Breakfast is from 7 to 10 am.",
        },
        {
          trigger: /(wi-?fi|비밀번호|인터넷|열쇠|password)/i,
          reply: "와이파이는 무료입니다. 비밀번호는 hangang2026입니다.",
          translation: "Wi-Fi is free. The password is hangang2026.",
        },
      ],
      defaults: ["여기 열쇠입니다. 엘리베이터는 오른쪽에 있습니다."],
      suggested: [
        "예약했어요. 이름은 알렉스입니다.",
        "조식은 몇 시예요?",
        "와이파이 비밀번호가 뭐예요?",
      ],
    },
    free_chat: {
      greetings: [
        "안녕하세요! 오늘 기분이 어때요? 무엇을 했어요?",
        "반가워요! 오늘은 어떤 이야기를 나눌까요?",
      ],
      responses: [
        {
          trigger: /(좋아|좋아요|괜찮아|잘 지내|good|fine)/i,
          reply: "다행이에요! 오늘 새로운 단어를 배웠어요?",
          translation: "That's great! Did you learn a new word today?",
        },
        {
          trigger: /(일|공부|학교|대학교|work|study)/i,
          reply: "흥미롭네요! 매일 조금씩 연습하는 것이 중요해요.",
          translation: "Interesting! It's important to practise a little every day.",
        },
      ],
      defaults: ["잘 말했어요! 계속 함께 연습해요."],
      suggested: [
        "잘 지내요, 고마워요.",
        "한국 문화에 대해 알려 주세요.",
        "어떤 한국 노래를 추천해요?",
      ],
    },
    speaking_coach: {
      greetings: [
        "안녕하세요! 저는 한국어 발음 코치 🎙️예요. 문장을 보내 주시면 발음과 억양을 알려 드릴게요.",
      ],
      responses: [
        {
          trigger: /(받침|batchim|발음|pronunciation|연음)/i,
          reply: "받침은 뒤에 모음이 오면 다음 음절로 이어져요. 예: '음악'은 [으막], '한국어'는 [한구거]로 발음해요.",
          translation: "When a batchim is followed by a vowel, it links to the next syllable: '한국어' → [한구거].",
        },
        {
          trigger: /(억양|intonation|높낮이|accent)/i,
          reply: "한국어는 문장 끝 억양이 중요해요. 질문은 끝을 올리고, 대답은 끝을 조금 내려요.",
          translation: "Korean intonation matters: questions rise at the end, statements fall slightly.",
        },
      ],
      defaults: [
        "좋아요! 모음을 정확하게 발음하고, 문장 끝을 부드럽게 마무리해 보세요.",
      ],
      suggested: [
        "받침 발음 규칙을 알려 주세요.",
        "한국어 억양은 어떻게 연습해요?",
        "같이 연습해요: '만나서 반갑습니다'",
      ],
    },
    grammar_doctor: {
      greetings: [
        "문법 진료소 🩺에 오신 것을 환영합니다. 조사(은/는, 이/가), 시제, 높임말을 물어보세요.",
      ],
      responses: [
        {
          trigger: /(은.*는|이.*가|조사|particle|topic|subject)/i,
          reply: "'은/는'은 주제를 나타내고, '이/가'는 주어를 나타내요. '저는 학생이에요' (주제: 나) / '사과가 있어요' (주어: 사과).",
          translation: "'은/는' marks the topic; '이/가' marks the subject.",
        },
        {
          trigger: /(시제|과거|현재|future|past|tense)/i,
          reply: "과거는 '았/었어요' ('먹었어요'), 현재는 '아/어요' ('먹어요'), 미래는 '(으)ㄹ 거예요' ('먹을 거예요')를 써요.",
          translation: "Past: 았/었어요; present: 아/어요; future: (으)ㄹ 거예요.",
        },
        {
          trigger: /(높임말|존댓말|informal|formal|honorific)/i,
          reply: "윗사람이나 낯선 사람에게는 '요'를 붙인 존댓말을 사용해요: '가요' 대신 '가'. 반말은 친한 친구에게만 써요.",
          translation: "Use polite '요' endings with elders and strangers; casual speech only with close friends.",
        },
      ],
      defaults: [
        "좋은 질문이에요! 한국어 어순은 주어 + 목적어 + 동사예요: '저는 책을 읽어요'.",
      ],
      suggested: [
        "은/는과 이/가의 차이가 뭐예요?",
        "과거 시제는 어떻게 만들어요?",
        "존댓말은 언제 써요?",
      ],
    },

  },
};

const FALLBACK_LANGUAGE: LanguageCode = "es";

/** Pick the knowledge set for a language, falling back to that language's free_chat. */
export function getScenarioKnowledge(
  languageCode: string,
  scenario: string,
  knowledge: Record<string, LanguageKnowledge> = ROLEPLAY_KNOWLEDGE
): ScenarioKnowledge {
  const lang = normalizeLanguageCode(languageCode);
  const languageSet = knowledge[lang] ?? knowledge[FALLBACK_LANGUAGE];
  const scenarioData = languageSet[scenario] ?? languageSet["free_chat"] ?? knowledge[FALLBACK_LANGUAGE]["free_chat"];
  return scenarioData;
}

export interface ChatResponseOptions {
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
}

/** AI chat with OpenAI when configured, deterministic role-play knowledge otherwise. */
export async function getAIChatResponse(
  userMessage: string,
  languageCode: string = "es",
  scenario: string = "free_chat",
  options: ChatResponseOptions = {}
): Promise<AIResponse> {
  const lang = normalizeLanguageCode(languageCode);
  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const fetchImpl = options.fetchImpl ?? fetch;
  const message = (userMessage ?? "").trim();
  const safeScenario = scenario || "free_chat";

  if (apiKey && message) {
    try {
      const systemPrompt = `You are LingoAI, a friendly language tutor.
The user is learning ${LANGUAGE_NAMES[lang] ?? "a new language"} (${lang}).
Current scenario: ${safeScenario}.
Respond in the target language (1-3 sentences) suitable for an eager learner, followed by an English translation in parentheses.
If the learner made a grammar or vocabulary mistake, add a line starting with "💡 Pro Tip:".
Keep the tone fun, encouraging and gamified.`;

      const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: message },
          ],
          temperature: 0.7,
          max_tokens: 250,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = data.choices?.[0]?.message?.content?.trim() || "";

        let correction: string | undefined;
        let mainReply = content;
        const marker = "💡 Pro Tip:";
        if (content.includes(marker)) {
          const [before, ...rest] = content.split(marker);
          mainReply = before.trim();
          correction = marker + " " + rest.join(marker).trim();
        }

        if (mainReply) {
          const scenarioData = getScenarioKnowledge(lang, safeScenario);
          return {
            reply: mainReply,
            audioText: mainReply.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim(),
            correction,
            scenario: safeScenario,
            suggestedReplies: scenarioData.suggested,
          };
        }
      }
    } catch (error) {
      console.warn("OpenAI chat failed, falling back to offline coach:", error);
    }
  }

  const scenarioData = getScenarioKnowledge(lang, safeScenario);
  const matchedReply =
    (scenarioData.responses ?? []).find((resp) => resp.trigger.test(message)) ?? null;

  const replyData =
    matchedReply ??
    (() => {
      const defaults = scenarioData.defaults ?? [];
      const defaultText =
        defaults[Math.floor(Math.random() * defaults.length)] ||
        "¡Excelente! Comprendo lo que dices. Sigamos practicando juntos.";
      return {
        reply: defaultText,
        translation: "Excellent! I understand what you're saying. Let's keep practicing together.",
        tip: "Keep practicing full sentences to build natural muscle memory in your tongue and vocal cords!",
      };
    })();

  // Common learner mistakes worth a coaching note (Spanish).
  let detectedCorrection: string | undefined = replyData.tip;
  if (lang === "es") {
    if (/\b(el agua fria|la problema|el foto|la problema)\b/i.test(message)) {
      detectedCorrection =
        "💡 Pro Tip: Remember that 'el problema' and 'el tema' are masculine (Greek origin -ma), while 'la foto' is feminine (short for la fotografía)!";
    } else if (/\b(yo tener|yo querer|yo ir)\b/i.test(message)) {
      detectedCorrection =
        "💡 Conjugation note: In Spanish present tense, 'Yo' verbs change: 'Yo tengo' (I have), 'Yo quiero' (I want), 'Yo voy' (I go)!";
    }
  }

  return {
    reply: `${replyData.reply}\n\n🇬🇧 (${replyData.translation})`,
    audioText: replyData.reply,
    correction: detectedCorrection,
    suggestedReplies: scenarioData.suggested ?? [
      "Quiero practicar más frases.",
      "¿Cómo se dice 'where is the bathroom'?",
      "¡Gracias por la explicación!",
    ],
    scenario: safeScenario,
  };
}

const ENCOURAGEMENTS = [
  "Every mistake builds stronger neural pathways. Keep going!",
  "You are getting closer with every attempt — keep it up!",
  "Nice effort! Try the next one with confidence.",
];

/**
 * Grammar explanation for a graded exercise. Uses OpenAI when configured,
 * otherwise a deterministic explanation built from the exercise data.
 */
export async function getExerciseExplanation(
  prompt: string,
  sourceText: string,
  targetText: string,
  userAnswer: string,
  langCode: string = "es",
  options: ChatResponseOptions = {}
): Promise<ExerciseExplanation> {
  const lang = normalizeLanguageCode(langCode);
  const isCorrect = checkTypedAnswer(userAnswer, targetText);
  const languageName = LANGUAGE_NAMES[lang] ?? "this language";
  const answer = (userAnswer ?? "").trim();

  const fallback: ExerciseExplanation = {
    verdict: isCorrect ? "correct" : "incorrect",
    summary: isCorrect
      ? `Spot on! "${targetText}" is the exact natural way to express this.`
      : answer
        ? `"${answer}" is not quite right — the intended answer is "${targetText}".`
        : `The intended answer is "${targetText}".`,
    rule: prompt
      ? `${languageName} exercise: ${prompt}`
      : `In ${languageName}, word order and agreement decide meaning. Focus on the core verb and noun-adjective agreement.`,
    breakdown: (targetText ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 6)
      .map((word) => ({ word, meaning: `Part of: "${targetText}"` })),
    culturalNote: isCorrect
      ? "Native speakers appreciate polite forms like 'please' and 'thank you' in daily interactions."
      : undefined,
    encouragement: ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)],
  };

  const apiKey = options.apiKey ?? process.env.OPENAI_API_KEY;
  if (!apiKey) return fallback;

  const model = options.model ?? process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        temperature: 0.3,
        max_tokens: 350,
        messages: [
          {
            role: "system",
            content: `You are a ${languageName} grammar coach. Reply with JSON: {"rule": string, "breakdown": [{"word": string, "meaning": string}], "culturalNote": string | null, "encouragement": string}. The learner's answer was marked ${isCorrect ? "correct" : "incorrect"} by the app; be honest and encouraging.`,
          },
          {
            role: "user",
            content: `Exercise prompt: ${prompt}\nSource phrase: ${sourceText}\nCorrect answer: ${targetText}\nLearner answer: ${answer}`,
          },
        ],
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}") as Partial<ExerciseExplanation>;
      return {
        ...fallback,
        rule: typeof parsed.rule === "string" && parsed.rule ? parsed.rule : fallback.rule,
        breakdown:
          Array.isArray(parsed.breakdown) && parsed.breakdown.length > 0
            ? parsed.breakdown
            : fallback.breakdown,
        culturalNote: typeof parsed.culturalNote === "string" ? parsed.culturalNote : fallback.culturalNote,
        encouragement:
          typeof parsed.encouragement === "string" && parsed.encouragement
            ? parsed.encouragement
            : fallback.encouragement,
      };
    }
  } catch (error) {
    console.warn("OpenAI explanation failed, falling back:", error);
  }

  return fallback;
}
