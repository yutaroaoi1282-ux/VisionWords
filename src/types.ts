export interface WordCard {
  id: string;
  deckId: string;
  word: string;
  meaning: string;
  partOfSpeech: string;
  phonetic?: string;
  hint?: string;
  exampleEN?: string;
  exampleJA?: string;
  savedDrawing?: string; // Data URL of the handwritten drawing saved on this card
  
  // Review Status
  status: 'known' | 'unknown'; // Vision P-Mode sorting classification
  isPerfect: boolean; // Recalled perfectly within 0.5s -> P-Mode Achieved
  pModeLevel: number; // 0: Added/Not Tested, 1: 1 Day Clear, 2: 3 Days Clear, 3: 7 Days Clear, 4: 14 Days Clear, 5: 30 Days / P-Mode Achieved
  isInitialTested: boolean; // Has this card completed its Initial test (0.5s recall vs normal recall vs forget)
  additionDate: string; // YYYY-MM-DD for grouping
  lastReviewedAt: string | null; // ISO Date String
  nextReviewAt: string | null; // ISO Date String
  createdAt: string;
  
  // History tracking for analytical curves
  reviewHistory: Array<{
    date: string;
    success: boolean;
    responseSpeedSec?: number; // to track the 0.5s target
    mode: 'vision_p' | 'initial_test';
  }>;
}

export interface WordDeck {
  id: string;
  name: string;
  description: string;
  tagColor: string; // Tailwind color name like 'amber', 'emerald', 'sky', 'indigo', 'rose'
  backgroundStyle?: string; // Predefined CG gradient background identifier
  createdAt: string;
}

export interface UserStats {
  streak: number;
  lastActiveDate: string | null;
  xp: number;
  totalReviewsCount: number;
  perfectCount: number; // P-Mode Achieved count
  level: number;
  forgottenClears?: number; // 忘れかけクリア数
}
