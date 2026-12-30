"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Send,
  Volume2,
  Mic,
  MicOff,
  Sparkles,
  Coffee,
  Building,
  Activity,
  MessageSquare,
  RefreshCw,
  Lightbulb,
} from "lucide-react";
import { sounds } from "@/lib/sound";
import { speakText, SpeechRecognitionSession } from "@/lib/native-speech";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  correction?: string | null;
  audioText?: string | null;
}

interface AITutorViewProps {
  languageCode: string;
  speechCode: string;
}

const SCENARIOS = [
  {
    id: "cafe_order",
    title: "At the Café",
    icon: Coffee,
    badge: "Roleplay",
    desc: "Order coffee & snacks, chat with the barista, and ask for the check.",
    color: "from-amber-500 to-orange-500",
  },
  {
    id: "hotel_checkin",
    title: "Hotel Check-In",
    icon: Building,
    badge: "Travel",
    desc: "Check in with the receptionist, ask for amenities, and request Wi-Fi.",
    color: "from-blue-500 to-sky-500",
  },
  {
    id: "speaking_coach",
    title: "Accent & Speech Coach",
    icon: Mic,
    badge: "Pronunciation",
    desc: "Work on rolling 'r's, vowel clarity, mouth rhythm, and accent tips.",
    color: "from-rose-500 to-pink-500",
  },
  {
    id: "grammar_doctor",
    title: "Grammar Doctor",
    icon: Activity,
    badge: "Rules Clinic",
    desc: "Ask any question about verb conjugations, ser vs estar, and syntax.",
    color: "from-emerald-500 to-teal-500",
  },
  {
    id: "free_chat",
    title: "Free Polyglot Chat",
    icon: MessageSquare,
    badge: "Conversation",
    desc: "Have a casual back-and-forth chat about your day, hobbies, and plans.",
    color: "from-purple-500 to-indigo-500",
  },
];

/**
 * First message shown in a fresh chat, in the learner's target language.
 * Kept in sync with the AI tutor scenarios (cafe_order, hotel_checkin,
 * speaking_coach, grammar_doctor, free_chat).
 */
