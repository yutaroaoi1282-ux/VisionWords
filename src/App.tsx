import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Plus, Play, Award, BarChart3, ListCollapse, HelpCircle, 
  Settings, CheckCircle, Info, ChevronRight, BookOpen, Layers, 
  Trash2, Database, HelpCircle as HelpIcon, Sparkles, Sliders, VolumeX, Volume2, X, Zap, RotateCcw
} from "lucide-react";

import { WordDeck, WordCard, UserStats } from "./types";
import { DEFAULT_DECKS, DEFAULT_CARDS } from "./defaultData";
import { sfx } from "./components/SoundUtility";
import VisionLogo from "./components/VisionLogo";
import StatsDashboard from "./components/StatsDashboard";
import WordFlipCard from "./components/WordFlipCard";
import AddWordModal from "./components/AddWordModal";

// LocalStorage Persistence Keys
const DECKS_KEY = "VISIONWORDS_DECKS_VAL";
const CARDS_KEY = "VISIONWORDS_CARDS_VAL";
const STATS_KEY = "VISIONWORDS_STATS_VAL";

export default function App() {
  // --- Core Application States ---
  const [decks, setDecks] = useState<WordDeck[]>([]);
  const [cards, setCards] = useState<WordCard[]>([]);
  const [stats, setStats] = useState<UserStats>({
    streak: 0,
    lastActiveDate: new Date().toISOString().split("T")[0],
    xp: 0,
    totalReviewsCount: 0,
    perfectCount: 0,
    level: 1,
    forgottenClears: 0
  });

  // UI Navigation states
  const [activeTab, setActiveTab] = useState<"decks" | "dashboard">("decks");
  const [showAddWord, setShowAddWord] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState<string>("");
  const [expandedDeckId, setExpandedDeckId] = useState<string>(""); // Inline deck words list
  const [ibotanSpeech, setIbotanSpeech] = useState<string>("0.5秒で答えるPモードで英単語を脳に焼き付けよう！🐾");

  // Search & Edit states
  const [searchQuery, setSearchQuery] = useState("");
  const [posFilter, setPosFilter] = useState("all");

  // Decks creation form states
  const [showCreateDeckModal, setShowCreateDeckModal] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [newDeckDesc, setNewDeckDesc] = useState("");
  const [newDeckColor, setNewDeckColor] = useState("sky-grad"); // Default gradient style

  // --- Active Learning Session States ---
  const [activeSession, setActiveSession] = useState<{
    deckId: string;
    mode: "initial_test" | "vision_p" | "forgotten_review";
    phase: "intro" | "sorting" | "practice" | "finished";
    cardsToStudy: string[]; // Card IDs loaded in this run
    currentIndex: number;
    knownIds: string[]; // specifically for Vision P-Mode quick separation
    unknownIds: string[]; // specifically for memorization target group
  } | null>(null);

  // Sparkly particle celebrate canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // --- Initialize Persistence ---
  useEffect(() => {
    const rawDecks = localStorage.getItem(DECKS_KEY);
    const rawCards = localStorage.getItem(CARDS_KEY);
    const rawStats = localStorage.getItem(STATS_KEY);

    if (rawDecks && rawCards && rawStats) {
      try {
        setDecks(JSON.parse(rawDecks));
        setCards(JSON.parse(rawCards));
        setStats(JSON.parse(rawStats));
      } catch (e) {
        loadDefaultDataset();
      }
    } else {
      loadDefaultDataset();
    }
  }, []);

  const loadDefaultDataset = () => {
    // Start entirely empty by default to fulfill: "デフォルトでは単語帳がない状態にして"
    setDecks([]);
    setCards([]);
    const initialStats = {
      streak: 0,
      lastActiveDate: new Date().toISOString().split("T")[0],
      xp: 0,
      totalReviewsCount: 0,
      perfectCount: 0,
      level: 1,
      forgottenClears: 0
    };
    setStats(initialStats);
    setSelectedDeckId("");

    localStorage.setItem(DECKS_KEY, JSON.stringify([]));
    localStorage.setItem(CARDS_KEY, JSON.stringify([]));
    localStorage.setItem(STATS_KEY, JSON.stringify(initialStats));
  };

  // Sync to localStorage
  const saveDecksToStorage = (updated: WordDeck[]) => {
    localStorage.setItem(DECKS_KEY, JSON.stringify(updated));
  };
  const saveCardsToStorage = (updated: WordCard[]) => {
    localStorage.setItem(CARDS_KEY, JSON.stringify(updated));
  };
  const saveStatsToStorage = (updated: UserStats) => {
    localStorage.setItem(STATS_KEY, JSON.stringify(updated));
  };

  // --- Deck Operations ---
  const handleCreateDeck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeckName.trim()) return;

    const newDeck: WordDeck = {
      id: `deck-${Date.now()}`,
      name: newDeckName.trim(),
      description: newDeckDesc.trim() || "カスタム作成された単語帳です。",
      tagColor: newDeckColor,
      createdAt: new Date().toISOString()
    };

    const updated = [...decks, newDeck];
    setDecks(updated);
    saveDecksToStorage(updated);
    setSelectedDeckId(newDeck.id);

    // Reset Form
    setNewDeckName("");
    setNewDeckDesc("");
    setNewDeckColor("sky");
    setShowCreateDeckModal(false);
    sfx.playDeckComplete();
  };

  const handleDeleteDeck = (deckId: string) => {
    if (confirm("この単語帳を削除しますか？登録されているすべての単語も削除されます。")) {
      const updatedDecks = decks.filter(d => d.id !== deckId);
      const updatedCards = cards.filter(c => c.deckId !== deckId);
      
      setDecks(updatedDecks);
      setCards(updatedCards);
      saveDecksToStorage(updatedDecks);
      saveCardsToStorage(updatedCards);
      
      if (selectedDeckId === deckId) {
        setSelectedDeckId(updatedDecks[0]?.id || "");
      }
      sfx.playFlip();
    }
  };

  // --- Card Operations ---
  const handleAddCard = (cardData: {
    deckId: string;
    word: string;
    meaning: string;
    partOfSpeech: string;
    phonetic?: string;
    hint?: string;
    exampleEN?: string;
    exampleJA?: string;
  }) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const newCard: WordCard = {
      ...cardData,
      id: `card-${Date.now()}`,
      status: "unknown",
      isPerfect: false,
      pModeLevel: 0,
      isInitialTested: false,
      additionDate: todayStr,
      lastReviewedAt: null,
      nextReviewAt: null,
      createdAt: new Date().toISOString(),
      reviewHistory: []
    };

    const updated = [newCard, ...cards];
    setCards(updated);
    saveCardsToStorage(updated);

    // Reward XP for adding words!
    addXP(15);
  };

  const handleAddCardsBulk = (cardsData: Array<{
    deckId: string;
    word: string;
    meaning: string;
    partOfSpeech: string;
    phonetic?: string;
    hint?: string;
    exampleEN?: string;
    exampleJA?: string;
  }>) => {
    const todayStr = new Date().toISOString().split("T")[0];
    const newCards: WordCard[] = cardsData.map((c, idx) => ({
      ...c,
      id: `card-bulk-${Date.now()}-${idx}`,
      status: "unknown",
      isPerfect: false,
      pModeLevel: 0,
      isInitialTested: false,
      additionDate: todayStr,
      lastReviewedAt: null,
      nextReviewAt: null,
      createdAt: new Date().toISOString(),
      reviewHistory: []
    }));

    const updated = [...newCards, ...cards];
    setCards(updated);
    saveCardsToStorage(updated);

    // Award bulk XP points
    addXP(10 * newCards.length);
  };

  const handleDeleteCard = (cardId: string) => {
    const updated = cards.filter(c => c.id !== cardId);
    setCards(updated);
    saveCardsToStorage(updated);
    sfx.playFlip();
  };

  const handleSaveDrawing = (cardId: string, dataUrl: string | undefined) => {
    const updated = cards.map(c => {
      if (c.id === cardId) {
        return { ...c, savedDrawing: dataUrl };
      }
      return c;
    });
    setCards(updated);
    saveCardsToStorage(updated);
  };

  const startForgottenReviewSession = (cardIds: string[]) => {
    sfx.playCorrect();
    setActiveSession({
      deckId: "forgotten-check",
      mode: "forgotten_review",
      phase: "practice",
      cardsToStudy: cardIds,
      currentIndex: 0,
      knownIds: [],
      unknownIds: []
    });
  };

  // --- XP Points, Streaks and Level manager ---
  const addXP = (amount: number) => {
    setStats(prev => {
      const newXP = prev.xp + amount;
      const newLevel = Math.floor(newXP / 100) + 1;
      const isLevelUp = newLevel > prev.level;
      
      if (isLevelUp) {
        setTimeout(() => sfx.playDeckComplete(), 500);
      }

      const updated = {
        ...prev,
        xp: newXP,
        level: newLevel
      };
      saveStatsToStorage(updated);
      return updated;
    });
  };

  // --- Active Repetition Session Initiators ---
  const startLearningSession = (deckId: string, mode: "initial_test" | "vision_p") => {
    sfx.playFlip();
    const deckCards = cards.filter(c => c.deckId === deckId);
    
    if (deckCards.length === 0) {
      alert("この単語帳にはまだ単語がありません。「単語を追加」ボタンから単語を登録してください。");
      return;
    }

    let cardsToStudy: string[] = [];

    if (mode === "initial_test") {
      // Load brand-new cards that have never been tested
      cardsToStudy = deckCards.filter(c => !c.isInitialTested).map(c => c.id);
      if (cardsToStudy.length === 0) {
        alert("初テスト待ちの新しい単語はありません！すべて分類テスト済みです。");
        return;
      }
    } else {
      // Vision P Mode: Loads tested cards that are due for P-Mode review, or active training cards
      const testedCards = deckCards.filter(c => c.isInitialTested);
      const now = new Date();
      cardsToStudy = testedCards
        .filter(c => {
          if (!c.nextReviewAt) return true;
          return new Date(c.nextReviewAt) <= now;
        })
        .map(c => c.id);

      if (cardsToStudy.length === 0) {
        if (confirm("予定されている復習カードはありません。このブックの全暗記カード（トレーニング中）を再練習しますか？")) {
          cardsToStudy = testedCards.filter(c => !c.isPerfect).map(c => c.id);
          if (cardsToStudy.length === 0) {
            cardsToStudy = testedCards.map(c => c.id);
          }
        } else {
          return;
        }
      }
    }

    setActiveSession({
      deckId,
      mode,
      phase: mode === "initial_test" ? "practice" : "sorting", // Initial test runs straight, P-Mode begins with rapid sorting pass
      cardsToStudy,
      currentIndex: 0,
      knownIds: [],
      unknownIds: []
    });
  };

  // --- Session Event Handlers ---
  const handleSessionGrade = (cardId: string, success: boolean, instant_0_5s: boolean) => {
    if (!activeSession) return;

    const currentCard = cards.find(c => c.id === cardId);
    if (!currentCard) return;

    // A. Update the card repetition parameters
    const nextArr = [...cards];
    const cardIndex = nextArr.findIndex(c => c.id === cardId);

    if (cardIndex !== -1) {
      const card = { ...nextArr[cardIndex] };
      const nowStr = new Date().toISOString();

      // Update history
      card.reviewHistory = [
        ...(card.reviewHistory || []),
        {
          date: nowStr,
          success,
          responseSpeedSec: instant_0_5s ? 0.3 : 1.5,
          mode: activeSession.mode
        }
      ];

      card.lastReviewedAt = nowStr;

      if (activeSession.mode === "forgotten_review") {
        // Long-term forgotten risk verification mode (from 180 days check)
        card.lastReviewedAt = nowStr;
        if (success || instant_0_5s) {
          // Success! Card remains Level 5 with reset lastReviewedAt
          card.pModeLevel = 5;
          card.isPerfect = true;
          card.status = "known";
          card.nextReviewAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // push out another 30 days
          setStats(prev => {
            const up = {
              ...prev,
              forgottenClears: (prev.forgottenClears || 0) + 1
            };
            saveStatsToStorage(up);
            return up;
          });
        } else {
          // Failed to remember after half a year! Demote to Lvl 2 for standard training
          card.pModeLevel = 2;
          card.isPerfect = false;
          card.status = "unknown";
          card.nextReviewAt = nowStr; // Available instantly for practice
        }
      } else if (activeSession.mode === "initial_test") {
        // First classification test for the card
        card.isInitialTested = true;
        if (instant_0_5s) {
          // 0.5s recall -> instantly graduates to P-Mode Achieved (Level 5)!
          card.pModeLevel = 5;
          card.isPerfect = true;
          card.status = "known";
          card.nextReviewAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(); // 30 days
        } else if (success) {
          // Understood meaning -> Day 1 cleared (Level 1)
          card.pModeLevel = 1;
          card.isPerfect = false;
          card.status = "known";
          card.nextReviewAt = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(); // 1 day
        } else {
          // Completely unknown -> Level 0
          card.pModeLevel = 0;
          card.isPerfect = false;
          card.status = "unknown";
          card.nextReviewAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(); // 4 hours later
        }
      } else {
        // Vision P-Mode logic
        if (activeSession.phase === "sorting") {
          // In quick sorting pass, we mark card status known/unknown
          card.status = success ? "known" : "unknown";
          if (instant_0_5s) {
            card.pModeLevel = Math.min(5, card.pModeLevel + 1);
            if (card.pModeLevel === 5) card.isPerfect = true;
            const intervalsInDays = [1, 1, 3, 7, 14, 30];
            const days = intervalsInDays[card.pModeLevel] || 1;
            card.nextReviewAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
          }
        } else {
          // In practice / active recall phase, we expect instant recall
          if (instant_0_5s) {
            // Under 0.5s -> Level Up
            card.pModeLevel = Math.min(5, card.pModeLevel + 1);
            if (card.pModeLevel === 5) card.isPerfect = true;
            card.status = "known";
            
            // Spaced interval
            const intervalsInDays = [1, 1, 3, 7, 14, 30];
            const days = intervalsInDays[card.pModeLevel] || 1;
            card.nextReviewAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
          } else if (success) {
            // Understood but slow, stay at current level, test tomorrow
            card.status = "known";
            card.nextReviewAt = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString();
          } else {
            // Wrong -> Reset level to 1, mark unknown
            card.pModeLevel = 1;
            card.isPerfect = false;
            card.status = "unknown";
            card.nextReviewAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(); // 4 hours later
          }
        }
      }

      nextArr[cardIndex] = card;
      setCards(nextArr);
      saveCardsToStorage(nextArr);
    }

    // B. Reward points
    const xpReward = instant_0_5s ? 25 : success ? 10 : 2;
    addXP(xpReward);

    setStats(prev => {
      const up = {
        ...prev,
        totalReviewsCount: prev.totalReviewsCount + 1,
        perfectCount: prev.perfectCount + (instant_0_5s ? 1 : 0)
      };
      saveStatsToStorage(up);
      return up;
    });

    // C. Step index forward and check completion
    const nextIndex = activeSession.currentIndex + 1;
    let isPhaseOver = nextIndex >= activeSession.cardsToStudy.length;

    // Track state of Known vs Unknown cards inside session
    const nextKnownIds = success ? [...activeSession.knownIds, cardId] : activeSession.knownIds;
    const nextUnknownIds = !success ? [...activeSession.unknownIds, cardId] : activeSession.unknownIds;

    if (isPhaseOver) {
      if (activeSession.mode === "vision_p" && activeSession.phase === "sorting") {
        // Just finished Sorting. Now move to memorization loop with UNKNOWN list!
        if (nextUnknownIds.length === 0) {
          // Yay! All words are already understood, session ends
          setActiveSession({
            ...activeSession,
            phase: "finished",
            knownIds: nextKnownIds,
            unknownIds: nextUnknownIds
          });
          triggerCelebEffects();
        } else {
          // Start Active Recall practice specifically with the unknown ones!
          setActiveSession({
            ...activeSession,
            phase: "practice",
            cardsToStudy: nextUnknownIds,
            currentIndex: 0,
            knownIds: nextKnownIds,
            unknownIds: nextUnknownIds
          });
        }
      } else {
        // Practice phase finished
        setActiveSession({
          ...activeSession,
          phase: "finished",
          currentIndex: nextIndex,
          knownIds: nextKnownIds,
          unknownIds: nextUnknownIds
        });
        triggerCelebEffects();
      }
    } else {
      // Step to next card
      setActiveSession({
        ...activeSession,
        currentIndex: nextIndex,
        knownIds: nextKnownIds,
        unknownIds: nextUnknownIds
      });
    }
  };

  // Skip card during session review
  const handleSessionSkip = () => {
    if (!activeSession) return;
    sfx.playClick();
    
    const nextIndex = activeSession.currentIndex + 1;
    if (nextIndex >= activeSession.cardsToStudy.length) {
      if (activeSession.mode === "vision_p" && activeSession.phase === "sorting") {
        if (activeSession.unknownIds.length === 0) {
          setActiveSession({ ...activeSession, phase: "finished" });
          triggerCelebEffects();
        } else {
          setActiveSession({
            ...activeSession,
            phase: "practice",
            cardsToStudy: activeSession.unknownIds,
            currentIndex: 0
          });
        }
      } else {
        setActiveSession({ ...activeSession, phase: "finished" });
        triggerCelebEffects();
      }
    } else {
      setActiveSession({
        ...activeSession,
        currentIndex: nextIndex
      });
    }
  };

  // --- Confetti particle celebration canvas logic ---
  const triggerCelebEffects = () => {
    sfx.playDeckComplete();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let particles: {
      x: number;
      y: number;
      color: string;
      radius: number;
      vx: number;
      vy: number;
      alpha: number;
    }[] = [];

    const colors = ["#00d2ff", "#ff007f", "#ffea00", "#00ff66", "#7000ff", "#ff6c00"];

    // Populate particles
    for (let i = 0; i < 120; i++) {
      particles.push({
        x: canvas.width / 2,
        y: canvas.height / 2 + 50,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: Math.random() * 5 + 3,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 12 - 5,
        alpha: 1
      });
    }

    let animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.2; // gravity
        p.alpha -= 0.012;

        if (p.alpha > 0) {
          alive = true;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.alpha;
          ctx.fill();
        }
      });

      if (alive) {
        requestAnimationFrame(animate);
      }
    };

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.globalAlpha = 1;
    animate();
  };

  // --- Filtering Browse view ---
  const filteredCards = cards.filter(card => {
    const deckMatch = selectedDeckId ? card.deckId === selectedDeckId : true;
    const searchMatch = card.word.toLowerCase().includes(searchQuery.toLowerCase()) || 
                        card.meaning.toLowerCase().includes(searchQuery.toLowerCase());
    
    let posMatch = true;
    if (posFilter !== "all") {
      posMatch = card.partOfSpeech === posFilter;
    }

    return deckMatch && searchMatch && posMatch;
  });

  return (
    <div className="min-h-screen bg-gradient-to-tr from-[#99f6e4] via-[#e0f2fe] to-white flex flex-col antialiased relative overflow-x-hidden" id="app-root-container">
      {/* Dynamic CG Ambient Orbs for premium iPadOS feel */}
      <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[500px] rounded-full bg-cyan-300/25 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[200px] right-[-150px] w-[600px] h-[600px] rounded-full bg-indigo-300/20 blur-[150px] pointer-events-none" />

      {/* Sparkles celebration overlay canvas */}
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-50 w-full h-full" id="celeb-particles" />

      {/* GLASS HEADER BAR */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-sky-100/50 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          {/* Custom styled outlining logo replica */}
          <VisionLogo size="sm" />
          <span className="hidden sm:inline-block px-2.5 py-0.5 text-[10px] font-bold text-sky-600 bg-sky-50 rounded-full font-mono">
            V1.2 Tablet-Pro
          </span>
        </div>

        {/* Action button on header */}
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              if (decks.length === 0) {
                alert("先に「新しい単語帳」ボタンから単語帳を追加してください🐾");
                return;
              }
              setShowAddWord(true);
              sfx.playClick();
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-md active:scale-95 transition-all"
            id="header-shortcut-add"
          >
            <Plus className="w-4 h-4" />
            単語追加 (AI対応)
          </button>
        </div>
      </header>

      {/* SYSTEM DUAL LAYOUT: Learning session overlay or Main tabbed views */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6" id="app-workspace">

        <AnimatePresence mode="wait">
          {activeSession ? (
            /* =======================================================
               A. ACTIVE LEARNING ROOM (DISTRACTION-FREE VIEW)
               ======================================================= */
            <motion.div
              key="active-session-room"
              initial={{ opacity: 0, scale: 0.98, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -15 }}
              className="bg-white min-h-[580px] rounded-3xl border border-slate-100 shadow-2xl p-6 flex flex-col justify-between"
              id="active-session-view"
            >
              {/* Session Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="text-left font-sans">
                  <span className="text-[10px] uppercase font-black tracking-wider text-sky-600 bg-sky-50 px-2.5 py-1 rounded-md border border-sky-100">
                    {activeSession.mode === "initial_test" ? "新単語・初回仕分けテスト ⚡" : "Vision P-Mode 暗記トレーニング 🔮"}
                  </span>
                  <h3 className="text-sm font-black text-slate-700 mt-2">
                    {decks.find(d => d.id === activeSession.deckId)?.name}
                  </h3>
                </div>

                <button 
                  onClick={() => {
                    sfx.playClick();
                    if(confirm("学習セッションを中断してホームに戻りますか？そこまでの学習は保存されます。")) {
                      setActiveSession(null);
                    }
                  }}
                  className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-100 rounded-xl text-xs font-bold transition-all"
                  id="btn-quit-session"
                >
                  セッション中断
                </button>
              </div>

              {/* Progress bar */}
              {activeSession.phase !== "finished" && (
                <div className="w-full mt-4 space-y-1" id="session-meter-progress">
                  <div className="relative w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="absolute top-0 left-0 h-full bg-gradient-to-r from-sky-400 to-indigo-600 rounded-full transition-all duration-300"
                      style={{ width: `${(activeSession.currentIndex / activeSession.cardsToStudy.length) * 100}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono font-bold pt-1">
                    <span>PROGRESS: {activeSession.currentIndex} / {activeSession.cardsToStudy.length} cards</span>
                    <span>{Math.floor((activeSession.currentIndex / activeSession.cardsToStudy.length) * 100)}%</span>
                  </div>
                </div>
              )}

              {/* IMMERSIVE PLAYGROUND ACCORDING TO STUDY PHASE */}
              <div className="flex-1 flex items-center justify-center py-6" id="session-interactive-stage">
                
                {/* 1. Sorting Phase visual panel (specific to P-Mode) */}
                {activeSession.phase === "sorting" && (
                  <div className="w-full text-center space-y-4">
                    <div className="bg-sky-50 border border-sky-100 p-3.5 rounded-2xl max-w-lg mx-auto text-xs text-sky-700 leading-relaxed font-sans mb-3 text-left">
                      <strong className="text-sky-800 flex items-center gap-1 font-extrabold mb-1">
                        <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                        【手順 1/2】 分かる・分からないの仕分け中
                      </strong>
                      一通りすべてを見て「すぐに意味が分かるもの」と「分からないもの」に一気に仕分けを行います。迷うものは「分からない」を選択してください。後から優先的に暗記します。
                    </div>
                    {cards.find(c => c.id === activeSession.cardsToStudy[activeSession.currentIndex]) && (
                      <WordFlipCard 
                        card={cards.find(c => c.id === activeSession.cardsToStudy[activeSession.currentIndex])!}
                        onGrade={handleSessionGrade}
                        indexInfo={`カード仕分け中: ${activeSession.currentIndex + 1}/${activeSession.cardsToStudy.length}`}
                        isInitialTest={false}
                      />
                    )}
                  </div>
                )}

                {/* 2. Recall Memorization Practice Phase */}
                {activeSession.phase === "practice" && (
                  <div className="w-full text-center space-y-4">
                    {activeSession.mode === "initial_test" ? (
                      <div className="bg-sky-50 border border-sky-100 p-3.5 rounded-2xl max-w-lg mx-auto text-xs text-sky-700 leading-relaxed font-sans mb-3 text-left">
                        <strong className="text-sky-800 flex items-center gap-1 font-extrabold mb-1">
                          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                          新単語の分類テスト（初テスト）
                        </strong>
                        新しく追加された単語の初回テストです。「0.5秒でわかる」ものは一発で<b>Pモード達成🥇</b>となります！
                      </div>
                    ) : (
                      <div className="bg-cyan-950 border border-cyan-800 p-3.5 rounded-2xl max-w-lg mx-auto text-xs text-cyan-200 leading-relaxed font-sans mb-3 text-left">
                        <strong className="text-cyan-300 flex items-center gap-1 font-extrabold mb-1">
                          <Plus className="w-3.5 h-3.5" />
                          【手順 2/2】 不明カードのアクティブリコール
                        </strong>
                        仕分けで「分からない」とされた苦手単語を集中的に覚えるフェーズです。英語を見て裏を思い出す練習をし、<strong className="text-yellow-300">0.5秒で即答できるまで練習</strong>を繰り返しましょう！
                      </div>
                    )}
                    {cards.find(c => c.id === activeSession.cardsToStudy[activeSession.currentIndex]) && (
                      <WordFlipCard 
                        card={cards.find(c => c.id === activeSession.cardsToStudy[activeSession.currentIndex])!}
                        onGrade={handleSessionGrade}
                        indexInfo={activeSession.mode === "initial_test" ? `初回テスト分類中: ${activeSession.currentIndex + 1}/${activeSession.cardsToStudy.length}` : `アクティブリコール訓練: ${activeSession.currentIndex + 1}/${activeSession.cardsToStudy.length}`}
                        isInitialTest={activeSession.mode === "initial_test"}
                      />
                    )}
                  </div>
                )}

                {/* 3. Finished Summary congratulations screen */}
                {activeSession.phase === "finished" && (
                  <div className="text-center space-y-5 max-w-md mx-auto py-8">
                    <div className="inline-flex p-4 bg-gradient-to-tr from-sky-400 to-indigo-600 rounded-3xl text-white shadow-xl animate-bounce">
                      <Award className="w-10 h-10" />
                    </div>
                    
                    <div className="space-y-2">
                      <h2 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight">学習完了！素晴らしい！</h2>
                      <p className="text-sm text-slate-500 font-sans font-medium">
                        {activeSession.mode === "initial_test" 
                          ? "新しく登録された英単語の分類テストが完了しました！進捗グラフにランクや記憶保持日が出力されます。" 
                          : "英語のアクティブリコール訓練を終了しました。記憶の定着率が大幅に向上しました。"}
                      </p>
                    </div>

                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-left text-xs text-slate-600 space-y-2">
                      <p className="font-bold text-slate-700">セッション実績（内訳）：</p>
                      <div className="flex justify-between border-b border-slate-200/50 pb-1.5">
                        <span>分類・パスした単語数：</span>
                        <span className="font-bold text-teal-600">{activeSession.knownIds.length} 語</span>
                      </div>
                      <div className="flex justify-between border-b border-slate-200/50 pb-1.5">
                        <span>未習得（暗記訓練へ）：</span>
                        <span className="font-bold text-rose-500">{activeSession.unknownIds.length} 語</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 font-sans">
                        ※Vision Pモード記憶保持判定に基づき、次回最適なタイミングで再復習が表示されます。
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        sfx.playClick();
                        setActiveSession(null);
                        setActiveTab("dashboard");
                      }}
                      className="px-6 py-3 bg-gradient-to-r from-sky-400 to-indigo-600 hover:from-sky-500 hover:to-indigo-700 text-white font-extrabold text-sm rounded-xl shadow-md w-full active:scale-95 transition-all"
                      id="btn-return-home"
                    >
                      実績・グラフを確認する
                    </button>
                  </div>
                )}

              </div>

              {/* Immersive controls skip bar */}
              {activeSession.phase !== "finished" && (
                <div className="flex justify-between items-center border-t border-slate-100 pt-4 mt-2">
                  <span className="text-[10px] text-slate-400 font-mono font-bold tracking-widest uppercase">
                    TAB/PEN DUAL ACCORD-STYLE CONTROLS
                  </span>
                  <button 
                    onClick={handleSessionSkip}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-1 bg-slate-100 rounded-lg transition-all"
                    id="btn-skip-card"
                  >
                    この単語をスキップ →
                  </button>
                </div>
              )}
            </motion.div>
          ) : (
            /* =======================================================
               B. CLIENT NAVIGATION PANEL (TAB CONTROLS)
               ======================================================= */
            <div className="space-y-6" id="dashboard-tab-panel">
              
              {/* --- DYNAMIC ALERT: LONG-TERM REVIEW Reminders ("忘れかけていませんか？") --- */}
              {(() => {
                const forgottenRiskCards = cards.filter(card => {
                  if (card.pModeLevel !== 5) return false;
                  if (!card.lastReviewedAt) return false;
                  const lastDate = new Date(card.lastReviewedAt).getTime();
                  const halfYearMs = 180 * 24 * 60 * 60 * 1000;
                  return (Date.now() - lastDate) >= halfYearMs;
                });

                if (forgottenRiskCards.length === 0) return null;

                return (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-5 rounded-3xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 text-white shadow-xl flex flex-col md:flex-row items-center gap-4 text-left relative overflow-hidden"
                    id="forgetting-risk-alert"
                  >
                    {/* Glassy backdrop decoration for premium CG look */}
                    <div className="absolute right-0 top-0 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
                    
                    <div className="p-3 bg-white/20 rounded-2xl">
                      <Zap className="w-8 h-8 text-yellow-300 fill-current animate-bounce" />
                    </div>
                    <div className="flex-1 space-y-1">
                      <h3 className="text-base font-black tracking-tight flex items-center gap-1.5 font-sans">
                        ⚠️ 忘れかけていませんか？ (長期記憶チェック)
                      </h3>
                      <p className="text-xs text-white/90 leading-relaxed font-sans">
                        Pモード達成から半年以上（180日）経った単語が <span className="font-extrabold text-sm text-yellow-200">{forgottenRiskCards.length} 語</span> あります。
                        本当に脳に定着しているか、0.5秒即答チェックに再度挑んでみましょう！
                      </p>
                    </div>

                    <button
                      onClick={() => startForgottenReviewSession(forgottenRiskCards.map(c => c.id))}
                      className="px-6 py-2.5 bg-white text-orange-600 font-extrabold text-xs rounded-xl shadow-lg hover:bg-orange-50 active:scale-95 transition-all shrink-0 font-sans"
                    >
                      今すぐ確認セッションを開始 ⚡
                    </button>
                  </motion.div>
                );
              })()}

              {/* NAVIGATION BAR TABS - Cupertino/iPadOS Segmented Control Style */}
              <div className="flex bg-slate-200/60 p-1 rounded-2xl max-w-md mx-auto shadow-inner border border-slate-300/30 gap-1" id="main-workflow-nav">
                <button
                  onClick={() => {
                    setActiveTab("decks");
                    sfx.playClick();
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black font-sans transition-all flex items-center justify-center gap-2 ${
                    activeTab === "decks" 
                      ? "bg-white text-sky-600 shadow-md scale-[1.01]" 
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                  id="nav-tab-decks"
                >
                  <Layers className="w-4 h-4 text-sky-500" />
                  <span>単語帳リスト</span>
                  <span className="text-[10px] bg-sky-100 text-sky-600 px-2 py-0.5 rounded-md font-mono">{decks.length}</span>
                </button>
                <button
                  onClick={() => {
                    setActiveTab("dashboard");
                    sfx.playClick();
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-black font-sans transition-all flex items-center justify-center gap-2 ${
                    activeTab === "dashboard" 
                      ? "bg-white text-sky-600 shadow-md scale-[1.01]" 
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                  id="nav-tab-dashboard"
                >
                  <BarChart3 className="w-4 h-4 text-sky-500" />
                  <span>学習情報・曲線</span>
                </button>
              </div>

              {/* TAB WRAPPER CONTENT ANIMATE */}
              <AnimatePresence mode="wait">
                {activeTab === "decks" && (
                  /* TAB 1: DECKS MANAGED GRID */
                  <motion.div
                    key="tab-decks-content"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    className="space-y-6"
                    id="deck-list-module"
                  >
                    {/* Upper Decks header details */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-white/70 backdrop-blur-md p-6 rounded-3xl border border-sky-100/30 shadow-xs gap-4">
                      <div className="text-left font-sans">
                        <h2 className="text-lg font-black text-slate-800 flex items-center gap-1.5">
                          📂 単語帳ごとの管理
                        </h2>
                        <p className="text-xs text-slate-500">
                          ブックごとに単語を登録・管理し、0.5秒即答「Vision Pモード」に挑戦します。
                        </p>
                      </div>
                      
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            setShowCreateDeckModal(true);
                            sfx.playClick();
                          }}
                          className="px-5 py-2.5 bg-gradient-to-r from-sky-500 via-sky-600 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-1"
                          id="btn-trigger-create-deck"
                        >
                          <Plus className="w-4 h-4 text-white" />
                          新しい単語帳を作成
                        </button>
                      </div>
                    </div>

                    {/* --- EXPERIMENTAL: TESTING SIMULATOR TOOLBOX --- */}
                    <div className="bg-white/80 border border-sky-100 rounded-3xl p-4 text-left shadow-xs space-y-3">
                      <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                        <Sliders className="w-4 h-4 text-sky-500" />
                        <h4 className="text-xs font-black text-slate-700">🧪 開発・テスト用シミュレーター (180日後のテスト用)</h4>
                      </div>
                      <p className="text-[10.5px] text-slate-500 leading-relaxed font-sans">
                        現在、初回のデータがない、または半年が経っていない場合でも「忘れかけていませんか？」機能が動くか確認できるように、シミュレーターを完備しました：
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={() => {
                            const testDeckId = "test-deck-" + Date.now();
                            const newTestDeck: WordDeck = {
                              id: testDeckId,
                              name: "日常会話必須表現 (テスト用)",
                              description: "シミュレート用のテストブック。レベル5のカードが自動登録されます。",
                              tagColor: "indigo",
                              backgroundStyle: "sunset-grad",
                              createdAt: new Date().toISOString()
                            };
                            
                            const testCardId = "test-card-" + Date.now();
                            const halfYearAgo = new Date(Date.now() - 185 * 24 * 60 * 60 * 1000).toISOString();
                            const newTestCard: WordCard = {
                              id: testCardId,
                              deckId: testDeckId,
                              word: "collaborate",
                              meaning: "共同で行う、協力する",
                              partOfSpeech: "動詞",
                              phonetic: "/kəˈlæbəreɪt/",
                              hint: "co(一緒に) + labor(働く)",
                              pModeLevel: 5,
                              isPerfect: true,
                              isInitialTested: true,
                              lastReviewedAt: halfYearAgo,
                              nextReviewAt: new Date().toISOString(),
                              additionDate: new Date().toISOString().split("T")[0],
                              status: "known",
                              createdAt: new Date().toISOString(),
                              reviewHistory: []
                            };

                            const updatedDecks = [...decks, newTestDeck];
                            const updatedCards = [...cards, newTestCard];
                            setDecks(updatedDecks);
                            setCards(updatedCards);
                            saveDecksToStorage(updatedDecks);
                            saveCardsToStorage(updatedCards);
                            sfx.playCorrect();
                            alert("テスト用書籍と半年（185日前）にPモードクリアした単語「collaborate」を追加しました！上の警告バナーを確認してください🐾");
                          }}
                          className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-700 text-[10.5px] font-bold rounded-lg border border-amber-200 transition-all"
                        >
                          Pモード(半年後)想定カードを1件テスト生成する ⚡
                        </button>

                        <button
                          onClick={() => {
                            const nowMs = Date.now();
                            const updated = cards.map(c => {
                              if (c.pModeLevel === 5) {
                                return {
                                    ...c,
                                    lastReviewedAt: new Date(nowMs - 185 * 24 * 60 * 60 * 1000).toISOString()
                                };
                              }
                              return c;
                            });
                            setCards(updated);
                            saveCardsToStorage(updated);
                            sfx.playCorrect();
                            alert("既存のすべてのPモード達成(レベル5)カードの最終学習日を185日前にセットしました。");
                          }}
                          className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 text-[10.5px] font-bold rounded-lg border border-sky-200 transition-all"
                        >
                          持っているレベル5カードを全て「半年後(忘れかけ)」にする ⏰
                        </button>

                        <button
                          onClick={() => {
                            if (confirm("全ての学習記録と作成した単語帳を完全に消去して、真っさらな初期状態に戻しますか？")) {
                              loadDefaultDataset();
                              setExpandedDeckId("");
                              alert("データベースをリセットし、まっさらな状態になりました！✨");
                            }
                          }}
                          className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10.5px] font-bold rounded-lg border border-rose-200 transition-all"
                        >
                          最初から試す（データベース完全初期化） 🗑️
                        </button>
                      </div>
                    </div>

                    {/* Decks Grid layout */}
                    {decks.length === 0 ? (
                      <div className="bg-white/65 backdrop-blur-md p-12 rounded-3xl border border-sky-100 text-center space-y-4 max-w-lg mx-auto">
                        <div className="w-16 h-16 bg-white/50 rounded-2xl flex items-center justify-center text-4xl mx-auto shadow-inner">
                          📘
                        </div>
                        <h3 className="text-base font-black text-slate-800">登録されている単語帳（ブック）がありません</h3>
                        <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                          まずは「新しい単語帳を作成」ボタンを押して、学習を開始するブックを追加しましょう🐾
                        </p>
                        <button
                          onClick={() => {
                            setShowCreateDeckModal(true);
                            sfx.playClick();
                          }}
                          className="px-6 py-2.5 bg-gradient-to-r from-sky-400 to-indigo-600 text-white font-extrabold text-xs rounded-xl shadow-md hover:shadow-lg transition-all"
                        >
                          最初の単語帳を作成 📂
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="deck-grid">
                        {decks.map((deck) => {
                          const deckCards = cards.filter(c => c.deckId === deck.id);
                          const perfectWords = deckCards.filter(c => c.pModeLevel === 5 || c.isPerfect).length;
                          const completePercent = deckCards.length > 0 
                            ? Math.floor((perfectWords / deckCards.length) * 100) 
                            : 0;

                          // Mastery Rank Calculation per vocabulary book
                          let masteryRank = "-";
                          if (deckCards.length > 0) {
                            if (completePercent === 100) masteryRank = "S+";
                            else if (completePercent >= 90) masteryRank = "S";
                            else if (completePercent >= 75) masteryRank = "A";
                            else if (completePercent >= 50) masteryRank = "B";
                            else if (completePercent >= 25) masteryRank = "C";
                            else masteryRank = "D";
                          }

                          const initialTestNeededCount = deckCards.filter(c => !c.isInitialTested).length;
                          const now = new Date();
                          const dueReviewsCount = deckCards.filter(
                            c => c.isInitialTested && (!c.nextReviewAt || new Date(c.nextReviewAt) <= now)
                          ).length;

                          const isExpanded = expandedDeckId === deck.id;

                          return (
                            <div 
                              key={deck.id}
                              className={`rounded-3xl border shadow-lg p-6 flex flex-col justify-between hover:shadow-xl hover:scale-[1.01] transition-all group relative overflow-visible ${getDeckBackgroundStyle(deck.backgroundStyle || deck.tagColor)}`}
                              id={`deck-card-${deck.id}`}
                            >
                              <div className="space-y-4">
                                {/* Deck headers */}
                                <div className="flex justify-between items-start">
                                  <div className="text-left flex-1 min-w-0 pr-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <h3 className="text-lg font-black tracking-tight text-white truncate">
                                        📘 {deck.name}
                                      </h3>
                                      {deckCards.length > 0 && (
                                        <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-white/20 border border-white/30 text-white shadow-xs">
                                          ランク {masteryRank}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-white/95 opacity-90 font-sans mt-2 line-clamp-2 leading-relaxed">
                                      {deck.description}
                                    </p>
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteDeck(deck.id);
                                    }}
                                    className="p-1 px-2.5 bg-white/10 hover:bg-white/25 text-white/90 font-black rounded-lg text-[10px] opacity-80 hover:opacity-100 transition-all shrink-0 border border-white/20 shadow-xs"
                                    title="単語帳を削除"
                                    id={`delete-deck-btn-${deck.id}`}
                                  >
                                    削除
                                  </button>
                                </div>

                                {/* Progress parameters */}
                                <div className="space-y-2 bg-black/15 p-3.5 rounded-2xl border border-white/10 text-white">
                                  <div className="flex justify-between items-center text-[11px] font-black font-sans">
                                    <span>総登録数: {deckCards.length} 語</span>
                                    <span>Pモード達成: {perfectWords}語 ({completePercent}%)</span>
                                  </div>
                                  <div className="relative w-full h-2.5 bg-white/25 rounded-full overflow-hidden">
                                    <div 
                                      className="absolute top-0 left-0 h-full bg-emerald-300 rounded-full transition-all duration-500 shadow-sm"
                                      style={{ width: `${completePercent}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Action controls row */}
                              <div className="mt-5 space-y-2">
                                {/* 2 Individual buttons required by user: 「単語追加」 & 「一覧」 */}
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    onClick={() => {
                                      setSelectedDeckId(deck.id);
                                      setShowAddWord(true);
                                      sfx.playClick();
                                    }}
                                    className="flex items-center justify-center gap-1 py-2 px-3 bg-white/15 hover:bg-white/25 text-white font-extrabold text-[11px] rounded-xl active:scale-[0.98] transition-all border border-white/20 shadow-xs"
                                  >
                                    <Plus className="w-3.5 h-3.5 text-white" />
                                    <span>単語を追加</span>
                                  </button>
                                  
                                  <button
                                    onClick={() => {
                                      setExpandedDeckId(isExpanded ? "" : deck.id);
                                      sfx.playClick();
                                    }}
                                    className={`flex items-center justify-center gap-1 py-2 px-3 text-white font-extrabold text-[11px] rounded-xl active:scale-[0.98] transition-all border border-white/20 shadow-xs ${
                                      isExpanded ? "bg-white/30 font-black border-white/40" : "bg-white/15 hover:bg-white/25"
                                    }`}
                                  >
                                    <ListCollapse className="w-3.5 h-3.5 text-white" />
                                    <span>{isExpanded ? "一覧を閉じる" : `一覧 (${deckCards.length}語)`}</span>
                                  </button>
                                </div>

                                {/* Collapsible deck index list */}
                                <AnimatePresence>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="bg-black/25 rounded-2xl p-3.5 space-y-2 border border-white/15 mt-2 max-h-[220px] overflow-y-auto">
                                        <p className="text-[10px] text-white/80 font-sans font-bold uppercase tracking-wider text-left border-b border-white/10 pb-1.5 flex justify-between">
                                          <span>📚 ブック登録単語一覧</span>
                                          <span>{deckCards.length} 語</span>
                                        </p>
                                        
                                        {deckCards.length === 0 ? (
                                          <p className="text-[11px] text-white/70 py-4 text-center font-sans font-medium">この単語帳にはまだ単語が登録されていません🐾</p>
                                        ) : (
                                          <div className="space-y-1.5 text-left">
                                            {deckCards.map(c => (
                                              <div key={c.id} className="flex items-center justify-between py-1.5 px-2 bg-white/5 hover:bg-white/15 rounded-lg text-xs transition-all font-sans text-white border border-white/5">
                                                <div className="flex-1 min-w-0 pr-1.5">
                                                  <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-black text-white text-[12px]">{c.word}</span>
                                                    <span className="px-1.5 py-0.2 text-[8px] bg-white/20 rounded-md shrink-0 font-bold">{c.partOfSpeech}</span>
                                                  </div>
                                                  <span className="text-[10.5px] text-white/90 font-medium block truncate mt-0.5">{c.meaning}</span>
                                                </div>
                                                <button
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleDeleteCard(c.id);
                                                  }}
                                                  className="p-1 px-2 text-white/60 hover:text-rose-300 rounded hover:bg-white/10 shrink-0 transition-all border border-transparent hover:border-white/10"
                                                  title="単語を削除"
                                                >
                                                  <Trash2 className="w-3.5 h-3.5 text-white/95" />
                                                </button>
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>

                                {/* Repetition training initiators */}
                                {initialTestNeededCount > 0 && (
                                  <button
                                    onClick={() => startLearningSession(deck.id, "initial_test")}
                                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-amber-400 hover:bg-amber-500 text-slate-900 font-extrabold text-[11px] rounded-xl active:scale-[0.98] transition-all cursor-pointer shadow-xs text-center border border-amber-300 animate-pulse duration-1000"
                                    id={`btn-run-initial-test-${deck.id}`}
                                  >
                                    <Sparkles className="w-3.5 h-3.5 text-slate-900" />
                                    初回仕分けテスト待ち ({initialTestNeededCount} 語) を行う
                                  </button>
                                )}

                                <button
                                  onClick={() => startLearningSession(deck.id, "vision_p")}
                                  className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 bg-white text-slate-800 hover:bg-sky-50 font-extrabold text-[11px] rounded-xl active:scale-[0.98] transition-all cursor-pointer shadow-md text-center border border-white"
                                  id={`btn-run-visionp-${deck.id}`}
                                >
                                  <Play className="w-3.5 h-3.5 text-sky-500 fill-current" />
                                  Vision Pモード復習セッション {dueReviewsCount > 0 ? `(復習残り: ${dueReviewsCount} 語)` : "(全習得へ)"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}

                {activeTab === "dashboard" && (
                  /* TAB 2: RICH STATISTICS STATSDASHBOARD */
                  <motion.div
                    key="tab-stats-content"
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                  >
                    <StatsDashboard 
                      cards={cards} 
                      stats={stats} 
                      onSelectCard={(c) => {
                        setSelectedDeckId(c.deckId);
                        setActiveTab("decks");
                        setExpandedDeckId(c.deckId);
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </AnimatePresence>

      </main>

      {/* FOOTER SYSTEM METADATA OR LAUNCH LOG */}
      <footer className="bg-slate-900 border-t border-slate-800 text-slate-500 px-6 py-6 text-center text-xs mt-12 space-y-2">
        <div className="flex justify-center flex-wrap gap-x-6 gap-y-1 font-sans font-bold">
          <span className="text-slate-400">© 2026 VisionWords Studio</span>
          <span>•</span>
          <span className="text-teal-400">アクティブリコール学習モデル</span>
          <span>•</span>
          <span className="text-cyan-400 font-black">STYLUS PEN COMPATIBLE</span>
        </div>
        <p className="text-[10px] text-slate-600 leading-relaxed font-sans max-w-xl mx-auto">
          VisionWordsは、市販・自作の多言語単語カードを電子ペンでトレースしながら、エビングハウスの忘却曲線スペースと、分かる・分からないの自動整理「Vision P-Mode」の2方向で英単語を0.5秒で思い出せるまで極限に定着させる学習アプリです。
        </p>
      </footer>

      {/* --- C. MODALS POPUPS SYSTEM AND OVERLAYS --- */}
      
      {/* 1. Vocabulary deck card creation Modal */}
      <AnimatePresence>
        {showAddWord && (
          <AddWordModal 
            decks={decks}
            selectedDeckId={selectedDeckId}
            onClose={() => setShowAddWord(false)}
            onAddCard={handleAddCard}
            onAddCardsBulk={handleAddCardsBulk}
          />
        )}
      </AnimatePresence>

      {/* 2. New Deck Creation Modal */}
      <AnimatePresence>
        {showCreateDeckModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs font-sans" id="deck-modal-overlay">
            <div className="absolute inset-0" onClick={() => setShowCreateDeckModal(false)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white w-full max-w-md rounded-3xl p-6 shadow-2xl border border-slate-100 overflow-hidden z-10 space-y-4"
              id="create-deck-modal"
            >
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <h3 className="text-base font-black text-slate-800">新しい単語帳を作成</h3>
                <button 
                  onClick={() => setShowCreateDeckModal(false)}
                  className="p-1 rounded-full text-slate-400 hover:bg-slate-100 transition-all font-sans"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateDeck} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 block text-left">単語帳の名前 *</label>
                  <input
                    type="text"
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="e.g. TOEFL必須名詞300"
                    className="w-full text-xs font-semibold p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans"
                    required
                    id="new-deck-name-input"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 block text-left">説明 / 学習の目標</label>
                  <textarea
                    value={newDeckDesc}
                    onChange={(e) => setNewDeckDesc(e.target.value)}
                    placeholder="e.g. 日常生活でよく使うハイレベルな表現を0.5秒で回答できるように練習します。"
                    rows={3}
                    className="w-full text-xs font-semibold p-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-sans"
                    id="new-deck-desc-input"
                  />
                </div>

                {/* Background style picker (CG Gradient options) with live preview */}
                <div className="space-y-2 text-left">
                  <label className="text-xs font-bold text-slate-600 block">単語帳のCG背景テーマ（カスタマイズ）</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { value: "sky-grad", label: "アクアデジタル", colors: "from-sky-400 via-cyan-500 to-indigo-600" },
                      { value: "emerald-grad", label: "ミントオーロラ", colors: "from-emerald-400 via-teal-500 to-cyan-600" },
                      { value: "sunset-grad", label: "夕焼けネオン", colors: "from-rose-400 via-pink-500 to-amber-500" },
                      { value: "midnight-grad", label: "深夜スペース", colors: "from-slate-800 via-slate-900 to-slate-950" },
                      { value: "aurora-purple", label: "コスミック紫", colors: "from-purple-500 via-indigo-500 to-pink-500" },
                    ].map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setNewDeckColor(item.value);
                          sfx.playClick();
                        }}
                        className={`p-2 rounded-xl border text-[10px] font-bold text-left flex flex-col gap-1 transition-all ${
                          newDeckColor === item.value 
                            ? "ring-2 ring-sky-500 border-sky-400 bg-sky-50" 
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className={`w-full h-4 rounded bg-gradient-to-br ${item.colors} shadow-xs`} />
                        <span className="text-slate-700 truncate mt-0.5">{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pre-render real-time preview card */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-left">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2 font-sans">リアルタイム 3Dプレビュー</p>
                  <div className={`rounded-2xl p-4 shadow-md ${getDeckBackgroundStyle(newDeckColor)} transition-all text-left`}>
                    <h4 className="text-sm font-black text-white truncate">📘 {newDeckName || "無題の単語帳"}</h4>
                    <p className="text-[10px] text-white/90 line-clamp-1 mt-1 font-sans">{newDeckDesc || "ここに説明文が表示されます。"}</p>
                    <div className="mt-4 pt-2 border-t border-white/20 flex justify-between items-center text-[9px] font-bold">
                      <span className="text-white/80">登録単語数: 0 語</span>
                      <span className="text-white/80">PREVIEW</span>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all pt-2.5 flex justify-center items-center gap-1 active:scale-[0.98]"
                  id="new-deck-submit-btn"
                >
                  <Plus className="w-4 h-4" />
                  単語帳を作成して開始
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}

// --- Dynamic Deck Background Resolver helper inline ---
const getDeckBackgroundStyle = (style?: string) => {
  switch (style) {
    case "sky-grad":
      return "bg-gradient-to-br from-sky-450 via-cyan-500 to-indigo-600 text-white border-transparent";
    case "emerald-grad":
      return "bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 text-white border-transparent";
    case "sunset-grad":
      return "bg-gradient-to-br from-rose-400 via-pink-500 to-amber-500 text-white border-transparent";
    case "midnight-grad":
      return "bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white border-transparent";
    case "aurora-purple":
      return "bg-gradient-to-br from-purple-500 via-indigo-500 to-pink-500 text-white border-transparent";
    default:
      return "bg-gradient-to-br from-sky-450 via-cyan-500 to-indigo-600 text-white border-transparent";
  }
};

// Mascot speech comments list
const ibotanQuotes = [
  "0.5秒の即答が記憶定着への最高の鍵だよ！指やペンを動かしてたくさん練習してね！🐾",
  "新しく追加した単語は、まず初回仕分けテスト（未テスト）をやって記憶レベルを分けよう！📝",
  "Pモードを達成した単語も、半年後に『忘れかけていませんか？』が出たら再点検しようね。🔍",
  "一度間違えちゃっても気にしないで！繰り返すごとに脳が定着を自動で補うよ。🔋",
  "このアクアリキッドのグラデーション、気に入ってくれた？今日も一緒にがんばろう！🐱",
  "スタイラスペンや指でカード上に直接書き込むと、暗記効率がさらに高まるよ！💡"
];
