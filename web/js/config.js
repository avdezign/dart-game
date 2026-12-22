/* ==========================================================================
   DART — Game Configuration (Approved GDD Specifications)
   ========================================================================== */
(function (global) {
  'use strict';

  const LEVELS_PER_STAGE = 10;
  const HINTS_PER_LEVEL = 3;

  // Approved Dot Style: Soft Small Dots
  const DOT_STYLE = {
    rScale: 0.042,
    minR: 0.85,
    maxR: 1.4,
    alphaLight: 0.36,
    alphaDark: 0.28
  };

  // Approved Light Mode (Classic Gallery) & Dark Mode (Cyber Neon)
  const THEMES = {
    light: {
      name: 'Classic Gallery',
      boardBg: '#F8F9FA',
      boardBorder: '#D8DDE6',
      dotRgb: '130, 142, 160',
      shadow: 'rgba(15, 23, 42, 0.24)',
      highlight: 'rgba(255, 255, 255, 0.52)',
      hoverGlow: 'rgba(24, 54, 90, 0.30)',
      accent: '#18365A',
      heartFill: '#A82442',
      heartEmpty: '#D6DCE5',
      bumpRing: 'rgba(168, 36, 66, 0.62)',
      colors: [
        { name: 'Deep Navy',      main: '#18365A', side: '#0D2038', btnText: '#FFFFFF' },
        { name: 'Burgundy',       main: '#7C1D3A', side: '#4E0E22', btnText: '#FFFFFF' },
        { name: 'Forest Pine',    main: '#17593D', side: '#0B3623', btnText: '#FFFFFF' },
        { name: 'Imperial Plum',  main: '#4C236B', side: '#2D1142', btnText: '#FFFFFF' },
        { name: 'Burnt Ochre',    main: '#9A3F12', side: '#612507', btnText: '#FFFFFF' },
        { name: 'Slate Charcoal', main: '#2E3742', side: '#191F26', btnText: '#FFFFFF' }
      ]
    },
    dark: {
      name: 'Cyber Neon',
      boardBg: '#080A10',
      boardBorder: '#21283B',
      dotRgb: '148, 168, 210',
      shadow: 'rgba(0, 0, 0, 0.78)',
      highlight: 'rgba(255, 255, 255, 0.68)',
      hoverGlow: 'rgba(255, 255, 255, 0.45)',
      accent: '#3CE8FF',
      heartFill: '#FF6B81',
      heartEmpty: '#262E42',
      bumpRing: 'rgba(255, 107, 129, 0.80)',
      colors: [
        { name: 'Electric Cyan',  main: '#3CE8FF', side: '#128DA3', glow: 'rgba(60, 232, 255, 0.36)',  btnText: '#05131A' },
        { name: 'Coral Glow',     main: '#FF6B81', side: '#A62D42', glow: 'rgba(255, 107, 129, 0.34)', btnText: '#1A060A' },
        { name: 'Luminous Lime',  main: '#88F54E', side: '#40941A', glow: 'rgba(136, 245, 78, 0.32)',  btnText: '#0B1A05' },
        { name: 'Soft Lavender',  main: '#C78CFF', side: '#733EB5', glow: 'rgba(199, 140, 255, 0.34)', btnText: '#14081F' },
        { name: 'Solar Yellow',   main: '#FFD94A', side: '#A88010', glow: 'rgba(255, 217, 74, 0.32)',  btnText: '#1C1402' },
        { name: 'Turquoise',      main: '#2CE8BA', side: '#0F8A6C', glow: 'rgba(44, 232, 186, 0.32)',  btnText: '#041A14' }
      ]
    }
  };

  // Approved 6 Difficulty Stages (10x10 Beginner -> +5 each -> 35x35 Master)
  // Hearts unchanged: 5 / 5 / 4 / 4 / 3 / 3
  const STAGES = [
    {
      id: 'beginner',
      name: 'Beginner',
      grid: 10,
      hearts: 5,
      minLen: 3,
      maxLen: 6,
      maxBends: 2,
      bendChance: 0.42,
      desc: '10×10 full square · Clean paths & gentle bends'
    },
    {
      id: 'easy',
      name: 'Easy',
      grid: 15,
      hearts: 5,
      minLen: 3,
      maxLen: 8,
      maxBends: 3,
      bendChance: 0.56,
      desc: '15×15 full square · Longer turns & layered blocks'
    },
    {
      id: 'intermediate',
      name: 'Intermediate',
      grid: 20,
      hearts: 4,
      minLen: 4,
      maxLen: 10,
      maxBends: 4,
      bendChance: 0.66,
      desc: '20×20 full square · Winding U-turns & S-bends'
    },
    {
      id: 'advanced',
      name: 'Advanced',
      grid: 25,
      hearts: 4,
      minLen: 4,
      maxLen: 12,
      maxBends: 5,
      bendChance: 0.74,
      desc: '25×25 full square · Deep interlocking arrow webs'
    },
    {
      id: 'expert',
      name: 'Expert',
      grid: 30,
      hearts: 3,
      minLen: 5,
      maxLen: 14,
      maxBends: 6,
      bendChance: 0.80,
      desc: '30×30 full square · High-density multi-step chains'
    },
    {
      id: 'master',
      name: 'Master',
      grid: 35,
      hearts: 3,
      minLen: 5,
      maxLen: 16,
      maxBends: 7,
      bendChance: 0.86,
      desc: '35×35 full square · Ultimate tangled labyrinth'
    }
  ];

  global.DartConfig = {
    LEVELS_PER_STAGE,
    HINTS_PER_LEVEL,
    DOT_STYLE,
    THEMES,
    STAGES
  };
})(typeof window !== 'undefined' ? window : globalThis);
