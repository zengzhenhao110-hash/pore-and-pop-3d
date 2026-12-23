/**
 * presets.js
 * 5 distinct Stylized Abstract / Art Toy 3D client profiles with independent:
 * - Sculptural head silhouettes & contrasting-material facial features
 * - Kinetic / floating abstract hairstyles & accessories
 * - High-detail organic skin shader parameters, physical elasticity, ASMR audio & 4-zone blemish rosters
 */
export const FACIAL_ZONES = [
  {
    id: 'forehead',
    label: '额头区',
    desc: '额部 T 区闭口与微细油脂粒',
    localPos: [0.0, 0.066, 0.104],
    localNormal: [0.0, 0.28, 0.96]
  },
  {
    id: 'nose',
    label: '鼻翼 T 区',
    desc: '鼻梁与鼻翼黑头、皮脂栓集中区',
    localPos: [0.0, -0.004, 0.128],
    localNormal: [0.0, 0.06, 0.998]
  },
  {
    id: 'cheeks',
    label: '双颊区',
    desc: '面颊毛孔与红肿白头粉刺',
    localPos: [0.058, -0.018, 0.096],
    localNormal: [0.46, -0.06, 0.885]
  },
  {
    id: 'chin',
    label: '下巴区',
    desc: '下颌顽固闭口与深层毛囊',
    localPos: [0.0, -0.072, 0.094],
    localNormal: [0.0, -0.24, 0.971]
  }
];

