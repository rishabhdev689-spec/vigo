import { users, languages, units, lessons, exercises, userLessonProgress, vocabulary, aiChatMessages } from "./schema";
import { enUnits, enLessons, enExercises, ptUnits, ptLessons, ptExercises } from "./content-en-pt";
import { zhUnits, zhLessons, zhExercises, koUnits, koLessons, koExercises } from "./content-zh-ko";
import { enExtraUnits, enExtraLessons, enExtraExercises } from "./content-en-extra";
import { progressId, vocabId } from "@/lib/game";
import { and, eq, inArray } from "drizzle-orm";

type SeedDb = ReturnType<typeof import("./index").getDb> & object;

export async function seedDatabase(db: SeedDb) {
  console.log("Seeding LingoMaster database...");

  // 1. Seed Languages
  const languageData = [
    {
      code: "es",
      name: "Spanish",
      flag: "🇪🇸",
      nativeName: "Español",
      speechCode: "es-ES",
      description: "Vibrant rhythm, global reach across 20+ countries, and melodic pronunciation.",
    },
    {
      code: "fr",
      name: "French",
      flag: "🇫🇷",
      nativeName: "Français",
      speechCode: "fr-FR",
      description: "The elegant language of art, culinary culture, diplomacy, and romance.",
    },
    {
      code: "ja",
      name: "Japanese",
      flag: "🇯🇵",
      nativeName: "日本語",
      speechCode: "ja-JP",
      description: "Explore poetic kanji, polite speech nuance, and cutting-edge culture.",
    },
    {
      code: "de",
      name: "German",
      flag: "🇩🇪",
      nativeName: "Deutsch",
      speechCode: "de-DE",
      description: "Logical compound words, precision grammar, and central European heritage.",
    },
    {
      code: "it",
      name: "Italian",
      flag: "🇮🇹",
      nativeName: "Italiano",
      speechCode: "it-IT",
      description: "Musical cadence, expressive gestures, world-renowned gastronomy, and history.",
    },
    {
      code: "en",
      name: "English",
      flag: "🇬🇧",
      nativeName: "English",
      speechCode: "en-GB",
      description: "The global lingua franca — clear grammar, rich vocabulary, and everyday conversation.",
    },
    {
      code: "pt",
      name: "Portuguese",
      flag: "🇧🇷",
      nativeName: "Português",
      speechCode: "pt-BR",
      description: "Warm, melodic Portuguese spoken across Brazil, Portugal, and beyond.",
    },
    {
      code: "zh",
      name: "Chinese",
      flag: "🇨🇳",
      nativeName: "中文",
      speechCode: "zh-CN",
      description: "Mandarin Chinese: tonal, logographic, and spoken by over a billion people.",
    },
    {
      code: "ko",
      name: "Korean",
      flag: "🇰🇷",
      nativeName: "한국어",
      speechCode: "ko-KR",
      description: "Korean: a logical, phonetic alphabet (Hangul) with rich honorific culture.",
    },
  ];

  for (const lang of languageData) {
    await db
      .insert(languages)
      .values(lang)
      .onConflictDoUpdate({ target: languages.code, set: lang });
  }

  // 2. Seed Default User
  const defaultUser = {
    id: "user_default",
    name: "Alex Learner",
    email: "alex@example.com",
    avatar: "owl",
    bio: "Learning English one lesson at a time.",
    country: "India",
    learningGoal: "Speak English confidently at work and while travelling",
    targetLanguage: "en",
    hearts: 5,
    maxHearts: 5,
    gems: 320,
    xp: 280,
    streak: 5,
    lastStreakDate: new Date().toISOString().split("T")[0],
    soundEnabled: true,
    dailyGoalXp: 50,
    league: "Sapphire League",
  };

  await db
    .insert(users)
    .values(defaultUser)
    .onConflictDoUpdate({
      target: users.id,
      // Only reset the demo baseline stats. Everything the learner saved in the
      // Profile tab (name, email, avatar, photo, bio, country, learning goal) and
      // their preferences (target language, sound, daily XP goal) are preserved
      // across restarts and re-seeds.
      set: {
        hearts: defaultUser.hearts,
        maxHearts: defaultUser.maxHearts,
        gems: defaultUser.gems,
        xp: defaultUser.xp,
        streak: defaultUser.streak,
        lastStreakDate: defaultUser.lastStreakDate,
        league: defaultUser.league,
      },
    });

  // 3. Clear and seed Units, Lessons, Exercises
  // Spanish Content
  const esUnits = [
    {
      id: "es_unit_1",
      languageCode: "es",
      unitNumber: 1,
      title: "Unit 1: Greetings & Introductions",
      description: "Master basic hellos, introducing yourself, and polite everyday courtesy.",
      color: "green",
    },
    {
      id: "es_unit_2",
      languageCode: "es",
      unitNumber: 2,
      title: "Unit 2: At the Café & Ordering",
      description: "Order drinks and snacks, ask for the bill, and express your tastes.",
      color: "amber",
    },
    {
      id: "es_unit_3",
      languageCode: "es",
      unitNumber: 3,
      title: "Unit 3: Travel & Asking Directions",
      description: "Navigate cities, find hotels, ask where things are, and take transport.",
      color: "blue",
    },
    {
      id: "es_unit_4",
      languageCode: "es",
      unitNumber: 4,
      title: "Unit 4: Daily Life & People",
      description: "Talk about your family, friends, daily schedule, and hobbies.",
      color: "purple",
    },
  ];

  for (const u of esUnits) {
    await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
  }

  // Spanish Lessons
  const esLessons = [
    // Unit 1 Lessons
    {
      id: "es_u1_l1",
      unitId: "es_unit_1",
      lessonNumber: 1,
      title: "Essential Greetings",
      topic: "greetings",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
    {
      id: "es_u1_l2",
      unitId: "es_unit_1",
      lessonNumber: 2,
      title: "Voice & Pronunciation",
      topic: "speaking_basics",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
    {
      id: "es_u1_l3",
      unitId: "es_unit_1",
      lessonNumber: 3,
      title: "Listening & Courtesy",
      topic: "courtesy",
      type: "listening",
      xpReward: 15,
      icon: "headphones",
    },
    {
      id: "es_u1_l4",
      unitId: "es_unit_1",
      lessonNumber: 4,
      title: "Unit 1 Trophy Challenge",
      topic: "checkpoint",
      type: "checkpoint",
      xpReward: 30,
      icon: "trophy",
    },

    // Unit 2 Lessons
    {
      id: "es_u2_l1",
      unitId: "es_unit_2",
      lessonNumber: 1,
      title: "Ordering Coffee & Tea",
      topic: "cafe_drinks",
      type: "reading",
      xpReward: 15,
      icon: "coffee",
    },
    {
      id: "es_u2_l2",
      unitId: "es_unit_2",
      lessonNumber: 2,
      title: "Speaking to the Waiter",
      topic: "cafe_dialogue",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
    {
      id: "es_u2_l3",
      unitId: "es_unit_2",
      lessonNumber: 3,
      title: "The Bill & Politeness",
      topic: "cafe_bill",
      type: "listening",
      xpReward: 15,
      icon: "headphones",
    },
    {
      id: "es_u2_l4",
      unitId: "es_unit_2",
      lessonNumber: 4,
      title: "Café Master Checkpoint",
      topic: "checkpoint",
      type: "checkpoint",
      xpReward: 30,
      icon: "trophy",
    },

    // Unit 3 Lessons
    {
      id: "es_u3_l1",
      unitId: "es_unit_3",
      lessonNumber: 1,
      title: "Where is the Station?",
      topic: "directions",
      type: "reading",
      xpReward: 15,
      icon: "compass",
    },
    {
      id: "es_u3_l2",
      unitId: "es_unit_3",
      lessonNumber: 2,
      title: "Hotel Check-In Speaking",
      topic: "hotel",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
    {
      id: "es_u3_l3",
      unitId: "es_unit_3",
      lessonNumber: 3,
      title: "Airport Announcements",
      topic: "airport",
      type: "listening",
      xpReward: 20,
      icon: "headphones",
    },
    {
      id: "es_u3_l4",
      unitId: "es_unit_3",
      lessonNumber: 4,
      title: "Traveler Gold Trophy",
      topic: "checkpoint",
      type: "checkpoint",
      xpReward: 35,
      icon: "trophy",
    },

    // Unit 4 Lessons
    {
      id: "es_u4_l1",
      unitId: "es_unit_4",
      lessonNumber: 1,
      title: "Family & Friends",
      topic: "family",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
    {
      id: "es_u4_l2",
      unitId: "es_unit_4",
      lessonNumber: 2,
      title: "Hobbies & Free Time",
      topic: "hobbies",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
    {
      id: "es_u4_l3",
      unitId: "es_unit_4",
      lessonNumber: 3,
      title: "Telling Stories & Time",
      topic: "time",
      type: "listening",
      xpReward: 20,
      icon: "headphones",
    },
    {
      id: "es_u4_l4",
      unitId: "es_unit_4",
      lessonNumber: 4,
      title: "Conversationalist Crown",
      topic: "checkpoint",
      type: "checkpoint",
      xpReward: 40,
      icon: "trophy",
    },
  ];

  for (const l of esLessons) {
    await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
  }

  // Exercises for Spanish Unit 1 Lesson 1 (Essential Greetings)
  const esExercises = [
    {
      id: "es_e_1_1_1",
      lessonId: "es_u1_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate this sentence to English",
      sourceText: "¡Hola! Buenos días, ¿cómo estás?",
      targetText: "Hello! Good morning, how are you?",
      audioText: "¡Hola! Buenos días, ¿cómo estás?",
      phonetic: "OH-lah! BWEH-nohs DEE-ahs, KOH-moh ehs-TAHS?",
      options: ["Hello!", "Good morning,", "how", "are", "you?", "Good evening,", "cat", "water"],
      explanation: "'¡Hola!' means Hello. 'Buenos días' is used until noon for Good morning.",
    },
    {
      id: "es_e_1_1_2",
      lessonId: "es_u1_l1",
      orderIndex: 2,
      type: "match_pairs",
      skill: "reading",
      prompt: "Match the pairs",
      sourceText: "Match Spanish greetings with their English counterparts",
      targetText: "Match correctly",
      pairs: [
        { id: "p1", left: "Hola", right: "Hello" },
        { id: "p2", left: "Buenos días", right: "Good morning" },
        { id: "p3", left: "Buenas noches", right: "Good night" },
        { id: "p4", left: "Gracias", right: "Thank you" },
      ],
      explanation: "Practice these greetings daily to sound like a friendly native speaker!",
    },
    {
      id: "es_e_1_1_3",
      lessonId: "es_u1_l1",
      orderIndex: 3,
      type: "translate_text",
      skill: "writing",
      prompt: "Type in Spanish: 'Good morning'",
      sourceText: "Good morning",
      targetText: "Buenos días",
      audioText: "Buenos días",
      options: ["Buenos", "días", "tardes", "Hola"],
      explanation: "Remember that 'días' is masculine, so we say 'Buenos' not 'Buenas'.",
    },
    {
      id: "es_e_1_1_4",
      lessonId: "es_u1_l1",
      orderIndex: 4,
      type: "fill_blank",
      skill: "reading",
      prompt: "Complete the sentence with the correct greeting:",
      sourceText: "Mucho ______, me llamo Carlos.",
      targetText: "gusto",
      audioText: "Mucho gusto, me llamo Carlos.",
      options: ["gusto", "agua", "noche", "adiós"],
      explanation: "'Mucho gusto' translates directly to 'Pleased to meet you' or 'Nice to meet you'.",
    },

    // Lesson 1.2: Speaking & Voice
    {
      id: "es_e_1_2_1",
      lessonId: "es_u1_l2",
      orderIndex: 1,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak this sentence clearly into your microphone:",
      sourceText: "Hola, mucho gusto en conocerte.",
      targetText: "Hola, mucho gusto en conocerte.",
      audioText: "Hola, mucho gusto en conocerte.",
      phonetic: "OH-lah, MOO-choh GOOS-toh ehn koh-noh-SEHR-teh",
      explanation: "Pronounce the 'h' in 'Hola' silently, and give 'gusto' a soft 'g' sound.",
    },
    {
      id: "es_e_1_2_2",
      lessonId: "es_u1_l2",
      orderIndex: 2,
      type: "listening",
      skill: "listening",
      prompt: "Listen carefully and choose the correct sentence you hear:",
      sourceText: "¿De dónde eres tú?",
      targetText: "Where are you from?",
      audioText: "¿De dónde eres tú?",
      options: ["Where are you from?", "What is your name?", "How old are you?", "Where are you going?"],
      explanation: "'¿De dónde eres tú?' asks for someone's place of origin in informal Spanish.",
    },
    {
      id: "es_e_1_2_3",
      lessonId: "es_u1_l2",
      orderIndex: 3,
      type: "speaking",
      skill: "speaking",
      prompt: "Say in Spanish: 'Yo soy de España'",
      sourceText: "Yo soy de España",
      targetText: "Yo soy de España",
      audioText: "Yo soy de España",
      phonetic: "Yoh soy deh ehs-PAHN-yah",
      explanation: "Notice the 'ñ' in España sounds like the 'ny' in 'canyon'.",
    },
    {
      id: "es_e_1_2_4",
      lessonId: "es_u1_l2",
      orderIndex: 4,
      type: "word_bank",
      skill: "writing",
      prompt: "Translate to Spanish: 'I am well, thank you'",
      sourceText: "I am well, thank you",
      targetText: "Estoy bien, gracias",
      audioText: "Estoy bien, gracias",
      options: ["Estoy", "bien,", "gracias", "mal", "Hola", "por favor", "amigo"],
      explanation: "Use 'Estoy' (from estar) for feelings and health conditions.",
    },

    // Lesson 1.3: Courtesy & Listening
    {
      id: "es_e_1_3_1",
      lessonId: "es_u1_l3",
      orderIndex: 1,
      type: "listening",
      skill: "listening",
      prompt: "Tap what you hear:",
      sourceText: "Por favor y muchas gracias",
      targetText: "Por favor y muchas gracias",
      audioText: "Por favor y muchas gracias",
      options: ["Por favor", "y", "muchas", "gracias", "de nada", "perdón"],
      explanation: "'Por favor' = Please. 'Muchas gracias' = Thank you very much.",
    },
    {
      id: "es_e_1_3_2",
      lessonId: "es_u1_l3",
      orderIndex: 2,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate to English: 'De nada, que tengas un buen día'",
      sourceText: "De nada, que tengas un buen día",
      targetText: "You are welcome, have a nice day",
      audioText: "De nada, que tengas un buen día",
      options: ["You are welcome,", "have", "a", "nice", "day", "see you later", "goodnight", "please"],
      explanation: "'De nada' is the standard polite reply to 'gracias'.",
    },
    {
      id: "es_e_1_3_3",
      lessonId: "es_u1_l3",
      orderIndex: 3,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak into your mic: 'Perdón, ¿puedes ayudarme?'",
      sourceText: "Perdón, ¿puedes ayudarme?",
      targetText: "Perdón, ¿puedes ayudarme?",
      audioText: "Perdón, ¿puedes ayudarme?",
      phonetic: "Pehr-DOHN, PWEH-dehs ah-yoo-DAHR-meh?",
      explanation: "A polite way to get someone's attention when you need assistance.",
    },

    // Lesson 1.4: Unit 1 Checkpoint
    {
      id: "es_e_1_4_1",
      lessonId: "es_u1_l4",
      orderIndex: 1,
      type: "match_pairs",
      skill: "reading",
      prompt: "Unit 1 Trophy Match! Connect all greetings:",
      sourceText: "Review vocabulary",
      targetText: "Match pairs",
      pairs: [
        { id: "c1", left: "Hasta luego", right: "See you later" },
        { id: "c2", left: "Mucho gusto", right: "Nice to meet you" },
        { id: "c3", left: "¿Cómo te llamas?", right: "What is your name?" },
        { id: "c4", left: "Me llamo...", right: "My name is..." },
      ],
      explanation: "You're mastering essential introductions like a pro!",
    },
    {
      id: "es_e_1_4_2",
      lessonId: "es_u1_l4",
      orderIndex: 2,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak clearly: '¡Hola a todos, bienvenidos!'",
      sourceText: "¡Hola a todos, bienvenidos!",
      targetText: "¡Hola a todos, bienvenidos!",
      audioText: "¡Hola a todos, bienvenidos!",
      phonetic: "OH-lah ah TOH-dohs, bee-ehn-veh-NEE-dohs!",
      explanation: "'Bienvenidos' welcomes a group. You nailed the checkpoint challenge!",
    },

    // Unit 2 Lesson 1: Ordering Coffee & Tea
    {
      id: "es_e_2_1_1",
      lessonId: "es_u2_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate to English: 'Quiero un café con leche, por favor'",
      sourceText: "Quiero un café con leche, por favor",
      targetText: "I want a coffee with milk, please",
      audioText: "Quiero un café con leche, por favor",
      options: ["I want", "a", "coffee", "with", "milk,", "please", "tea", "sugar", "bread"],
      explanation: "'Un café con leche' is the iconic Spanish espresso with steamed milk.",
    },
    {
      id: "es_e_2_1_2",
      lessonId: "es_u2_l1",
      orderIndex: 2,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak this cafe order aloud:",
      sourceText: "¿Tiene usted un té verde sin azúcar?",
      targetText: "¿Tiene usted un té verde sin azúcar?",
      audioText: "¿Tiene usted un té verde sin azúcar?",
      phonetic: "TYEH-neh oos-TEHD oon teh VEHR-deh seen ah-SOO-kahr?",
      explanation: "'Usted' is the formal respectful address used with café staff and elders.",
    },
    {
      id: "es_e_2_1_3",
      lessonId: "es_u2_l1",
      orderIndex: 3,
      type: "listening",
      skill: "listening",
      prompt: "Listen and choose the item ordered:",
      sourceText: "Una taza de chocolate caliente y un cruasán.",
      targetText: "A cup of hot chocolate and a croissant.",
      audioText: "Una taza de chocolate caliente y un cruasán.",
      options: [
        "A cup of hot chocolate and a croissant.",
        "A glass of cold water and a cookie.",
        "A cup of black tea with lemon.",
        "A sandwich with cheese.",
      ],
      explanation: "Spanish hot chocolate is famously thick and served with churros or croissants!",
    },
    {
      id: "es_e_2_1_4",
      lessonId: "es_u2_l1",
      orderIndex: 4,
      type: "translate_text",
      skill: "writing",
      prompt: "Type in Spanish: 'La cuenta, por favor'",
      sourceText: "The check, please",
      targetText: "La cuenta, por favor",
      audioText: "La cuenta, por favor",
      options: ["La", "cuenta,", "por", "favor", "mesa", "carta"],
      explanation: "Say 'La cuenta, por favor' when you are ready to pay at any Spanish restaurant.",
    },
  ];

  for (const ex of esExercises) {
    await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
  }

  // French Units & Lessons
  const frUnits = [
    {
      id: "fr_unit_1",
      languageCode: "fr",
      unitNumber: 1,
      title: "Unité 1 : Salutations & Bienvenue",
      description: "Master Bonjour, introducing yourself, and French polite elegance.",
      color: "green",
    },
    {
      id: "fr_unit_2",
      languageCode: "fr",
      unitNumber: 2,
      title: "Unité 2 : Au Café Parisien",
      description: "Order un café, croissants, and chat with Parisian waiters.",
      color: "amber",
    },
  ];

  for (const u of frUnits) {
    await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
  }

  const frLessons = [
    {
      id: "fr_u1_l1",
      unitId: "fr_unit_1",
      lessonNumber: 1,
      title: "Bonjour & Comment ça va ?",
      topic: "greetings",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
    {
      id: "fr_u1_l2",
      unitId: "fr_unit_1",
      lessonNumber: 2,
      title: "Pronunciation & French Voice",
      topic: "speaking",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
    {
      id: "fr_u1_l3",
      unitId: "fr_unit_1",
      lessonNumber: 3,
      title: "Polite Parisian Phrases",
      topic: "courtesy",
      type: "listening",
      xpReward: 15,
      icon: "headphones",
    },
    {
      id: "fr_u1_l4",
      unitId: "fr_unit_1",
      lessonNumber: 4,
      title: "Trophée de l'Unité 1",
      topic: "checkpoint",
      type: "checkpoint",
      xpReward: 30,
      icon: "trophy",
    },
  ];

  for (const l of frLessons) {
    await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
  }

  const frExercises = [
    {
      id: "fr_e_1_1_1",
      lessonId: "fr_u1_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate this sentence to English",
      sourceText: "Bonjour ! Comment allez-vous aujourd'hui ?",
      targetText: "Hello! How are you doing today?",
      audioText: "Bonjour ! Comment allez-vous aujourd'hui ?",
      phonetic: "Bohn-zhoor! Koh-mahn tah-lay-voo oh-zhoor-dwee?",
      options: ["Hello!", "How", "are", "you", "doing", "today?", "cat", "goodbye", "yesterday"],
      explanation: "'Comment allez-vous' is polite/formal French for 'How are you?'.",
    },
    {
      id: "fr_e_1_1_2",
      lessonId: "fr_u1_l1",
      orderIndex: 2,
      type: "match_pairs",
      skill: "reading",
      prompt: "Match French & English pairs",
      sourceText: "Pair match",
      targetText: "Match correctly",
      pairs: [
        { id: "fp1", left: "Bonjour", right: "Hello / Good morning" },
        { id: "fp2", left: "Merci beaucoup", right: "Thank you very much" },
        { id: "fp3", left: "S'il vous plaît", right: "Please" },
        { id: "fp4", left: "Au revoir", right: "Goodbye" },
      ],
      explanation: "Notice the nasal sound in 'bon' and 'bien'.",
    },
    {
      id: "fr_e_1_1_3",
      lessonId: "fr_u1_l1",
      orderIndex: 3,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak into your mic: 'Enchanté, je m'appelle Sophie.'",
      sourceText: "Enchanté, je m'appelle Sophie.",
      targetText: "Enchanté, je m'appelle Sophie.",
      audioText: "Enchanté, je m'appelle Sophie.",
      phonetic: "Ahn-shahn-TAY, zhuh mah-PELL Soh-FEE",
      explanation: "'Enchanté' literally means 'Enchanted', meaning 'Delighted to meet you'.",
    },
    {
      id: "fr_e_1_1_4",
      lessonId: "fr_u1_l1",
      orderIndex: 4,
      type: "listening",
      skill: "listening",
      prompt: "Listen and tap what you hear:",
      sourceText: "Très bien, merci et vous ?",
      targetText: "Très bien, merci et vous ?",
      audioText: "Très bien, merci et vous ?",
      options: ["Très bien,", "merci", "et", "vous ?", "non", "pardon", "oui"],
      explanation: "The 's' in 'très' is silent unless followed by a vowel.",
    },
  ];

  for (const ex of frExercises) {
    await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
  }

  // Japanese Units & Lessons
  const jaUnits = [
    {
      id: "ja_unit_1",
      languageCode: "ja",
      unitNumber: 1,
      title: "Unit 1: First Words & Greetings (あいさつ)",
      description: "Learn Konnichiwa, Arigatou, bowing etiquette, and polite Japanese.",
      color: "rose",
    },
  ];

  for (const u of jaUnits) {
    await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
  }

  const jaLessons = [
    {
      id: "ja_u1_l1",
      unitId: "ja_unit_1",
      lessonNumber: 1,
      title: "Konnichiwa & Basics",
      topic: "greetings",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
    {
      id: "ja_u1_l2",
      unitId: "ja_unit_1",
      lessonNumber: 2,
      title: "Polite Speech & Listening",
      topic: "listening",
      type: "listening",
      xpReward: 20,
      icon: "headphones",
    },
  ];

  for (const l of jaLessons) {
    await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
  }

  const jaExercises = [
    {
      id: "ja_e_1_1_1",
      lessonId: "ja_u1_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate to English: こんにちは、お元気ですか？",
      sourceText: "こんにちは、お元気ですか？",
      targetText: "Hello, how are you?",
      audioText: "こんにちは、お元気ですか？",
      phonetic: "Konnichiwa, o-genki desu ka?",
      options: ["Hello,", "how", "are", "you?", "cat", "goodbye", "water", "yes"],
      explanation: "Konnichiwa is the standard daytime greeting. 'O-genki desu ka?' asks about health/wellbeing.",
    },
    {
      id: "ja_e_1_1_2",
      lessonId: "ja_u1_l1",
      orderIndex: 2,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak in Japanese: 'はじめまして、よろしくお願いします。'",
      sourceText: "はじめまして、よろしくお願いします。",
      targetText: "はじめまして、よろしくお願いします。",
      audioText: "はじめまして、よろしくお願いします。",
      phonetic: "Hajimemashite, yoroshiku onegaishimasu.",
      explanation: "The essential phrase when introducing yourself to someone new in Japan!",
    },
    {
      id: "ja_e_1_1_3",
      lessonId: "ja_u1_l1",
      orderIndex: 3,
      type: "match_pairs",
      skill: "reading",
      prompt: "Match Japanese characters with English meaning:",
      sourceText: "Match Japanese vocabulary",
      targetText: "Match correctly",
      pairs: [
        { id: "jp1", left: "ありがとう (Arigatou)", right: "Thank you" },
        { id: "jp2", left: "さようなら (Sayounara)", right: "Goodbye" },
        { id: "jp3", left: "すみません (Sumimasen)", right: "Excuse me" },
        { id: "jp4", left: "はい (Hai)", right: "Yes" },
      ],
      explanation: "'Sumimasen' is extraordinarily versatile: it means excuse me, thank you, and sorry!",
    },
  ];

  for (const ex of jaExercises) {
    await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
  }

  // German & Italian units
  const deUnits = [
    {
      id: "de_unit_1",
      languageCode: "de",
      unitNumber: 1,
      title: "Einheit 1: Hallo & Begrüßung",
      description: "Master everyday German greetings, Bitte, and Danke schön.",
      color: "blue",
    },
  ];
  for (const u of deUnits) {
    await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
  }

  const deLessons = [
    {
      id: "de_u1_l1",
      unitId: "de_unit_1",
      lessonNumber: 1,
      title: "Guten Tag & Wie geht's?",
      topic: "greetings",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
    {
      id: "de_u1_l2",
      unitId: "de_unit_1",
      lessonNumber: 2,
      title: "Sprechen & Aussprache",
      topic: "speaking",
      type: "speaking",
      xpReward: 20,
      icon: "mic",
    },
  ];
  for (const l of deLessons) {
    await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
  }

  const deExercises = [
    {
      id: "de_e_1_1_1",
      lessonId: "de_u1_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate to English: 'Guten Tag! Wie geht es Ihnen?'",
      sourceText: "Guten Tag! Wie geht es Ihnen?",
      targetText: "Good day! How are you?",
      audioText: "Guten Tag! Wie geht es Ihnen?",
      phonetic: "GOO-ten TAHK! Vee gayt ess EE-nen?",
      options: ["Good day!", "How", "are", "you?", "night", "water", "bread", "bye"],
      explanation: "'Guten Tag' is the polite standard German greeting used throughout the day.",
    },
    {
      id: "de_e_1_1_2",
      lessonId: "de_u1_l1",
      orderIndex: 2,
      type: "speaking",
      skill: "speaking",
      prompt: "Speak clearly into your microphone:",
      sourceText: "Danke schön, sehr gerne!",
      targetText: "Danke schön, sehr gerne!",
      audioText: "Danke schön, sehr gerne!",
      phonetic: "DAHN-kuh shurn, zayr GEHR-nuh!",
      explanation: "'Sehr gerne' translates to 'With pleasure' or 'Gladly'.",
    },
  ];
  for (const ex of deExercises) {
    await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
  }

  // Italian Unit
  const itUnits = [
    {
      id: "it_unit_1",
      languageCode: "it",
      unitNumber: 1,
      title: "Unità 1: Ciao e Piacere!",
      description: "Learn vibrant Italian salutations, ordering espresso, and gelato.",
      color: "amber",
    },
  ];
  for (const u of itUnits) {
    await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
  }

  const itLessons = [
    {
      id: "it_u1_l1",
      unitId: "it_unit_1",
      lessonNumber: 1,
      title: "Ciao & Buongiorno",
      topic: "greetings",
      type: "reading",
      xpReward: 15,
      icon: "book",
    },
  ];
  for (const l of itLessons) {
    await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
  }

  const itExercises = [
    {
      id: "it_e_1_1_1",
      lessonId: "it_u1_l1",
      orderIndex: 1,
      type: "word_bank",
      skill: "reading",
      prompt: "Translate to English: 'Ciao! Piacere di conoscerti.'",
      sourceText: "Ciao! Piacere di conoscerti.",
      targetText: "Hi! Nice to meet you.",
      audioText: "Ciao! Piacere di conoscerti.",
      phonetic: "CHOW! Pyah-CHEH-reh dee koh-noh-SHEHR-tee",
      options: ["Hi!", "Nice", "to", "meet", "you.", "Goodbye", "morning", "coffee"],
      explanation: "'Ciao' works for both hello and goodbye among friends in Italy!",
    },
  ];
  for (const ex of itExercises) {
    await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
  }

  // English, Portuguese, Chinese & Korean content (content-en-pt.ts / content-zh-ko.ts)
  const extraLanguages: {
    code: string;
    name: string;
    units: any[];
    lessons: any[];
    exercises: any[];
  }[] = [
    {
      code: "en",
      name: "English",
      units: [...enUnits, ...enExtraUnits],
      lessons: [...enLessons, ...enExtraLessons],
      exercises: [...enExercises, ...enExtraExercises],
    },
    { code: "pt", name: "Portuguese", units: ptUnits, lessons: ptLessons, exercises: ptExercises },
    { code: "zh", name: "Chinese", units: zhUnits, lessons: zhLessons, exercises: zhExercises },
    { code: "ko", name: "Korean", units: koUnits, lessons: koLessons, exercises: koExercises },
  ];

  for (const lang of extraLanguages) {
    for (const u of lang.units) {
      await db.insert(units).values(u).onConflictDoUpdate({ target: units.id, set: u });
    }
    for (const l of lang.lessons) {
      await db.insert(lessons).values(l).onConflictDoUpdate({ target: lessons.id, set: l });
    }
    for (const ex of lang.exercises) {
      await db.insert(exercises).values(ex).onConflictDoUpdate({ target: exercises.id, set: ex });
    }
    console.log(`Seeded ${lang.name}: ${lang.units.length} units, ${lang.lessons.length} lessons, ${lang.exercises.length} exercises`);
  }

  // 4. Seed User Progress
  // Alex has completed the first English lesson with 3 stars; the next lesson is
  // unlocked. (The Spanish track starts at lesson 1 — the old Spanish progress rows
  // are removed below so switching tracks shows a clean path.)
  // Deterministic ids shared with the API (progressId) so completions update
  // the same row instead of creating a duplicate.
  await db
    .insert(userLessonProgress)
    .values({
      id: progressId("user_default", "en_u1_l1"),
      userId: "user_default",
      lessonId: "en_u1_l1",
      status: "completed",
      stars: 3,
      completedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userLessonProgress.id,
      set: { status: "completed", stars: 3, completedAt: new Date() },
    });

  await db
    .insert(userLessonProgress)
    .values({
      id: progressId("user_default", "en_u1_l2"),
      userId: "user_default",
      lessonId: "en_u1_l2",
      status: "unlocked",
      stars: 0,
    })
    .onConflictDoNothing();

  // Remove the old Spanish starter progress rows (pre-English default) so the
  // Spanish track also starts clean for existing demo databases.
  await db
    .delete(userLessonProgress)
    .where(
      and(
        eq(userLessonProgress.userId, "user_default"),
        inArray(userLessonProgress.lessonId, ["es_u1_l1", "es_u1_l2"])
      )
    );

  // 5. Seed Vocabulary Bank
  const initialVocab = [
    {
      id: vocabId("user_default", "es", "Hola"),
      userId: "user_default",
      languageCode: "es",
      term: "Hola",
      translation: "Hello",
      partOfSpeech: "phrase",
      example: "¡Hola! ¿Cómo estás?",
      mastery: 5,
    },
    {
      id: vocabId("user_default", "es", "Buenos días"),
      userId: "user_default",
      languageCode: "es",
      term: "Buenos días",
      translation: "Good morning",
      partOfSpeech: "phrase",
      example: "Buenos días a todos.",
      mastery: 4,
    },
    {
      id: vocabId("user_default", "es", "Por favor"),
      userId: "user_default",
      languageCode: "es",
      term: "Por favor",
      translation: "Please",
      partOfSpeech: "phrase",
      example: "Un agua, por favor.",
      mastery: 5,
    },
    {
      id: vocabId("user_default", "es", "Gracias"),
      userId: "user_default",
      languageCode: "es",
      term: "Gracias",
      translation: "Thank you",
      partOfSpeech: "phrase",
      example: "Muchas gracias por tu ayuda.",
      mastery: 5,
    },
    {
      id: vocabId("user_default", "es", "Café con leche"),
      userId: "user_default",
      languageCode: "es",
      term: "Café con leche",
      translation: "Coffee with milk",
      partOfSpeech: "noun",
      example: "Quiero un café con leche caliente.",
      mastery: 3,
    },
    {
      id: vocabId("user_default", "es", "La cuenta"),
      userId: "user_default",
      languageCode: "es",
      term: "La cuenta",
      translation: "The check / bill",
      partOfSpeech: "noun",
      example: "¿Me trae la cuenta, por favor?",
      mastery: 3,
    },
    {
      id: vocabId("user_default", "en", "Hello"),
      userId: "user_default",
      languageCode: "en",
      term: "Hello",
      translation: "Hello",
      partOfSpeech: "phrase",
      example: "Hello! How are you?",
      mastery: 3,
    },
    {
      id: vocabId("user_default", "en", "Thank you"),
      userId: "user_default",
      languageCode: "en",
      term: "Thank you",
      translation: "Thank you",
      partOfSpeech: "phrase",
      example: "Thank you very much for your help.",
      mastery: 2,
    },
    {
      id: vocabId("user_default", "pt", "Olá"),
      userId: "user_default",
      languageCode: "pt",
      term: "Olá",
      translation: "Hello",
      partOfSpeech: "phrase",
      example: "Olá! Tudo bem?",
      mastery: 2,
    },
    {
      id: vocabId("user_default", "zh", "你好"),
      userId: "user_default",
      languageCode: "zh",
      term: "你好",
      translation: "Hello",
      partOfSpeech: "phrase",
      example: "你好！你好吗？",
      mastery: 2,
    },
    {
      id: vocabId("user_default", "ko", "안녕하세요"),
      userId: "user_default",
      languageCode: "ko",
      term: "안녕하세요",
      translation: "Hello",
      partOfSpeech: "phrase",
      example: "안녕하세요! 잘 지내요?",
      mastery: 2,
    },
  ];

  for (const v of initialVocab) {
    await db
      .insert(vocabulary)
      .values(v)
      .onConflictDoUpdate({
        target: vocabulary.id,
        set: { translation: v.translation, partOfSpeech: v.partOfSpeech, example: v.example, mastery: v.mastery },
      });
  }

  // 6. Seed Initial Welcome AI Chat Message
  const initialChat = {
    id: "chat_msg_welcome",
    userId: "user_default",
    languageCode: "es",
    scenario: "free_chat",
    role: "assistant",
    content:
      "¡Hola! Soy tu asistente de idiomas personal LingoAI 🦉. I am your 24/7 personal language coach! You can practice speaking, chat in real-life roleplays like ordering coffee or booking a hotel, ask me to explain any grammar rule, or get pronunciation feedback. What would you like to practice today?",
    audioText: "¡Hola! Soy tu asistente de idiomas personal LingoAI. ¿Qué te gustaría practicar hoy?",
    createdAt: new Date(),
  };

  await db.insert(aiChatMessages).values(initialChat).onConflictDoNothing();

  console.log("Database seeded successfully with all languages, lessons, and interactive exercises!");
}