const OPENING_GREETINGS: Record<string, Record<string, string>> = {
  es: {
    cafe_order: "¡Hola! Bienvenido al Café Sol ☕. ¿Qué le gustaría tomar hoy?",
    hotel_checkin: "¡Buenas tardes! Bienvenido al Hotel Gran Vía 🏨. ¿Tiene una reserva con nosotros?",
    speaking_coach: "¡Hola! Soy tu Speaking Coach 🎙️. Envíame cualquier frase o toca el micrófono para practicar tu acento.",
    grammar_doctor: "¡Hola! Soy el Doctor de Gramática 🩺. Pregúntame sobre ser vs estar, tiempos verbales o reglas difíciles.",
    free_chat: "¡Hola! ¿Cómo estás hoy? Charlemos un rato. ¿Qué tienes en mente?",
  },
  en: {
    cafe_order: "Hi there! Welcome to the Riverside Café ☕. What can I get for you today?",
    hotel_checkin: "Good afternoon! Welcome to the Harbour Hotel 🏨. Do you have a reservation with us?",
    speaking_coach: "Hi! I'm your speaking coach 🎙️. Send me any English phrase or tap the mic to practise your accent.",
    grammar_doctor: "Hello! I'm your grammar doctor 🩺. Ask me about tenses, articles or tricky word order.",
    free_chat: "Hey! How's it going today? Let's have a chat — what's on your mind?",
  },
  fr: {
    cafe_order: "Bonjour ! Bienvenue au Café Parisien ☕. Que désirez-vous commander aujourd'hui ?",
    hotel_checkin: "Bonjour ! Bienvenue à l'Hôtel Lumière 🏨. Avez-vous une réservation ?",
    speaking_coach: "Salut ! Je suis ton coach de prononciation 🎙️. Envoie-moi une phrase ou touche le micro.",
    grammar_doctor: "Bonjour ! Bienvenue à la clinique de grammaire 🩺. Pose-moi tes questions sur les temps ou les articles.",
    free_chat: "Salut ! Comment vas-tu aujourd'hui ? De quoi veux-tu parler ?",
  },
  ja: {
    cafe_order: "いらっしゃいませ！カフェ・サクラへようこそ ☕。ご注文は何になさいますか？",
    hotel_checkin: "いらっしゃいませ。ホテル・ソラへようこそ 🏨。ご予約はございますか？",
    speaking_coach: "こんにちは！発音コーチです 🎙️。フレーズを送るか、マイクを押して練習しましょう。",
    grammar_doctor: "こんにちは！文法クリニックへようこそ 🩺。文法の質問をどうぞ。",
    free_chat: "こんにちは！お元気ですか？今日は何を話しましょうか？",
  },
  de: {
    cafe_order: "Guten Tag! Willkommen im Café Berlin ☕. Was darf ich Ihnen bringen?",
    hotel_checkin: "Guten Tag! Willkommen im Hotel Mitte 🏨. Haben Sie eine Reservierung?",
    speaking_coach: "Hallo! Ich bin dein Aussprache-Coach 🎙️. Schick mir einen Satz oder tippe auf das Mikrofon.",
    grammar_doctor: "Hallo! Willkommen in der Grammatik-Klinik 🩺. Frag mich alles über Zeiten, Artikel oder Wortstellung.",
    free_chat: "Hallo! Wie geht es dir heute? Worüber möchtest du sprechen?",
  },
  it: {
    cafe_order: "Buongiorno! Benvenuto al Caffè Roma ☕. Cosa desidera oggi?",
    hotel_checkin: "Buon pomeriggio! Benvenuto all'Hotel Roma 🏨. Ha una prenotazione?",
    speaking_coach: "Ciao! Sono il tuo coach di pronuncia 🎙️. Mandami una frase o tocca il microfono.",
    grammar_doctor: "Ciao! Benvenuto nella clinica di grammatica 🩺. Chiedimi pure di tempi, articoli o preposizioni.",
    free_chat: "Ciao! Come stai oggi? Di cosa vuoi parlare?",
  },
  pt: {
    cafe_order: "Olá! Bem-vindo ao Café Paulista ☕. O que deseja tomar hoje?",
    hotel_checkin: "Boa tarde! Bem-vindo ao Hotel Atlântico 🏨. O senhor tem reserva conosco?",
    speaking_coach: "Oi! Sou seu treinador de fala 🎙️. Me mande uma frase ou aperte o microfone para praticar.",
    grammar_doctor: "Olá! Bem-vindo à Clínica de Gramática 🩺. Pode perguntar sobre verbos, gênero ou preposições.",
    free_chat: "Oi! Como você está hoje? Sobre o que quer conversar?",
  },
  zh: {
    cafe_order: "你好！欢迎来到茶与咖啡 ☕。您想喝点什么？",
    hotel_checkin: "下午好！欢迎入住海景酒店 🏨。请问您有预订吗？",
    speaking_coach: "你好！我是你的普通话发音教练 🎙️。发一句中文给我，或者点麦克风开始练习。",
    grammar_doctor: "你好！欢迎来到语法诊所 🩺。可以问我量词、时态或语序的问题。",
    free_chat: "你好！你今天怎么样？想聊点什么？",
  },
  ko: {
    cafe_order: "안녕하세요! 서울 카페 ☕에 오신 것을 환영합니다. 무엇을 드릴까요?",
    hotel_checkin: "안녕하세요! 한강 호텔 🏨에 오신 것을 환영합니다. 예약하셨나요?",
    speaking_coach: "안녕하세요! 저는 한국어 발음 코치 🎙️예요. 문장을 보내거나 마이크를 눌러 연습해 보세요.",
    grammar_doctor: "안녕하세요! 문법 진료소 🩺에 오신 것을 환영합니다. 궁금한 점을 물어보세요.",
    free_chat: "안녕하세요! 오늘 기분이 어때요? 어떤 이야기를 나눌까요?",
  },
};

function openingGreeting(languageCode: string, scenario: string): string {
  const byLang = OPENING_GREETINGS[languageCode] ?? OPENING_GREETINGS.es;
  return byLang[scenario] ?? byLang.free_chat ?? OPENING_GREETINGS.es.free_chat;
}