export const CHARACTER_PROFILES = [
  {
    id: 'teen',
    name: '青春少年',
    skinTag: '躁动波普肌',
    greetingLine: '“医生您好……最近额头和鼻翼总是出油冒痘。”',
    gait: 'casual',
    body: {
      heightScale: 0.98,
      headScale: 1.02,
      shoulderWidth: 0.96,
      waistWidth: 0.88,
      chestDepth: 0.90,
      neckRadius: 0.84,
      neckHeight: 1.02
    },
    face: {
      jawWidth: 0.84,
      cheekFullness: 0.84,
      chinPoint: 0.016,
      noseHeight: 1.0,
      browScale: 1.05,
      adamsApple: false
    },
    hairStyle: 'pop_shards',
    hairColor: 0x1b1e28,
    outfitStyle: 'hoodie_colorblock',
    outfitPrimary: 0x1e3354,
    outfitSecondary: 0xcbd2da,
    pantsColor: 0x2c313a,
    shoeColor: 0xf1f1ef,
    accessoryStyle: 'headphones',
    eyeColor: 0x00e5ff,
    lipColor: 0xff5a52,
    voicePitch: 1.05,
    physics: {
      elasticity: 0.96,
      chargeSpeed: 0.90,
      blanchStrength: 0.94,
      hitstopMs: 36,
      shakeAmp: 0.009
    },
    audio: {
      popType: 'teen',
      freqStart: 560,
      freqEnd: 135,
      duration: 0.115,
      wetness: 0.78,
      grit: 0.24,
      subThump: 0.32,
      dualStage: false,
      extrusionRate: 1.05
    },
    blemishAccent: {
      capBoost: 1.18,
      gloss: 0.92,
      scaleMul: 1.12
    },
    blemishPlan: [
      { zone: 'forehead', dx: -0.024, dy: 0.068, type: 'whitehead' },
      { zone: 'forehead', dx: 0.024, dy: 0.064, type: 'pustule' },
      { zone: 'nose', dx: -0.016, dy: -0.008, type: 'blackhead' },
      { zone: 'nose', dx: 0.016, dy: -0.010, type: 'blackhead' },
      { zone: 'nose', dx: 0.008, dy: -0.016, type: 'whitehead' },
      { zone: 'cheeks', dx: 0.056, dy: -0.018, type: 'pustule' },
      { zone: 'cheeks', dx: 0.066, dy: -0.032, type: 'whitehead' },
      { zone: 'cheeks', dx: -0.056, dy: -0.022, type: 'pustule' },
      { zone: 'chin', dx: -0.014, dy: -0.076, type: 'whitehead' },
      { zone: 'chin', dx: 0.014, dy: -0.080, type: 'blackhead' }
    ],
    skinCfg: {
      baseRgb: [236, 190, 156],
      blushRgb: [232, 96, 88],
      blushStrength: 0.34,
      mottleAmp: 12,
      freckles: 12,
      freckleAlpha: 0.10,
      poreCount: 480,
      poreRadius: [1.6, 3.2],
      poreDepth: 0.36,
      poreDarken: 0.14,
      grainDepth: 0.12,
      beardShadow: 0,
      ageLines: false,
      tZoneOil: 0.46,
      roughBase: 0.42,
      roughMin: 0.16,
      sheen: 0.24,
      sheenColor: 0xffb39e,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      normalScale: 0.68,
      sssTint: 0xff846e,
      flatShading: false
    }
  },
  {
    id: 'woman',
    name: '精致女性',
    skinTag: '美术馆瓷感肌',
    greetingLine: '“麻烦帮我重点看看鼻翼和脸颊的小闭口呀。”',
    gait: 'graceful',
    body: {
      heightScale: 0.95,
      headScale: 0.98,
      shoulderWidth: 0.82,
      waistWidth: 0.70,
      chestDepth: 0.84,
      neckRadius: 0.56,
      neckHeight: 1.38
    },
    face: {
      jawWidth: 0.80,
      cheekFullness: 0.90,
      chinPoint: 0.018,
      noseHeight: 0.95,
      browScale: 0.75,
      adamsApple: false
    },
    hairStyle: 'mobius_ribbons',
    hairColor: 0x2a1d19,
    outfitStyle: 'knit_offshoulder',
    outfitPrimary: 0xf4ebe2,
    outfitSecondary: 0xaec2d1,
    pantsColor: 0xc8bfb6,
    shoeColor: 0xefe7de,
    accessoryStyle: 'gold_jewelry',
    eyeColor: 0xd9b25f,
    lipColor: 0xc41e3a,
    voicePitch: 1.24,
    physics: {
      elasticity: 0.90,
      chargeSpeed: 0.98,
      blanchStrength: 0.76,
      hitstopMs: 28,
      shakeAmp: 0.0065
    },
    audio: {
      popType: 'woman',
      freqStart: 780,
      freqEnd: 215,
      duration: 0.085,
      wetness: 0.32,
      grit: 0.14,
      subThump: 0.20,
      dualStage: false,
      extrusionRate: 1.25
    },
    blemishAccent: {
      capBoost: 1.08,
      gloss: 0.85,
      scaleMul: 0.90
    },
    blemishPlan: [
      { zone: 'forehead', dx: 0.016, dy: 0.072, type: 'closed_comedone' },
      { zone: 'forehead', dx: -0.018, dy: 0.066, type: 'milium' },
      { zone: 'nose', dx: -0.013, dy: -0.010, type: 'blackhead' },
      { zone: 'nose', dx: 0.013, dy: -0.008, type: 'blackhead' },
      { zone: 'cheeks', dx: 0.048, dy: -0.016, type: 'closed_comedone' },
      { zone: 'cheeks', dx: 0.058, dy: -0.006, type: 'whitehead' },
      { zone: 'cheeks', dx: -0.050, dy: -0.016, type: 'closed_comedone' },
      { zone: 'chin', dx: 0.008, dy: -0.082, type: 'closed_comedone' },
      { zone: 'chin', dx: -0.014, dy: -0.076, type: 'whitehead' }
    ],
    skinCfg: {
      baseRgb: [246, 214, 204],
      blushRgb: [236, 138, 152],
      blushStrength: 0.24,
      mottleAmp: 6,
      freckles: 10,
      freckleAlpha: 0.08,
      poreCount: 200,
      poreRadius: [1.0, 1.8],
      poreDepth: 0.14,
      poreDarken: 0.05,
      grainDepth: 0.06,
      beardShadow: 0,
      ageLines: false,
      tZoneOil: 0.16,
      roughBase: 0.32,
      roughMin: 0.18,
      sheen: 0.56,
      sheenColor: 0xffd0d6,
      clearcoat: 0.62,
      clearcoatRoughness: 0.16,
      normalScale: 0.34,
      sssTint: 0xff94a8,
      flatShading: false
    }
  },
  {
    id: 'man',
    name: '硬汉大叔',
    skinTag: '立体派粗粒肌',
    greetingLine: '“脸上这几颗老顽固好久了，尽管下手处理。”',
    gait: 'heavy',
    body: {
      heightScale: 1.06,
      headScale: 1.04,
      shoulderWidth: 1.26,
      waistWidth: 1.10,
      chestDepth: 1.18,
      neckRadius: 1.24,
      neckHeight: 0.90
    },
    face: {
      jawWidth: 1.18,
      cheekFullness: 0.90,
      chinPoint: 0.008,
      noseHeight: 1.20,
      browScale: 1.42,
      adamsApple: true
    },
    hairStyle: 'stepped_monolith',
    hairColor: 0x262426,
    outfitStyle: 'cargo_jacket',
    outfitPrimary: 0x4b563e,
    outfitSecondary: 0x3b3f46,
    pantsColor: 0x2e2d2b,
    shoeColor: 0x3a2a1e,
    accessoryStyle: 'watch_strap',
    eyeColor: 0xd98a3a,
    lipColor: 0x4b3b36,
    voicePitch: 0.72,
    physics: {
      elasticity: 1.55,
      chargeSpeed: 0.52,
      blanchStrength: 0.52,
      hitstopMs: 48,
      shakeAmp: 0.012
    },
    audio: {
      popType: 'man',
      freqStart: 275,
      freqEnd: 64,
      duration: 0.155,
      wetness: 0.28,
      grit: 0.75,
      subThump: 0.85,
      dualStage: false,
      extrusionRate: 0.55
    },
    blemishAccent: {
      capBoost: 1.0,
      gloss: 0.35,
      scaleMul: 1.15
    },
    blemishPlan: [
      { zone: 'forehead', dx: -0.022, dy: 0.068, type: 'nodule' },
      { zone: 'nose', dx: -0.018, dy: -0.008, type: 'blackhead' },
      { zone: 'nose', dx: 0.018, dy: -0.010, type: 'blackhead' },
      { zone: 'nose', dx: 0.002, dy: 0.008, type: 'blackhead' },
      { zone: 'cheeks', dx: 0.062, dy: -0.014, type: 'nodule' },
      { zone: 'cheeks', dx: -0.062, dy: -0.018, type: 'blackhead' },
      { zone: 'chin', dx: -0.028, dy: -0.056, type: 'nodule' },
      { zone: 'chin', dx: 0.028, dy: -0.056, type: 'blackhead' }
    ],
    skinCfg: {
      baseRgb: [186, 128, 92],
      blushRgb: [168, 88, 66],
      blushStrength: 0.14,
      mottleAmp: 16,
      freckles: 8,
      freckleAlpha: 0.10,
      poreCount: 680,
      poreRadius: [2.0, 3.8],
      poreDepth: 0.58,
      poreDarken: 0.22,
      grainDepth: 0.30,
      beardShadow: 0.35,
      ageLines: true,
      tZoneOil: 0.10,
      roughBase: 0.82,
      roughMin: 0.64,
      sheen: 0.08,
      sheenColor: 0xd9a788,
      clearcoat: 0.04,
      clearcoatRoughness: 0.64,
      normalScale: 1.05,
      sssTint: 0xe6885c,
      flatShading: true
    }
  },
  {
    id: 'dark_youth',
    name: '深肤色青年',
    skinTag: '先锋丝绒雕像',
    greetingLine: '“刚运动完过来做个深层清理，灯光很舒服。”',
    gait: 'swagger',
    body: {
      heightScale: 1.05,
      headScale: 1.00,
      shoulderWidth: 1.12,
      waistWidth: 0.90,
      chestDepth: 1.04,
      neckRadius: 0.94,
      neckHeight: 1.12
    },
    face: {
      jawWidth: 1.00,
      cheekFullness: 0.96,
      chinPoint: 0.012,
      noseHeight: 1.15,
      browScale: 1.10,
      adamsApple: true
    },
    hairStyle: 'totem_cylinders',
    hairColor: 0x15161a,
    outfitStyle: 'sport_track',
    outfitPrimary: 0xf6f4f0,
    outfitSecondary: 0xea6a2a,
    pantsColor: 0x1b1d22,
    shoeColor: 0xf5f5f5,
    accessoryStyle: 'silver_chain',
    eyeColor: 0xedf2f7,
    lipColor: 0x4e2a28,
    voicePitch: 0.88,
    physics: {
      elasticity: 1.16,
      chargeSpeed: 0.80,
      blanchStrength: 0.48,
      hitstopMs: 32,
      shakeAmp: 0.008
    },
    audio: {
      popType: 'dark_youth',
      freqStart: 420,
      freqEnd: 118,
      duration: 0.11,
      wetness: 0.38,
      grit: 0.22,
      subThump: 0.58,
      dualStage: true,
      extrusionRate: 1.15
    },
    blemishAccent: {
      capColorOverride: 0xffffff,
      capBoost: 1.25,
      gloss: 0.95,
      scaleMul: 1.08
    },
    blemishPlan: [
      { zone: 'forehead', dx: 0.018, dy: 0.072, type: 'whitehead' },
      { zone: 'forehead', dx: -0.020, dy: 0.068, type: 'closed_comedone' },
      { zone: 'nose', dx: -0.014, dy: -0.008, type: 'blackhead' },
      { zone: 'nose', dx: 0.014, dy: -0.008, type: 'whitehead' },
      { zone: 'cheeks', dx: 0.052, dy: -0.022, type: 'whitehead' },
      { zone: 'cheeks', dx: -0.052, dy: -0.024, type: 'closed_comedone' },
      { zone: 'chin', dx: 0.012, dy: -0.082, type: 'whitehead' },
      { zone: 'chin', dx: -0.014, dy: -0.078, type: 'nodule' }
    ],
    skinCfg: {
      baseRgb: [66, 36, 25],
      blushRgb: [104, 52, 36],
      blushStrength: 0.16,
      mottleAmp: 7,
      freckles: 0,
      freckleAlpha: 0,
      poreCount: 260,
      poreRadius: [1.2, 2.1],
      poreDepth: 0.18,
      poreDarken: 0.08,
      grainDepth: 0.08,
      beardShadow: 0,
      ageLines: false,
      tZoneOil: 0.14,
      roughBase: 0.44,
      roughMin: 0.12,
      sheen: 0.78,
      sheenColor: 0xe2986e,
      clearcoat: 0.76,
      clearcoatRoughness: 0.12,
      normalScale: 0.48,
      sssTint: 0xd47142,
      flatShading: false
    }
  },
  {
    id: 'child',
    name: '软萌孩童',
    skinTag: 'Q弹黏土肌',
    greetingLine: '“姐姐/哥哥，我脸颊上有几颗小小的小白点~”',
    gait: 'bouncy',
    body: {
      heightScale: 0.74,
      headScale: 1.24,
      shoulderWidth: 0.84,
      waistWidth: 0.96,
      chestDepth: 0.94,
      neckRadius: 0.78,
      neckHeight: 0.72
    },
    face: {
      jawWidth: 1.06,
      cheekFullness: 1.38,
      chinPoint: 0.004,
      noseHeight: 0.72,
      browScale: 0.80,
      adamsApple: false
    },
    hairStyle: 'yellow_leaf_disc',
    hairColor: 0x4b362b,
    outfitStyle: 'yellow_overalls',
    outfitPrimary: 0xf4c438,
    outfitSecondary: 0x7fd1b9,
    pantsColor: 0xf4c438,
    shoeColor: 0xffffff,
    accessoryStyle: 'none',
    eyeColor: 0x101114,
    lipColor: 0xf27b82,
    voicePitch: 1.42,
    physics: {
      elasticity: 0.66,
      chargeSpeed: 1.28,
      blanchStrength: 0.54,
      hitstopMs: 22,
      shakeAmp: 0.005
    },
    audio: {
      popType: 'child',
      freqStart: 940,
      freqEnd: 270,
      duration: 0.075,
      wetness: 0.35,
      grit: 0.08,
      subThump: 0.12,
      dualStage: false,
      extrusionRate: 1.35
    },
    blemishAccent: {
      capColorOverride: 0xfffef8,
      capBoost: 1.15,
      gloss: 0.96,
      scaleMul: 1.02
    },
    blemishPlan: [
      { zone: 'forehead', dx: -0.020, dy: 0.056, type: 'milium' },
      { zone: 'forehead', dx: 0.022, dy: 0.054, type: 'milium' },
      { zone: 'nose', dx: 0.014, dy: -0.008, type: 'milium' },
      { zone: 'cheeks', dx: 0.044, dy: -0.028, type: 'milium' },
      { zone: 'cheeks', dx: -0.044, dy: -0.028, type: 'milium' },
      { zone: 'chin', dx: 0.006, dy: -0.066, type: 'milium' }
    ],
    skinCfg: {
      baseRgb: [250, 224, 216],
      blushRgb: [248, 152, 164],
      blushStrength: 0.42,
      mottleAmp: 6,
      freckles: 26,
      freckleAlpha: 0.14,
      poreCount: 110,
      poreRadius: [0.9, 1.4],
      poreDepth: 0.06,
      poreDarken: 0.02,
      grainDepth: 0.03,
      beardShadow: 0,
      ageLines: false,
      tZoneOil: 0.06,
      roughBase: 0.40,
      roughMin: 0.28,
      sheen: 0.56,
      sheenColor: 0xffcdd6,
      clearcoat: 0.34,
      clearcoatRoughness: 0.28,
      normalScale: 0.20,
      sssTint: 0xff9fb0,
      flatShading: false
    }
  }
];
