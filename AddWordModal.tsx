import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  X, Plus, Sparkles, AlertCircle, FileText, 
  HelpCircle, CheckCircle, Loader2, BookOpen, Layers
} from "lucide-react";
import { WordDeck, WordCard } from "../types";
import { sfx } from "./SoundUtility";

interface AddWordModalProps {
  decks: WordDeck[];
  selectedDeckId: string;
  onClose: () => void;
  onAddCard: (cardData: {
    deckId: string;
    word: string;
    meaning: string;
    partOfSpeech: string;
    phonetic?: string;
    hint?: string;
    exampleEN?: string;
    exampleJA?: string;
  }) => void;
  onAddCardsBulk: (cards: Array<{
    deckId: string;
    word: string;
    meaning: string;
    partOfSpeech: string;
    phonetic?: string;
    hint?: string;
    exampleEN?: string;
    exampleJA?: string;
  }>) => void;
}

export default function AddWordModal({
  decks,
  selectedDeckId,
  onClose,
  onAddCard,
  onAddCardsBulk
}: AddWordModalProps) {
  const [activeTab, setActiveTab] = useState<"single" | "bulk">("single");
  const [targetDeckId, setTargetDeckId] = useState(selectedDeckId || (decks[0]?.id || ""));
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Single word form states
  const [word, setWord] = useState("");
  const [meaning, setMeaning] = useState("");
  const [partOfSpeech, setPartOfSpeech] = useState("名詞");
  const [phonetic, setPhonetic] = useState("");
  const [hint, setHint] = useState("");
  const [exampleEN, setExampleEN] = useState("");
  const [exampleJA, setExampleJA] = useState("");

  // Bulk form states
  const [bulkInput, setBulkInput] = useState("");

  // 1. One-by-One "AI Auto fill" with Server-Side Gemini API
  const handleAIFill = async () => {
    if (!word.trim()) {
      setAiError("英単語を入力してから、AI自動入力ボタンを押してください。");
      return;
    }
    setLoading(true);
    setAiError(null);
    sfx.playClick();

    try {
      const response = await fetch("/api/gemini/generate-word", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ word: word.trim() })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.details || errData.error || "翻訳サーバーでエラーが発生しました。");
      }

      const data = await response.json();
      
      // Populate fields
      if (data.meaning) setMeaning(data.meaning);
      if (data.partOfSpeech) setPartOfSpeech(data.partOfSpeech);
      if (data.phonetic) setPhonetic(data.phonetic);
      if (data.hint) setHint(data.hint);
      if (data.exampleEN) setExampleEN(data.exampleEN);
      if (data.exampleJA) setExampleJA(data.exampleJA);
      
      sfx.playCorrect();
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "AIデータの生成中にエラーが発生しました。インターネット接続と、秘密キー(GEMINI_API_KEY)の設定を確認してください。");
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Single word
  const handleSingleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!word.trim() || !meaning.trim()) {
      setAiError("単語名と意味を入力（またはAI自動ボタンを使用）してください。");
      return;
    }

    onAddCard({
      deckId: targetDeckId,
      word: word.trim(),
      meaning: meaning.trim(),
      partOfSpeech,
      phonetic: phonetic.trim() || undefined,
      hint: hint.trim() || undefined,
      exampleEN: exampleEN.trim() || undefined,
      exampleJA: exampleJA.trim() || undefined
    });

    sfx.playCorrect();
    // Clear
    setWord("");
    setMeaning("");
    setPhonetic("");
    setHint("");
    setExampleEN("");
    setExampleJA("");
    setAiError(null);
  };

  // 3. Bulk Generator with Server-Side Gemini API
  const handleBulkSubmit = async () => {
    const rawWords = bulkInput
      .split(/[\n,，、・]+/)
      .map(w => w.trim())
      .filter(w => w.length > 0);

    if (rawWords.length === 0) {
      setAiError("単語を1行ずつ、またはカンマ区切りで入力してください。");
      return;
    }

    setLoading(true);
    setAiError(null);
    sfx.playClick();

    try {
      const response = await fetch("/api/gemini/bulk-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words: rawWords })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.details || errData.error || "一括翻訳サーバーでエラーが発生しました。");
      }

      const data = await response.json();
      
      if (data.cards && Array.isArray(data.cards)) {
        const cardsToRegister = data.cards.map((c: any) => ({
          deckId: targetDeckId,
          word: c.word || "Unknown",
          meaning: c.meaning || "意味未定義",
          partOfSpeech: c.partOfSpeech || "名詞",
          phonetic: c.phonetic || undefined,
          hint: c.hint || undefined,
          exampleEN: c.exampleEN || undefined,
          exampleJA: c.exampleJA || undefined
        }));

        onAddCardsBulk(cardsToRegister);
        sfx.playDeckComplete();
        setBulkInput("");
        onClose();
      } else {
        throw new Error("AIから有効なカードリストが返されませんでした。");
      }
    } catch (err: any) {
      console.error(err);
      setAiError(err.message || "一括AI生成に失敗しました。詳細設定やAPIキーの設定を確認してください。");
    } finally {
      setLoading(false);
    }
  };

  // Submit manual CSV list without AI helper
  const handleBulkSubmitManual = () => {
    const lines = bulkInput.split("\n");
    const cardsToRegister: any[] = [];

    lines.forEach(line => {
      const parts = line.split(/[,、，]/);
      const en = parts[0]?.trim();
      const ja = parts[1]?.trim() || "";
      if (en) {
        cardsToRegister.push({
          deckId: targetDeckId,
          word: en,
          meaning: ja || "詳細未定義（タップして編集）",
          partOfSpeech: "名詞",
          phonetic: "",
          hint: "",
          exampleEN: "",
          exampleJA: ""
        });
      }
    });

    if (cardsToRegister.length === 0) {
      setAiError("有効な単語が検出されませんでした。形式: 単語, 意味");
      return;
    }

    onAddCardsBulk(cardsToRegister);
    sfx.playDeckComplete();
    setBulkInput("");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" id="modal-container">
      {/* Dim backdrop */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={onClose} />

      {/* Floating Panel (Tablet layout is spacious) */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 flex flex-col max-h-[90vh]"
        id="add-word-panel"
      >
        {/* Panel Header */}
        <div className="flex justify-between items-center px-6 py-4 bg-slate-50 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-sky-500" />
            <h2 className="text-lg font-black text-slate-800">VisionWords 単語の追加</h2>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-all"
            id="close-modal-btn"
          >
            <X className="w-5.5 h-5.5" />
          </button>
        </div>

        {/* Panel Tabs */}
        <div className="flex bg-slate-100/50 p-1 mx-6 mt-4 rounded-xl border border-slate-100">
          <button
            onClick={() => {
              setActiveTab("single");
              sfx.playClick();
            }}
            className={`flex-1 py-2 text-xs font-bold font-sans rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "single" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
            id="tab-add-single"
          >
            <Plus className="w-3.5 h-3.5" />
            一つ一つ追加モード
          </button>
          <button
            onClick={() => {
              setActiveTab("bulk");
              sfx.playClick();
            }}
            className={`flex-1 py-2 text-xs font-bold font-sans rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "bulk" ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
            id="tab-add-bulk"
          >
            <Layers className="w-3.5 h-3.5" />
            一気に追加 (バルクモード)
          </button>
        </div>

        {/* Error notification */}
        {aiError && (
          <div className="mx-6 mt-3 p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-start gap-2 text-xs text-rose-600 font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed select-text">{aiError}</p>
          </div>
        )}

        {/* Selected Vocabulary Decks Picker */}
        <div className="px-6 mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
          <label className="text-xs font-bold text-slate-500 font-sans block">
            追加先の単語帳を選択：
          </label>
          <select
            value={targetDeckId}
            onChange={(e) => setTargetDeckId(e.target.value)}
            className="w-full text-xs font-bold p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all font-sans"
            id="target-deck-picker"
          >
            {decks.map(d => (
              <option key={d.id} value={d.id}>📘 {d.name}</option>
            ))}
          </select>
        </div>

        {/* Modals Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[50vh]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-10 h-10 text-sky-500 animate-spin" />
              <p className="text-sm font-bold text-slate-600 font-sans">
                Gemini AI が英単語の翻訳、コツ、例文を分析中...
              </p>
              <p className="text-[11px] text-slate-400 font-sans">これには数秒かかります。お待ちください 🪄</p>
            </div>
          ) : activeTab === "single" ? (
            /* 1. ONE-BY-ONE FORM */
            <form onSubmit={handleSingleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* English Word & AI button */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">英単語 *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={word}
                      onChange={(e) => setWord(e.target.value)}
                      placeholder="e.g. collaborate"
                      className="flex-1 p-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans font-semibold text-slate-800"
                      required
                      id="input-single-word"
                    />
                    <button
                      type="button"
                      onClick={handleAIFill}
                      className="p-2.5 bg-gradient-to-r from-sky-400 to-indigo-500 text-white rounded-xl text-xs font-bold hover:shadow-md hover:from-sky-500 hover:to-indigo-600 transition-all active:scale-95 flex items-center gap-1 shrink-0"
                      title="AI翻訳で詳細補完"
                      id="btn-ai-generate"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI自動入力
                    </button>
                  </div>
                </div>

                {/* Main Definition */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">日本語の意味 *</label>
                  <input
                    type="text"
                    value={meaning}
                    onChange={(e) => setMeaning(e.target.value)}
                    placeholder="e.g. 共同で行う、協力する"
                    className="w-full p-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans text-slate-800 font-semibold"
                    required
                    id="input-single-meaning"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Part of Speech */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">品詞</label>
                  <select
                    value={partOfSpeech}
                    onChange={(e) => setPartOfSpeech(e.target.value)}
                    className="w-full p-2.5 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans"
                    id="input-single-pos"
                  >
                    {["名詞", "動詞", "形容詞", "副詞", "熟語・その他"].map(pos => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>

                {/* Phonetic Pronunciation spelling */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">発音記号</label>
                  <input
                    type="text"
                    value={phonetic}
                    onChange={(e) => setPhonetic(e.target.value)}
                    placeholder="e.g. /kəˈlæbəreɪt/"
                    className="w-full p-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-slate-700"
                    id="input-single-phonetic"
                  />
                </div>
              </div>

              {/* Mnemonic Hint */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1">
                  憶え方のコツ / 語源 (Mnemonic Hint)
                  <HelpCircle className="w-3 h-3 text-slate-400" />
                </label>
                <input
                  type="text"
                  value={hint}
                  onChange={(e) => setHint(e.target.value)}
                  placeholder="e.g. co-(一緒に) + labor(働く) = 一緒に働く"
                  className="w-full p-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans text-slate-700"
                  id="input-single-hint"
                />
              </div>

              {/* English Example & Japanese Translation */}
              <div className="grid grid-cols-1 gap-3 border-t border-slate-50 pt-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">英語 例文 (Example Sentence)</label>
                  <textarea
                    value={exampleEN}
                    onChange={(e) => setExampleEN(e.target.value)}
                    placeholder="We should collaborate on this spatial computing project."
                    rows={2}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans text-slate-700"
                    id="input-single-example-en"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600">例文の日本語訳</label>
                  <input
                    type="text"
                    value={exampleJA}
                    onChange={(e) => setExampleJA(e.target.value)}
                    placeholder="私たちはこの空間コンピューティグプロジェクトで共同作業すべきです。"
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans text-slate-700"
                    id="input-single-example-ja"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-sky-500 hover:bg-sky-600 text-white font-bold text-xs rounded-xl shadow-sm transition-all hover:shadow-md flex items-center gap-1.5 active:scale-95"
                  id="btn-single-submit"
                >
                  <Plus className="w-4 h-4" />
                  単語を登録する
                </button>
              </div>
            </form>
          ) : (
            /* 2. BULK ADDITION FORM */
            <div className="space-y-4">
              <div className="space-y-1.5 text-left">
                <label className="text-xs font-bold text-slate-600 flex items-center gap-1">
                  <FileText className="w-4 h-4 text-sky-500" />
                  英語テキストリスト
                </label>
                <textarea
                  value={bulkInput}
                  onChange={(e) => setBulkInput(e.target.value)}
                  placeholder="形式A (カンマ区切り):&#10;collaborate, 協力する&#10;meticulous, 注意深い&#10;&#10;形式B (AI自動翻訳用に単語のみ/1行に1単語):&#10;scrutinize&#10;alternative&#10;augmented"
                  rows={6}
                  className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-slate-800"
                  id="textarea-bulk-input"
                />
                <p className="text-[10px] text-slate-400 font-sans">
                  * 複数の単語を一気に追加：AI自動ボタンを押すと、すべての単語に意味・例文・発音・コツをGeminiが自動で生成し一気に登録します (推奨最大20語)。
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={handleBulkSubmitManual}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-all"
                  id="btn-bulk-manual-submit"
                >
                  手動でそのまま登録 (「単語, 意味」のみ)
                </button>
                <button
                  type="button"
                  onClick={handleBulkSubmit}
                  className="px-5 py-2.5 bg-gradient-to-r from-sky-400 via-sky-500 to-indigo-600 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 active:scale-95"
                  id="btn-bulk-ai-submit"
                >
                  <Sparkles className="w-4 h-4 text-yellow-300 animate-pulse animate-bounce" />
                  AIで一括詳細生成＆登録する (推奨)
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Panel Footer showing stats */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100/50 flex justify-between items-center text-[10px] text-slate-400 font-mono">
          <span>Active Deck ID: {targetDeckId}</span>
          <span className="font-sans font-bold flex items-center gap-1 text-emerald-600">
            <CheckCircle className="w-3.5 h-3.5" />
            Tablet Pen Optimized Input Screen
          </span>
        </div>
      </motion.div>
    </div>
  );
}