/** Starter chips shown before the learner has sent a message. */
const OPENING_SUGGESTIONS: Record<string, string[]> = {
  es: ["¡Hola! Buenos días.", "Quiero un café con leche, por favor.", "¿Me puede ayudar?"],
  en: ["Hi there! How are you?", "Could I have a coffee, please?", "Can you help me practise English?"],
  fr: ["Bonjour ! Comment ça va ?", "Je voudrais un café, s'il vous plaît.", "Pouvez-vous m'aider ?"],
  ja: ["こんにちは！", "コーヒーをください。", "日本語を練習したいです。"],
  de: ["Hallo! Wie geht's?", "Ich möchte einen Kaffee, bitte.", "Können Sie mir helfen?"],
  it: ["Ciao! Come stai?", "Vorrei un caffè, per favore.", "Mi può aiutare?"],
  pt: ["Oi! Tudo bem?", "Quero um café, por favor.", "Você pode me ajudar?"],
  zh: ["你好！", "我想要一杯咖啡。", "你能帮我练习中文吗？"],
  ko: ["안녕하세요!", "커피 한 잔 주세요.", "한국어를 연습하고 싶어요."],
};

function openingSuggestions(languageCode: string): string[] {
  return OPENING_SUGGESTIONS[languageCode] ?? OPENING_SUGGESTIONS.es;
}

