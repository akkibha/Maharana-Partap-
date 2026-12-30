import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crown,
  Lock,
  Play,
  Shield,
  Star,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BattleArena } from './components/BattleArena';
import { ChauparGame } from './components/ChauparGame';
import { OnlineArena } from './components/OnlineArena';
import { ArmoryView } from './components/ArmoryView';
import { LorePdfView } from './components/LorePdfView';
import { useAuth } from './contexts/AuthContext';
import { CHAPTERS, TOTAL_LEVELS, getChapterForLevel, getLevelDef } from './game/levels';
import { CHAPTER_DISPATCHES } from './game/history';
import { fetchCloudSave, syncCloudSaveAndLeaderboard } from './game/online';
import { preloadAllGameSprites } from './game/sprites';
import { getUpgradeCost, loadSave, persistSave } from './game/storage';
import { mewarAudio } from './game/audio';
import {
  ART_ASSETS,
  SPRITE_ASSETS,
  type GameSaveData,
  type ScreenView,
  type UpgradeLevels,
} from './game/types';

const CHARACTER_ROSTER = [
  { name: 'Maharana Pratap', role: 'Hero · On Chetak', img: SPRITE_ASSETS.hero.url },
  { name: 'Warlord Commander', role: 'Chapter Boss', img: SPRITE_ASSETS.boss.url },
  { name: 'Cavalry Lancer', role: 'Mounted Guard', img: SPRITE_ASSETS.cavalry.url },
  { name: 'Shield Guard', role: 'Heavy Infantry', img: SPRITE_ASSETS.shield.url },
  { name: 'Mughal Swordsman', role: 'Melee Vanguard', img: SPRITE_ASSETS.swordsman.url },
  { name: 'Royal Archer', role: 'Ranged Marksman', img: SPRITE_ASSETS.archer.url },
];

