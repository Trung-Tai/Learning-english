"use client";

import { CheckCircle2, Mic, MicOff, Sparkles, Volume2 } from "lucide-react";
import { useState } from "react";
import { useApp } from "../providers/AppContext";

interface DialogueTurn {
  speaker: string;
  en: string;
  vi: string;
  pronunciationTip?: string;
}

interface Dialogue {
  id: string;
  title: string;
  context: string;
  turns: DialogueTurn[];
  roleplayChallenge?: {
    promptVi: string;
    suggestedPattern: string;
  };
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResult {
  0: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResult>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function cleanWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
}

export function SpeakingStudio({
  dialogues,
  onMarkDone,
}: {
  dialogues: Dialogue[];
  onMarkDone?: () => void;
}) {
  const { speakEnglish } = useApp();
  const [listeningKey, setListeningKey] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<Record<string, string>>({});
  const [micWarning, setMicWarning] = useState<string | null>(null);

  const startCheck = (key: string, targetText: string) => {
    setMicWarning(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) {
      setMicWarning(
        "Trình duyệt này chưa bật Web Speech Recognition. Bạn hãy dùng Chrome hoặc Microsoft Edge để bấm mic kiểm tra phát âm!"
      );
      return;
    }

    const rec = new Recognition();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    setListeningKey(key);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript ?? "";
      setTranscripts((prev) => ({ ...prev, [key]: spoken }));
      const targetWords = cleanWords(targetText);
      const spokenWords = cleanWords(spoken);
      const matchedCount = targetWords.filter((tw) => spokenWords.includes(tw)).length;
      if (targetWords.length > 0 && matchedCount / targetWords.length >= 0.7) {
        onMarkDone?.();
      }
    };
    rec.onerror = () => {
      setListeningKey(null);
      setMicWarning("Không thu được giọng nói. Hãy kiểm tra quyền Micro trên trình duyệt và thử lại.");
    };
    rec.onend = () => {
      setListeningKey(null);
    };
    rec.start();
  };

  return (
    <div className="space-y-6">
      {micWarning && (
        <div className="rounded-xl border border-amber-300 bg-[#FFF1A6] px-4 py-3 text-sm font-medium text-[#1E293B]">
          {micWarning}
        </div>
      )}

      {dialogues.map((dlg) => (
        <div key={dlg.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-lg font-bold text-[#1E293B]">{dlg.title}</h3>
              <p className="text-xs text-slate-500">{dlg.context}</p>
            </div>
            <button
              type="button"
              onClick={() => speakEnglish(dlg.turns.map((t) => t.en).join(". "), 0.92)}
              className="flex items-center gap-1.5 rounded-xl bg-[#4682B4] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#336691]"
            >
              <Volume2 className="h-4 w-4" />
              Nghe cả hội thoại
            </button>
          </div>

          <div className="space-y-3">
            {dlg.turns.map((turn, idx) => {
              const turnKey = `${dlg.id}-${idx}`;
              const isYou = turn.speaker.toLowerCase() === "you";
              const spoken = transcripts[turnKey];
              const targetWords = cleanWords(turn.en);
              const spokenWords = spoken ? cleanWords(spoken) : [];
              const isListening = listeningKey === turnKey;

              return (
                <div
                  key={turnKey}
                  className={`rounded-xl border p-4 ${
                    isYou ? "border-[#4682B4]/30 bg-[#F4F9FD]" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          isYou ? "bg-[#4682B4] text-white" : "bg-[#FFF1A6] text-[#1E293B]"
                        }`}
                      >
                        {turn.speaker}
                      </span>
                      <p className="mt-1.5 text-base font-bold text-[#1E293B]">{turn.en}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{turn.vi}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakEnglish(turn.en, 0.9)}
                        className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#4682B4] hover:bg-[#EAF2F8]"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Nghe
                      </button>
                      <button
                        type="button"
                        onClick={() => startCheck(turnKey, turn.en)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                          isListening
                            ? "animate-pulse bg-rose-600 text-white"
                            : "bg-[#FFF1A6] text-[#1E293B] hover:bg-[#f2dc6b]"
                        }`}
                      >
                        {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        {isListening ? "Đang nghe..." : "Đọc thử"}
                      </button>
                    </div>
                  </div>

                  {turn.pronunciationTip && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                      <Sparkles className="h-3.5 w-3.5 text-[#4682B4]" />
                      <span>Mẹo nói: {turn.pronunciationTip}</span>
                    </div>
                  )}

                  {spoken && (
                    <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                      <div className="mb-1.5 font-semibold text-slate-700">
                        Máy nghe bạn đọc: <span className="italic">&ldquo;{spoken}&rdquo;</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {turn.en.split(/\s+/).map((rawWord, wIdx) => {
                          const normalized = rawWord.toLowerCase().replace(/[^a-z0-9']/g, "");
                          const matched = normalized ? spokenWords.includes(normalized) : true;
                          return (
                            <span
                              key={`${rawWord}-${wIdx}`}
                              className={`rounded px-1.5 py-0.5 font-semibold ${
                                matched
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {rawWord}
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-2 flex items-center gap-1 text-slate-500">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        <span>
                          Khớp{" "}
                          {targetWords.filter((tw) => spokenWords.includes(tw)).length}/
                          {targetWords.length} từ khóa
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {dlg.roleplayChallenge && (
            <div className="mt-4 rounded-xl border border-[#F2DC6B] bg-[#FFF1A6]/60 p-4 text-sm text-[#1E293B]">
              <div className="font-bold">Thử thách tự nói (Roleplay):</div>
              <p className="mt-1">{dlg.roleplayChallenge.promptVi}</p>
              <p className="mt-1 font-mono text-xs text-[#336691]">
                Khung gợi ý: {dlg.roleplayChallenge.suggestedPattern}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
