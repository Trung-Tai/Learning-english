"use client";

import { CheckCircle2, Mic, MicOff, Sparkles, Volume2 } from "lucide-react";
import { useState } from "react";
import { createSpeechRecognition } from "@/lib/speechRecognition";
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
    const rec = createSpeechRecognition();
    if (!rec) {
      setMicWarning(
        "Trình duyệt này chưa bật Web Speech Recognition. Bạn hãy dùng Chrome hoặc Microsoft Edge để bấm mic kiểm tra phát âm!"
      );
      return;
    }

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
        <div className="rounded-2xl border border-sun-400 bg-sun-100 px-4 py-3 text-sm font-medium text-ink">
          {micWarning}
        </div>
      )}

      {dialogues.map((dlg) => (
        <div key={dlg.id} className="card p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-xl font-extrabold text-ink">{dlg.title}</h3>
              <p className="mt-0.5 text-sm text-slate-600">{dlg.context}</p>
            </div>
            <button
              type="button"
              onClick={() => speakEnglish(dlg.turns.map((t) => t.en).join(". "), 0.92)}
              className="btn btn-primary btn-sm"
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
                  className={`rounded-2xl p-4 ring-1 ${
                    isYou ? "bg-brand-50 ring-brand-200 sm:ml-12" : "bg-slate-50 ring-slate-200 sm:mr-12"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span
                        className={`chip ${
                          isYou ? "bg-brand-600 text-white" : "chip-ink"
                        }`}
                      >
                        {isYou ? "Bạn" : turn.speaker}
                      </span>
                      <p className="mt-2 text-lg leading-snug font-bold text-ink">{turn.en}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{turn.vi}</p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakEnglish(turn.en, 0.9)}
                        className="btn btn-ghost btn-sm"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Nghe
                      </button>
                      <button
                        type="button"
                        onClick={() => startCheck(turnKey, turn.en)}
                        className={`btn btn-sm ${
                          isListening
                            ? "animate-pulse bg-rose-600 text-white"
                            : "btn-sun"
                        }`}
                      >
                        {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                        {isListening ? "Đang nghe..." : "Đọc thử"}
                      </button>
                    </div>
                  </div>

                  {turn.pronunciationTip && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                      <Sparkles className="h-3.5 w-3.5 text-brand-600" />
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
            <div className="mt-5 rounded-2xl border-l-4 border-sun-400 bg-sun-50 p-4 text-sm text-ink">
              <div className="font-bold">Thử thách tự nói</div>
              <p className="mt-1">{dlg.roleplayChallenge.promptVi}</p>
              <p className="mt-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-brand-700">
                Khung gợi ý: {dlg.roleplayChallenge.suggestedPattern}
              </p>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