export function AITutorView({ languageCode, speechCode }: AITutorViewProps) {
  const [activeScenario, setActiveScenario] = useState("cafe_order");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const speechSessionRef = useRef<SpeechRecognitionSession | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const messageSeqRef = useRef(0);

  // Unique, render-safe client message ids (previously Date.now() was evaluated
  // during render, which is impure and violates React's rules).
  const nextClientMessageId = (prefix: string) => {
    messageSeqRef.current += 1;
    return `${prefix}_${messageSeqRef.current}`;
  };

  // Load chat messages when scenario or language changes
  useEffect(() => {
    async function loadChat() {
      try {
        setLoading(true);
        const res = await fetch(`/api/ai/chat?scenario=${activeScenario}&language=${languageCode}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.length > 0) {
            setMessages(data);
          } else {
            // Initial greeting based on language + scenario
            const greeting = openingGreeting(languageCode, activeScenario);

            setMessages([
              {
                id: "initial_welcome",
                role: "assistant",
                content: `${greeting}\n\n🇬🇧 (Welcome! I am your 24/7 AI tutor. Tap the speaker to hear me speak!)`,
                audioText: greeting,
              },
            ]);
            setSuggestedReplies(openingSuggestions(languageCode));
          }
        }
      } catch (err) {
        console.error("Chat load error:", err);
      } finally {
        setLoading(false);
      }
    }
    loadChat();
  }, [activeScenario, languageCode]);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Microphone toggle for speech input
  const toggleRecording = () => {
    sounds.playClick();
    if (isRecording) {
      if (speechSessionRef.current) speechSessionRef.current.stop();
      setIsRecording(false);
      return;
    }

    setIsRecording(true);
    const session = new SpeechRecognitionSession(
      speechCode,
      (res) => {
        setInputText(res.transcript);
        if (res.isFinal) {
          setIsRecording(false);
        }
      },
      (err) => {
        console.warn("Speech error:", err);
        setIsRecording(false);
      }
    );
    speechSessionRef.current = session;
    session.start();
  };

  // Send message to AI Tutor
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || loading) return;

    sounds.playClick();
    const userMsg: ChatMessage = {
      id: nextClientMessageId("client_user"),
      role: "user",
      content: text,
      audioText: text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          scenario: activeScenario,
          languageCode,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const asstMsg: ChatMessage = {
          id: data.id || nextClientMessageId("asst"),
          role: "assistant",
          content: data.reply,
          correction: data.correction,
          audioText: data.audioText,
        };
        setMessages((prev) => [...prev, asstMsg]);
        sounds.playCorrect();

        // Speak reply automatically
        if (data.audioText) {
          speakText(data.audioText, speechCode);
        }

        if (data.suggestedReplies && Array.isArray(data.suggestedReplies)) {
          setSuggestedReplies(data.suggestedReplies);
        }
      }
    } catch (err) {
      console.error("AI send error:", err);
    } finally {
      setLoading(false);
    }
  };

  const currentScenario = SCENARIOS.find((s) => s.id === activeScenario) || SCENARIOS[0];

  return (
    <div className="max-w-4xl mx-auto py-4 px-4 h-[calc(100vh-100px)] flex flex-col">
      {/* Top Scenarios Carousel */}
      <div className="mb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {SCENARIOS.map((sc) => {
            const Icon = sc.icon;
            const isSelected = activeScenario === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => {
                  sounds.playClick();
                  setActiveScenario(sc.id);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl font-black text-xs uppercase tracking-wider shrink-0 transition-all border-2 ${
                  isSelected
                    ? "bg-purple-500 text-white border-purple-600 shadow-md scale-102"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? "text-white" : "text-purple-500"}`} />
                <span>{sc.title}</span>
              </button>
            );
          })}
        </div>

        {/* Current Scenario Info Banner */}
        <div className="px-4 py-2.5 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-purple-900">{currentScenario.title}:</span>
            <span className="text-slate-600 font-medium">{currentScenario.desc}</span>
          </div>
          <span className="hidden sm:inline font-bold text-purple-600 bg-white px-2 py-0.5 rounded-full border border-purple-200">
            {currentScenario.badge}
          </span>
        </div>
      </div>

      {/* Chat Messages Feed */}
      <div
        ref={chatScrollRef}
        className="flex-1 overflow-y-auto space-y-4 p-4 rounded-3xl bg-slate-50 border-2 border-slate-200"
      >
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
            >
              {/* Avatar */}
              {!isUser ? (
                <div className="relative w-9 h-9 rounded-2xl overflow-hidden shrink-0 ring-2 ring-purple-300 shadow-2xs">
                  <Image
                    src="/images/mascot.svg"
                    alt="LingoAI"
                    fill
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-2xl bg-emerald-500 text-white font-black flex items-center justify-center shrink-0 text-sm shadow-2xs">
                  🦉
                </div>
              )}

              {/* Message Bubble */}
              <div
                className={`max-w-[85%] md:max-w-[75%] rounded-3xl p-4 transition ${
                  isUser
                    ? "duo-btn-blue text-white rounded-tr-xs"
                    : "bg-white border-2 border-slate-200 text-slate-800 rounded-tl-xs shadow-2xs"
                }`}
              >
                <div className="whitespace-pre-line text-sm md:text-base font-semibold leading-relaxed">
                  {msg.content}
                </div>

                {/* Pro Tip / Grammar correction */}
                {msg.correction && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{msg.correction}</span>
                  </div>
                )}

                {/* Spoken audio button for assistant */}
                {!isUser && msg.audioText && (
                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <button
                      onClick={() => {
                        sounds.playClick();
                        speakText(msg.audioText!, speechCode);
                      }}
                      className="flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:text-purple-800 transition"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Hear Spoken Voice</span>
                    </button>
                    <span className="text-[10px] font-bold text-slate-400 uppercase">
                      LingoAI Tutor
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs font-bold text-purple-600 pl-12">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>LingoAI is thinking & analyzing pronunciation...</span>
          </div>
        )}
      </div>

      {/* Suggested Quick Replies */}
      {suggestedReplies.length > 0 && !loading && (
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          {suggestedReplies.map((reply, i) => (
            <button
              key={i}
              onClick={() => handleSendMessage(reply)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-purple-50 text-purple-700 text-xs font-bold border border-purple-200 whitespace-nowrap shadow-2xs transition active:scale-95"
            >
              💬 {reply}
            </button>
          ))}
        </div>
      )}

      {/* Input controls */}
      <div className="mt-3 flex items-center gap-2">
        {/* Voice recording button */}
        <button
          onClick={toggleRecording}
          className={`p-3.5 rounded-2xl transition-all shadow-md ${
            isRecording
              ? "bg-rose-500 text-white animate-pulse ring-4 ring-rose-200"
              : "duo-btn-neutral text-slate-600 hover:text-purple-600"
          }`}
          title={isRecording ? "Stop recording" : "Speak to AI Tutor"}
        >
          {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        {/* Text Input */}
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            isRecording
              ? "Listening to your voice..."
              : `Reply in ${languageCode.toUpperCase()} or English...`
          }
          className="flex-1 p-3.5 rounded-2xl border-2 border-slate-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-100 outline-hidden font-bold text-sm text-slate-800 transition"
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleSendMessage();
            }
          }}
        />

        {/* Send Button */}
        <button
          disabled={!inputText.trim() || loading}
          onClick={() => handleSendMessage()}
          className={`p-3.5 rounded-2xl ${
            inputText.trim() && !loading
              ? "duo-btn-purple"
              : "bg-slate-200 text-slate-400 border-b-4 border-slate-300 cursor-not-allowed"
          }`}
        >
          <Send className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
