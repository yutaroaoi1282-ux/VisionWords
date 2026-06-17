import React from "react";
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from "recharts";
import { 
  TrendingUp, Award, Zap, Calendar, Library, 
  Clock, ArrowUpRight, GraduationCap, CheckCircle, RotateCcw
} from "lucide-react";
import { WordCard, UserStats } from "../types";

interface StatsDashboardProps {
  cards: WordCard[];
  stats: UserStats;
  onSelectCard?: (card: WordCard) => void;
}

export default function StatsDashboard({ cards, stats, onSelectCard }: StatsDashboardProps) {
  // 1. Calculate P-Mode Milestone Levels (0 to 5)
  const levelCounts = [0, 0, 0, 0, 0, 0]; // levels 0 to 5
  cards.forEach(card => {
    const lvl = card.pModeLevel >= 0 && card.pModeLevel <= 5 ? card.pModeLevel : 0;
    levelCounts[lvl]++;
  });

  const curveData = [
    { name: "未テスト (Init)", value: levelCounts[0], description: "初回の仕分けテストが未完了" },
    { name: "1日クリア (D1)", value: levelCounts[1], description: "24時間の記憶保持" },
    { name: "3日クリア (D3)", value: levelCounts[2], description: "短期の記憶定着" },
    { name: "7日クリア (W1)", value: levelCounts[3], description: "中期の記憶定着" },
    { name: "14日クリア (W2)", value: levelCounts[4], description: "長期の記憶定着期" },
    { name: "Pモード達成🎯", value: levelCounts[5], description: "30日連続即答！確実な長期記憶として脳内定着" }
  ];

  // 2. Mastery status: P-Mode Achieved vs Remaining
  const pModeAchievedCount = cards.filter(c => c.isPerfect || c.pModeLevel === 5).length;
  const learningCount = cards.length - pModeAchievedCount;
  
  const pieData = [
    { name: "Pモード達成済", value: pModeAchievedCount, color: "#0ea5e9" }, // sky-500
    { name: "トレーニング中", value: learningCount, color: "#cbd5e1" } // slate-300
  ];

  // 3. XP Level Progress
  const xpNeededForNextLevel = 100;
  const currentXPPercent = Math.min(100, Math.floor((stats.xp % xpNeededForNextLevel)));

  // 4. Words due for P-Mode reviews today
  const now = new Date();
  const dueCards = cards.filter(card => {
    if (!card.nextReviewAt) return true; // new cards are due
    return new Date(card.nextReviewAt) <= now;
  });

  return (
    <div className="space-y-6" id="dashboard-container">
      {/* Upper Stats Deck in gorgeous Sky Palette */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4" id="stats-bento-grid">
        {/* Streak */}
        <div className="bg-gradient-to-br from-sky-400 via-sky-500 to-indigo-600 p-4 rounded-2xl text-white shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-bold font-sans text-sky-100 uppercase tracking-widest">継続学習日数</p>
            <h3 className="text-xl sm:text-2xl font-black font-sans">{stats.streak} <span className="text-xs">日</span></h3>
          </div>
          <div className="p-1.5 sm:p-2 bg-white/20 rounded-xl shrink-0">
            <Zap className="w-4 h-4 sm:w-5 h-5 text-yellow-300 fill-current animate-pulse" />
          </div>
        </div>

        {/* Total Cards */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-4 rounded-2xl text-white shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-bold font-sans text-slate-300 uppercase tracking-widest">総登録単語数</p>
            <h3 className="text-xl sm:text-2xl font-black font-sans">{cards.length} <span className="text-xs">語</span></h3>
          </div>
          <div className="p-1.5 sm:p-2 bg-white/10 rounded-xl shrink-0">
            <Library className="w-4 h-4 sm:w-5 h-5 text-sky-300" />
          </div>
        </div>

        {/* P-Mode Achieved (formerly 0.5s Perfect) */}
        <div className="bg-gradient-to-br from-cyan-400 to-sky-500 p-4 rounded-2xl text-slate-950 shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-extrabold font-sans text-sky-900 uppercase tracking-widest">Pモード達成</p>
            <h3 className="text-xl sm:text-2xl font-black font-sans">{pModeAchievedCount} <span className="text-xs">語</span></h3>
          </div>
          <div className="p-1.5 sm:p-2 bg-sky-900/10 rounded-xl shrink-0">
            <Award className="w-4 h-4 sm:w-5 h-5 text-indigo-900" />
          </div>
        </div>

        {/* 忘れかけクリア数 (New Metric Required) */}
        <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-4 rounded-2xl text-white shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-bold font-sans text-indigo-100 uppercase tracking-widest">忘れかけクリア数</p>
            <h3 className="text-xl sm:text-2xl font-black font-sans">{stats.forgottenClears || 0} <span className="text-xs">語</span></h3>
          </div>
          <div className="p-1.5 sm:p-2 bg-white/20 rounded-xl shrink-0">
            <RotateCcw className="w-4 h-4 sm:w-5 h-5 text-indigo-200 animate-spin-slow" />
          </div>
        </div>

        {/* Total EXP */}
        <div className="bg-gradient-to-br from-teal-400 to-emerald-500 p-4 rounded-2xl text-slate-950 shadow-md flex items-center justify-between">
          <div className="space-y-1">
            <p className="text-[10px] font-extrabold font-sans text-emerald-950 uppercase tracking-widest">獲得 (XP)</p>
            <h3 className="text-xl sm:text-2xl font-black font-mono text-slate-950">{stats.xp} <span className="text-xs">XP</span></h3>
          </div>
          <div className="p-1.5 sm:p-2 bg-white/20 rounded-xl shrink-0">
            <GraduationCap className="w-4 h-4 sm:w-5 h-5 text-teal-900" />
          </div>
        </div>
      </div>

      {/* Level bar */}
      <div className="bg-white/80 backdrop-blur-md p-5 rounded-2xl border border-sky-100 shadow-sm space-y-3" id="xp-profile-card">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-sky-600 text-white font-black flex items-center justify-center text-lg shadow-md animate-pulse">
              {stats.level}
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-800">VisionWords 習得レベル</h4>
              <p className="text-[10px] text-slate-400 font-sans">100 XP獲得ごとにレベルアップします</p>
            </div>
          </div>
          <span className="text-xs font-bold text-sky-600 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-100">
            Next Level: {xpNeededForNextLevel - (stats.xp % xpNeededForNextLevel)} XP必要
          </span>
        </div>
        
        {/* Progress Bar */}
        <div className="relative w-full h-3.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/50">
          <div 
            className="absolute top-0 left-0 h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full transition-all duration-500"
            style={{ width: `${currentXPPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] font-bold text-slate-400">
          <span>{stats.xp % xpNeededForNextLevel} / 100 XP</span>
          <span>{currentXPPercent}%</span>
        </div>
      </div>

      {/* Graphical Chart Bento */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="charts-bento-row">
        {/* Memory Stages Bar Chart */}
        <div className="lg:col-span-2 bg-white/90 backdrop-blur-md p-5 rounded-3xl border border-sky-100 shadow-sm flex flex-col justify-between" id="ebbinghaus-stage-chart">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-base font-black text-slate-800 flex items-center gap-1.5">
                <TrendingUp className="w-4.5 h-4.5 text-sky-500" />
                Pモード段階別・定着レベル分布 (〜1ヶ月)
              </h3>
              <p className="text-[11px] text-slate-400">Pモードの1ヶ月完了段階までの、学習カードの長期記憶プロセス推移です。</p>
            </div>
          </div>

          <div className="h-[210px] w-full mt-2 font-sans text-xs">
            {cards.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 font-bold">
                登録された単語がありません。
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={curveData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#64748b" fontSize={9} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={9} allowDecimals={false} axisLine={false} />
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-slate-900 border border-slate-800 text-white p-3 rounded-xl text-xs shadow-lg font-sans">
                            <p className="font-extrabold text-sky-400">{data.name}</p>
                            <p className="text-[10px] text-slate-300 mt-0.5 leading-relaxed">{data.description}</p>
                            <p className="text-xs mt-2 font-bold">カード数: <span className="text-amber-300 text-sm font-black">{data.value}</span> 語</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="value" fill="url(#colorCurve)" radius={[6, 6, 0, 0]}>
                    {curveData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={index === 5 ? "#0284c7" : index === 0 ? "#94a3b8" : "#38bdf8"} 
                      />
                    ))}
                  </Bar>
                  <defs>
                    <linearGradient id="colorCurve" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.9}/>
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.8}/>
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Known Ratio Pie Chart */}
        <div className="bg-white/90 backdrop-blur-md p-5 rounded-3xl border border-sky-100 shadow-sm flex flex-col justify-between" id="retention-pie-chart">
          <div>
            <h3 className="text-base font-black text-slate-800 flex items-center gap-1.5">
              <CheckCircle className="w-4.5 h-4.5 text-sky-500" />
              Pモード最終達成率
            </h3>
            <p className="text-[11px] text-slate-400">総単語における達成比率です。</p>
          </div>

          <div className="h-[140px] w-full flex justify-center items-center relative mt-2 font-sans">
            {cards.length === 0 ? (
              <div className="text-slate-400 text-xs">データなし</div>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={60}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                {/* Embedded Center Stat */}
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-lg font-black text-sky-600">
                    {cards.length > 0 ? Math.floor((pModeAchievedCount / cards.length) * 100) : 0}%
                  </span>
                  <span className="text-[9px] text-slate-400 font-bold uppercase">達成率</span>
                </div>
              </>
            )}
          </div>

          <div className="space-y-1.5 mt-3 text-xs font-sans">
            <div className="flex justify-between items-center text-slate-600">
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                Pモード達成済:
              </span>
              <span className="font-extrabold text-slate-800">{pModeAchievedCount} 語</span>
            </div>
            <div className="flex justify-between items-center text-slate-600">
              <span className="flex items-center gap-1.5 font-semibold">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
                暗記訓練中:
              </span>
              <span className="font-extrabold text-slate-800">{learningCount} 語</span>
            </div>
          </div>
        </div>
      </div>

      {/* Due Repetition Queue Table */}
      <div className="bg-white/95 backdrop-blur-md p-5 rounded-3xl border border-sky-100 shadow-sm" id="repetition-review-list">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4.5 h-4.5 text-sky-500" />
            <h3 className="text-base font-black text-slate-800">Pモード・復習テスト待ち ({dueCards.length} 語)</h3>
          </div>
          <span className="text-xs px-2.5 py-1 bg-sky-50 text-sky-600 font-bold rounded-lg flex items-center gap-1 font-sans border border-sky-100">
            <Clock className="w-3 h-3 text-sky-500" />
            Re-test Queue
          </span>
        </div>

        {dueCards.length === 0 ? (
          <div className="p-8 text-center text-sm font-sans text-slate-400 bg-sky-50/50 rounded-2xl border border-dashed border-sky-200">
            素晴らしい！現在すべての英単語が十分な記憶保持段階に入っています 🌟
          </div>
        ) : (
          <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1" id="due-scroll-container">
            {dueCards.slice(0, 15).map((card) => (
              <div 
                key={card.id}
                onClick={() => onSelectCard?.(card)}
                className="flex items-center justify-between p-3 bg-sky-50/20 hover:bg-sky-50/60 rounded-xl border border-sky-100/50 cursor-pointer transition-all hover:translate-x-1"
              >
                <div className="flex items-center gap-3">
                  <div className="text-left">
                    <span className="text-sm font-bold text-slate-800 tracking-tight">{card.word}</span>
                    <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px] sm:max-w-md">{card.meaning}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right text-[10px] font-sans">
                    <p className="font-bold text-slate-400">記憶保持段階</p>
                    <p className="text-sky-600 font-extrabold">段階 {card.pModeLevel} / 5</p>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-sky-400" />
                </div>
              </div>
            ))}
            {dueCards.length > 15 && (
              <p className="text-center text-[10px] font-sans text-slate-400 mt-1">
                他、{dueCards.length - 15}件の課題が控えています。
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