export default function App() {
  const { user, authReady } = useAuth();
  const [save, setSave] = useState<GameSaveData>(() => loadSave());
  const [screen, setScreen] = useState<ScreenView>('TITLE_MENU');
  const [selectedChapterId, setSelectedChapterId] = useState<number>(() =>
    getChapterForLevel(loadSave().highestUnlocked).id,
  );
  const [activeLevelNum, setActiveLevelNum] = useState<number>(() => loadSave().highestUnlocked);

  // Preload realistic transparent cutout sprites immediately for zero-pop-in battles
  useEffect(() => {
    void preloadAllGameSprites();
  }, []);

  // Merge cloud save once on sign-in
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    void (async () => {
      try {
        const cloud = await fetchCloudSave(user.uid);
        if (cancelled || !cloud) return;
        setSave((prev) => ({
          ...prev,
          highestUnlocked: Math.max(prev.highestUnlocked, Number(cloud.highestUnlocked) || 1),
          totalMohurs: Math.max(prev.totalMohurs, Number(cloud.totalMohurs) || 0),
          totalScore: Math.max(prev.totalScore, Number(cloud.totalScore) || 0),
          chauparWins: Math.max(prev.chauparWins, Number(cloud.chauparWins) || 0),
          chauparMatches: Math.max(prev.chauparMatches, Number(cloud.chauparMatches) || 0),
          upgrades: {
            talwar: Math.max(prev.upgrades.talwar, Number(cloud.upgrades?.talwar) || 1),
            bhala: Math.max(prev.upgrades.bhala, Number(cloud.upgrades?.bhala) || 1),
            katar: Math.max(prev.upgrades.katar, Number(cloud.upgrades?.katar) || 1),
            dhal: Math.max(prev.upgrades.dhal, Number(cloud.upgrades?.dhal) || 1),
            chetak: Math.max(prev.upgrades.chetak, Number(cloud.upgrades?.chetak) || 1),
          },
          levelStars: {
            ...prev.levelStars,
            ...(cloud.levelStars && typeof cloud.levelStars === 'object' ? cloud.levelStars : {}),
          },
        }));
      } catch {
        // Offline / rules fallback stays on localSave
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  useEffect(() => {
    mewarAudio.setMuted(save.muted);
    persistSave(save);
  }, [save]);

  useEffect(() => {
    if (screen !== 'PLAYING') {
      mewarAudio.stopWarDrums();
    }
  }, [screen]);

  const handleSyncNow = useCallback(async () => {
    if (!user) return;
    await syncCloudSaveAndLeaderboard(
      user.uid,
      user.displayName || user.email?.split('@')[0] || 'Mewar Warrior',
      user.photoURL || '',
      save,
    );
  }, [user, save]);

  const activeLevelDef = useMemo(() => getLevelDef(activeLevelNum), [activeLevelNum]);
  const selectedChapter = useMemo(
    () => CHAPTERS.find((c) => c.id === selectedChapterId) || CHAPTERS[0],
    [selectedChapterId],
  );

  const totalStars = useMemo(
    () => Object.values(save.levelStars).reduce((sum, s) => sum + s, 0),
    [save.levelStars],
  );

  const handleToggleMute = useCallback(() => {
    setSave((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleStartLevel = useCallback((num: number) => {
    const clamped = Math.min(TOTAL_LEVELS, Math.max(1, num));
    setActiveLevelNum(clamped);
    setSelectedChapterId(getChapterForLevel(clamped).id);
    setScreen('PLAYING');
  }, []);

  const handleVictory = useCallback(
    (levelNum: number, stars: number, score: number, mohurs: number) => {
      setSave((prev) => {
        const prevStars = prev.levelStars[levelNum] || 0;
        const prevBest = prev.levelBestScore[levelNum] || 0;
        const nextHighest = Math.min(TOTAL_LEVELS, Math.max(prev.highestUnlocked, levelNum + 1));
        return {
          ...prev,
          highestUnlocked: nextHighest,
          totalMohurs: prev.totalMohurs + mohurs,
          totalScore: prev.totalScore + Math.max(0, score - prevBest),
          levelStars: {
            ...prev.levelStars,
            [levelNum]: Math.max(prevStars, stars),
          },
          levelBestScore: {
            ...prev.levelBestScore,
            [levelNum]: Math.max(prevBest, score),
          },
        };
      });
    },
    [],
  );

  const handleNextLevel = useCallback(() => {
    setActiveLevelNum((prev) => {
      const next = Math.min(TOTAL_LEVELS, prev + 1);
      setSelectedChapterId(getChapterForLevel(next).id);
      return next;
    });
  }, []);

  const handleExitToMap = useCallback(() => {
    setScreen('LEVEL_SELECT');
  }, []);

  const handleUpgrade = useCallback((key: keyof UpgradeLevels) => {
    setSave((prev) => {
      const current = prev.upgrades[key];
      if (current >= 10) return prev;
      const cost = getUpgradeCost(current);
      if (prev.totalMohurs < cost) return prev;
      mewarAudio.playParry();
      return {
        ...prev,
        totalMohurs: prev.totalMohurs - cost,
        upgrades: {
          ...prev.upgrades,
          [key]: current + 1,
        },
      };
    });
  }, []);

  const handleChauparComplete = useCallback((won: boolean, mohursEarned: number) => {
    setSave((prev) => ({
      ...prev,
      totalMohurs: prev.totalMohurs + mohursEarned,
      chauparWins: prev.chauparWins + (won ? 1 : 0),
      chauparMatches: prev.chauparMatches + 1,
    }));
  }, []);

  const togglePracticeUnlock = useCallback(() => {
    setSave((prev) => ({ ...prev, practiceAllUnlocked: !prev.practiceAllUnlocked }));
  }, []);

  // Full-viewport Combat Canvas Mode
  if (screen === 'PLAYING') {
    return (
      <BattleArena
        level={activeLevelDef}
        upgrades={save.upgrades}
        muted={save.muted}
        onToggleMute={handleToggleMute}
        onVictory={handleVictory}
        onNextLevel={handleNextLevel}
        onExitToMap={handleExitToMap}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#120d0a] text-[#fdf4e3] flex flex-col">
      {/* Clean 1-row, 3-zone Royal Navigation Bar */}
      <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 bg-[#120d0a]/92 backdrop-blur-sm border-b border-amber-500/20 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setScreen('TITLE_MENU')}
          className="flex items-center gap-2.5 text-left cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-[#d95b16] text-amber-50 inline-flex items-center justify-center shrink-0">
            <Swords className="w-4 h-4" />
          </span>
          <span className="font-display text-sm sm:text-base font-bold tracking-wider text-amber-50">
            Maharana Pratap
          </span>
        </button>

        <nav className="hidden md:flex items-center gap-6">
          {(
            [
              ['LEVEL_SELECT', 'Campaign'],
              ['ONLINE', 'Online'],
              ['CHAUPAR', 'Chaupar'],
              ['ARMORY', 'Armory'],
              ['LORE', 'Lore'],
            ] as Array<[ScreenView, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setScreen(id)}
              className={`text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                screen === id ? 'text-amber-300' : 'text-amber-100/70 hover:text-amber-100'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => handleStartLevel(save.highestUnlocked)}
          className="h-9 px-4 rounded-lg bg-[#d95b16] hover:bg-orange-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Play Lv {save.highestUnlocked}
        </button>
      </header>

      {/* Mobile Navigation Strip */}
      <nav className="md:hidden px-4 py-2 bg-[#160f0b] border-b border-amber-500/15 flex items-center justify-between gap-2 overflow-x-auto">
        {(
          [
            ['TITLE_MENU', 'Home'],
            ['LEVEL_SELECT', 'Campaign'],
            ['ONLINE', 'Online'],
            ['CHAUPAR', 'Chaupar'],
            ['ARMORY', 'Armory'],
            ['LORE', 'Lore'],
          ] as Array<[ScreenView, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setScreen(id)}
            className={`text-xs font-semibold px-2.5 py-1.5 rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
              screen === id ? 'text-amber-300 bg-amber-500/12' : 'text-amber-100/70'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Screen Content */}
      <main className="flex-1">
        {screen === 'TITLE_MENU' && (
          <div>
            {/* Full-Bleed Hero Banner */}
            <section className="relative w-full min-h-[76vh] flex items-end overflow-hidden border-b border-amber-500/20">
              <img
                src={ART_ASSETS.hero}
                alt="Maharana Pratap riding Chetak overlooking the Aravalli forts at sunset"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-[#120d0a]/55 to-[#120d0a]/25" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#120d0a]/90 via-[#120d0a]/45 to-transparent" />

              <div className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 py-14 sm:py-20 space-y-6">
                <p className="text-xs font-mono tracking-[0.2em] text-amber-400">
                  400 YEARS · 1 HERO · 260 HISTORICAL STAGES
                </p>
                <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-amber-50 leading-[1.06] max-w-3xl">
                  Legend of Mewar
                </h1>
                <p className="text-sm sm:text-base text-amber-100/85 max-w-xl leading-relaxed">
                  Ride Chetak through ten historical Rajputana theatres from Kumbhalgarh to Haldighati and Dewair, forge authentic royal arms, and challenge the court at traditional Chaupar.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleStartLevel(save.highestUnlocked)}
                    className="h-12 px-7 rounded-xl bg-[#d95b16] hover:bg-orange-600 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Play Campaign
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('ONLINE')}
                    className="h-12 px-6 rounded-xl bg-[#1a120d]/85 hover:bg-amber-500/15 border border-amber-400/50 text-amber-100 font-semibold text-sm cursor-pointer whitespace-nowrap"
                  >
                    Play Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('CHAUPAR')}
                    className="h-12 px-5 rounded-xl bg-[#1a120d]/75 hover:bg-amber-500/15 border border-amber-500/30 text-amber-200 font-medium text-sm cursor-pointer whitespace-nowrap"
                  >
                    Chaupar
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={save.muted ? 'Unmute game audio' : 'Mute game audio'}
                    className="h-12 w-12 rounded-xl bg-[#1a120d]/85 hover:bg-amber-500/15 border border-amber-500/30 text-amber-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    {save.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>

                {/* Unboxed 4-column Progress & Scope Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-8 border-t border-amber-400/20 max-w-2xl">
                  <div>
                    <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {TOTAL_LEVELS}
                    </p>
                    <p className="text-xs text-amber-100/70">Playable Levels</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {totalStars} / {TOTAL_LEVELS * 3}
                    </p>
                    <p className="text-xs text-amber-100/70">Stars Earned</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {save.totalMohurs.toLocaleString()}
                    </p>
                    <p className="text-xs text-amber-100/70">Gold Mohurs</p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-amber-300 tabular-nums">
                      {save.chauparWins}W
                    </p>
                    <p className="text-xs text-amber-100/70">Chaupar Wins</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Quick Mode Showcase Grid */}
            <section className="max-w-6xl mx-auto px-4 sm:px-8 py-14 space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-mono tracking-widest text-amber-400">
                    HISTORICAL THEATRES & HERITAGE
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 mt-1">
                    Explore Rajputana
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('LEVEL_SELECT')}
                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  Open All 10 Chapters →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <button
                  type="button"
                  onClick={() => setScreen('LEVEL_SELECT')}
                  className="group relative h-64 rounded-2xl overflow-hidden border border-amber-500/25 text-left cursor-pointer"
                >
                  <img
                    src={ART_ASSETS.haldighati}
                    alt="Haldighati canyon pass"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-[#120d0a]/40 to-transparent" />
                  <div className="relative z-10 h-full p-6 flex flex-col justify-end">
                    <p className="text-[11px] font-mono text-amber-300">260 STAGES · 10 FORTS</p>
                    <h3 className="font-display text-xl font-bold text-amber-50 mt-1">
                      Campaign Map
                    </h3>
                    <p className="text-xs text-amber-100/75 mt-1">
                      Battle from Kumbhalgarh to Haldighati and Dewair with boss duels.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('ARMORY')}
                  className="group relative h-64 rounded-2xl overflow-hidden border border-amber-500/25 text-left cursor-pointer"
                >
                  <img
                    src={ART_ASSETS.chittorgarh}
                    alt="Chittorgarh fortress battlements"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-[#120d0a]/40 to-transparent" />
                  <div className="relative z-10 h-full p-6 flex flex-col justify-end">
                    <p className="text-[11px] font-mono text-amber-300">TALWAR · BHALA · KATAR</p>
                    <h3 className="font-display text-xl font-bold text-amber-50 mt-1">
                      Royal Armory
                    </h3>
                    <p className="text-xs text-amber-100/75 mt-1">
                      Spend Gold Mohurs to sharpen weapons, Dhal shield, and Chetak.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setScreen('CHAUPAR')}
                  className="group relative h-64 rounded-2xl overflow-hidden border border-amber-500/25 text-left cursor-pointer"
                >
                  <img
                    src={ART_ASSETS.kumbhalgarh}
                    alt="Kumbhalgarh dawn fortress"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#120d0a] via-[#120d0a]/40 to-transparent" />
                  <div className="relative z-10 h-full p-6 flex flex-col justify-end">
                    <p className="text-[11px] font-mono text-amber-300">6 COWRIE SHELLS · VS AI</p>
                    <h3 className="font-display text-xl font-bold text-amber-50 mt-1">
                      Traditional Chaupar
                    </h3>
                    <p className="text-xs text-amber-100/75 mt-1">
                      Play Rajasthan’s royal cross-board race and win bonus Mohurs.
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Realistic Characters Showcase Strip */}
            <section className="max-w-6xl mx-auto px-4 sm:px-8 pb-16 space-y-6">
              <div>
                <p className="text-xs font-mono tracking-widest text-amber-400">
                  PHOTOREALISTIC RAJPUTANA &amp; MUGHAL WARRIORS
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 mt-1">
                  Real Characters of Mewar
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {CHARACTER_ROSTER.map((ch) => (
                  <div
                    key={ch.name}
                    className="rounded-xl overflow-hidden border border-amber-500/25 bg-[#1b120e] flex flex-col"
                  >
                    <div className="aspect-[4/5] bg-gradient-to-b from-[#f4e7cb] to-[#e4cea2] p-2.5 flex items-center justify-center">
                      <img
                        src={ch.img}
                        alt={ch.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="p-3">
                      <p className="font-display text-xs font-bold text-amber-50 truncate">{ch.name}</p>
                      <p className="text-[11px] text-amber-200/65 mt-0.5 truncate">{ch.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {screen === 'LEVEL_SELECT' && (
          <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono tracking-widest text-amber-400">
                  PROGRESS: {save.highestUnlocked} / {TOTAL_LEVELS} UNLOCKED · {totalStars} STARS
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 mt-1">
                  Campaign of Mewar
                </h1>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs text-amber-100/85 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={save.practiceAllUnlocked}
                  onChange={togglePracticeUnlock}
                  className="w-4 h-4 accent-[#d95b16] cursor-pointer"
                />
                Unlock All 260 Levels (Practice Mode)
              </label>
            </div>

            {/* 10 Historical Chapters Selector Rail */}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {CHAPTERS.map((ch) => {
                const active = ch.id === selectedChapter.id;
                const chapterUnlocked = save.practiceAllUnlocked || save.highestUnlocked >= ch.levelStart;
                let chStars = 0;
                for (let lv = ch.levelStart; lv <= ch.levelEnd; lv++) {
                  chStars += save.levelStars[lv] || 0;
                }
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSelectedChapterId(ch.id)}
                    className={`px-3.5 py-2.5 rounded-xl border text-left shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#2a170f] border-amber-400 text-amber-50'
                        : 'bg-[#18110d] border-amber-500/20 text-amber-100/70 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-mono">
                      <span>CH {ch.id}</span>
                      {!chapterUnlocked && <Lock className="w-3 h-3 opacity-60" />}
                      <span className="text-amber-300 tabular-nums ml-1">{chStars}/78★</span>
                    </div>
                    <p className="text-xs font-semibold whitespace-nowrap mt-0.5">{ch.location}</p>
                  </button>
                );
              })}
            </div>

            {/* Selected Chapter Preview Banner */}
            <div className="relative rounded-2xl overflow-hidden border border-amber-500/30 min-h-[170px] flex items-end">
              <img
                src={selectedChapter.backdropUrl}
                alt={selectedChapter.location}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#120d0a]/95 via-[#120d0a]/70 to-transparent" />
              <div className="relative z-10 p-6 max-w-2xl space-y-1.5">
                <p className="text-xs font-mono text-amber-400">
                  CHAPTER {selectedChapter.id} · {selectedChapter.era} · LEVELS {selectedChapter.levelStart}–{selectedChapter.levelEnd}
                </p>
                <h2 className="font-display text-2xl font-bold text-amber-50">
                  {selectedChapter.title}
                </h2>
                <p className="text-xs sm:text-sm text-amber-100/80">
                  {CHAPTER_DISPATCHES[selectedChapter.id]?.historicalFact || selectedChapter.summary}
                </p>
                <p className="text-xs font-mono text-amber-300 pt-1 inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Chapter Commander: {selectedChapter.bossName}
                </p>
              </div>
            </div>

            {/* 26 Playable Stage Tiles for Active Chapter */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {Array.from({ length: 26 }, (_, idx) => {
                const lvNum = selectedChapter.levelStart + idx;
                const def = getLevelDef(lvNum);
                const unlocked = save.practiceAllUnlocked || lvNum <= save.highestUnlocked;
                const stars = save.levelStars[lvNum] || 0;
                const isNext = lvNum === save.highestUnlocked;
                const shortStage = def.title.includes('—') ? def.title.split('—')[1].trim() : 'Chapter Finale';

                return (
                  <button
                    key={lvNum}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => handleStartLevel(lvNum)}
                    className={`rounded-xl border p-3.5 text-left transition-all flex flex-col justify-between min-h-[104px] ${
                      !unlocked
                        ? 'bg-[#140e0b] border-stone-800/80 text-stone-500 cursor-not-allowed'
                        : isNext
                        ? 'bg-[#2c170d] border-amber-400 hover:bg-[#381d10] text-amber-50 cursor-pointer'
                        : def.hasBoss
                        ? 'bg-[#231411] border-orange-500/45 hover:border-amber-300 text-amber-50 cursor-pointer'
                        : 'bg-[#1a120e] border-amber-500/20 hover:border-amber-400/60 text-amber-50 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {String(lvNum).padStart(3, '0')}
                      </span>
                      {!unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-stone-600" />
                      ) : def.hasBoss ? (
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                      ) : null}
                    </div>

                    <p className="text-[11px] leading-snug opacity-80 line-clamp-2 my-1.5">
                      {shortStage}
                    </p>

                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            s <= stars ? 'text-amber-400 fill-amber-400' : 'text-stone-700'
                          }`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'CHAUPAR' && (
          <ChauparGame
            muted={save.muted}
            onToggleMute={handleToggleMute}
            wins={save.chauparWins}
            matches={save.chauparMatches}
            onMatchComplete={handleChauparComplete}
            onBack={() => setScreen('TITLE_MENU')}
          />
        )}

        {screen === 'ONLINE' && (
          <OnlineArena
            save={save}
            muted={save.muted}
            onToggleMute={handleToggleMute}
            onSyncNow={handleSyncNow}
            onOnlineMatchComplete={handleChauparComplete}
            onBack={() => setScreen('TITLE_MENU')}
          />
        )}

        {screen === 'ARMORY' && (
          <ArmoryView
            totalMohurs={save.totalMohurs}
            upgrades={save.upgrades}
            onUpgrade={handleUpgrade}
            onBack={() => setScreen('TITLE_MENU')}
          />
        )}

        {screen === 'LORE' && <LorePdfView onBack={() => setScreen('TITLE_MENU')} />}
      </main>
    </div>
  );
}
