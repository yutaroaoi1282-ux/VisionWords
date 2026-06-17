import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Volume2, Eye, RefreshCw, PenTool, CheckCircle, HelpCircle, Zap, AlertTriangle } from "lucide-react";
import { WordCard } from "../types";
import { sfx } from "./SoundUtility";
import HandwritingCanvas from "./HandwritingCanvas";

interface WordFlipCardProps {
  card: WordCard;
  onGrade: (cardId: string, success: boolean, instant_0_5s: boolean) => void;
  onSaveDrawing?: (cardId: string, dataUrl: string | undefined) => void;
  indexInfo?: string;
  isInitialTest?: boolean; // If this card is in its very first initial test
}

export default function WordFlipCard({
  card,
  onGrade,
  onSaveDrawing,
  indexInfo,
  isInitialTest = false
}: WordFlipCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [showPenInput, setShowPenInput] = useState(false);
  const [speechRate, setSpeechRate] = useState(0.9);
  const [startTime, setStartTime] = useState<number>(Date.now());

  // Automatically speak English word when a new card arrives
  useEffect(() => {
    setIsFlipped(false);
    setStartTime(Date.now());
    
    const timer = setTimeout(() => {
      speakWord();
    }, 250);

    return () => clearTimeout(timer);
  }, [card.id]);

  const speakWord = () => {
    if ("speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(card.word);
      utterance.lang = "en-US";
      utterance.rate = speechRate;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleFlip = () => {
    setIsFlipped(!isFlipped);
    sfx.playFlip();
  };

  return (
    <div className="flex flex-col gap-6 w-full max-w-2xl mx-auto" id={`flip-card-wrapper-${card.id}`}>
      {/* 3D Flip Card Container */}
      <div 
        className="relative h-[260px] w-full cursor-pointer select-none"
        style={{ perspective: "1200px" }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest(".noclick")) {
            return;
          }
          handleFlip();
        }}
      >
        <motion.div
          className="relative w-full h-full rounded-3xl"
          style={{ transformStyle: "preserve-3d" }}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ type: "tween", duration: 0.1, ease: "easeOut" }}
        >
          {/* FRONT VIEW (English ONLY - Sky theme) */}
          <div 
            className="absolute inset-0 w-full h-full bg-gradient-to-br from-sky-50 via-white to-sky-100/50 p-6 rounded-3xl border-2 border-sky-200/80 shadow-lg flex flex-col justify-between overflow-hidden"
            style={{ backfaceVisibility: "hidden" }}
          >
            <div className="flex justify-between items-center bg-sky-100/40 p-2 rounded-xl border border-sky-200/30 noclick">
              <span className="text-xs font-bold text-sky-600 font-mono tracking-wider">
                {indexInfo || "Study Card"}
              </span>
              <div className="flex items-center gap-1.5">
                {isInitialTest && (
                  <span className="text-[9px] font-extrabold px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded-lg animate-pulse">
                    初テスト
                  </span>
                )}
                <button
                  onClick={speakWord}
                  className="p-1 px-2.5 bg-sky-50 text-sky-600 rounded-lg hover:bg-sky-100 active:scale-95 transition-all text-xs font-bold flex items-center gap-1"
                  title="発音を聴く"
                >
                  <Volume2 className="w-3.5 h-3.5 text-sky-500" />
                  音声
                </button>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center flex-1 py-4 text-center">
              <h2 className="text-4xl sm:text-5xl font-black text-slate-800 tracking-tight font-sans drop-shadow-sm select-all">
                {card.word}
              </h2>
            </div>

            <div className="flex items-center justify-between border-t border-sky-100/50 pt-3">
              <div className="flex items-center gap-1.5 text-xs text-sky-500 font-bold font-sans">
                <Eye className="w-4 h-4 animate-pulse text-sky-400" />
                <span>タップして日本語を表示</span>
              </div>
              <button
                onClick={() => {
                  setShowPenInput(!showPenInput);
                  sfx.playClick();
                }}
                className={`p-1.5 px-3 rounded-lg text-xs font-bold font-sans flex items-center gap-1.5 transition-all noclick ${
                   showPenInput ? "bg-sky-500 text-white shadow-sm" : "bg-sky-100/60 text-sky-700 hover:bg-sky-200/60"
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                デジタル筆記
              </button>
            </div>
          </div>

          {/* BACK VIEW (Japanese ONLY - Premium Sky Accent theme) */}
          <div 
            className="absolute inset-0 w-full h-full bg-gradient-to-br from-sky-900 to-slate-900 p-6 rounded-3xl border-2 border-sky-400/50 shadow-2xl flex flex-col justify-between overflow-hidden"
            style={{ 
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)"
            }}
          >
            <div className="flex justify-between items-center border-b border-sky-800/50 pb-2 noclick">
              <span className="text-xs font-bold text-sky-400 font-mono uppercase tracking-wider">
                日本語
              </span>
              <button
                onClick={speakWord}
                className="p-1 px-2.5 bg-sky-950 text-sky-400 rounded-lg hover:bg-sky-900 active:scale-95 transition-all text-xs font-bold flex items-center gap-1 border border-sky-800/40"
              >
                <Volume2 className="w-3.5 h-3.5 text-sky-400" />
                <span>音声</span>
              </button>
            </div>

            <div className="flex-1 py-4 flex flex-col justify-center items-center text-center">
              <p className="text-2xl sm:text-3xl font-black text-white leading-normal select-all">
                {card.meaning}
              </p>
            </div>

            <div className="flex items-center justify-between border-t border-sky-800/50 pt-3">
              <div className="flex items-center gap-1.5 text-xs text-sky-400 font-bold font-sans">
                <RefreshCw className="w-4 h-4 text-sky-400" />
                <span>戻る</span>
              </div>
              <button
                onClick={() => {
                  setShowPenInput(!showPenInput);
                  sfx.playClick();
                }}
                className={`p-1.5 px-3 rounded-lg text-xs font-bold font-sans flex items-center gap-1.5 transition-all noclick ${
                   showPenInput ? "bg-sky-500 text-white" : "bg-sky-950 text-sky-300 hover:bg-sky-900 border border-sky-800/40"
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                デジタル筆記
              </button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Handwriting Drawer */}
      <AnimatePresence>
        {showPenInput && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 20 }}
            className="w-full"
          >
            <div className="p-1">
              <HandwritingCanvas 
                initialDrawing={card.savedDrawing}
                onSave={(dataUrl) => onSaveDrawing?.(card.id, dataUrl)}
                placeholder={`「${card.word}」のスペルをなぞるか、イメージを描いて保存します（自動保存対応）`} 
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* THREE-BUTTON OPTION PANEL */}
      <div className="flex flex-col gap-3 mt-1" id="grading-panel">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Button 1: わからない (Forget) */}
          <button
            onClick={() => {
              sfx.playIncorrect();
              onGrade(card.id, false, false);
            }}
            className="flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-md active:scale-[0.98] transition-all border-b-4 border-rose-700"
            id="btn-grade-dont-know"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>わからない (Forget)</span>
          </button>

          {/* Button 2: わかる (Know) */}
          <button
            onClick={() => {
              sfx.playCorrect();
              onGrade(card.id, true, false);
            }}
            className="flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-md active:scale-[0.98] transition-all border-b-4 border-indigo-700"
            id="btn-grade-know"
          >
            <CheckCircle className="w-4 h-4" />
            <span>わかる (Know)</span>
          </button>

          {/* Button 3: 0.5秒でわかる (Instant Recall) */}
          <button
            onClick={() => {
              sfx.playCorrect();
              onGrade(card.id, true, true);
            }}
            className="flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-teal-400 via-sky-400 to-cyan-500 hover:from-teal-500 hover:to-cyan-600 text-slate-900 font-black text-xs sm:text-sm rounded-2xl shadow-lg active:scale-[0.97] transition-all border-b-4 border-sky-600 border border-sky-300"
            id="btn-grade-05s-instant"
          >
            <Zap className="w-4 h-4 text-amber-500 fill-current animate-bounce" />
            <span>{isInitialTest ? "0.5秒でわかる" : "0.5秒で即答できた！"}</span>
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 text-center font-sans tracking-wide">
        カードをタップすると裏返ります。指やペンを使い分けて思い出しましょう。
      </p>
    </div>
  );
}
