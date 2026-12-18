import type { Style } from './presets'

export const dressUp: Style = {
  name: '日系甜妝', tone: 'rose', tip: '柔弧眉、分束睫毛與豆沙唇，可到「髮型」微調',
  recipe: {
    foundation: [2, 48], concealer: [1, 38], softFocus: [0, 25],
    beard: [1, 40], lipCorrect: [1, 27], zoneBase: [2, 13, 'chin'], zoneCover: [2, 18, 'nose'],
    brows: [1, 35], browTint: [1, 32, 'softArch'], eyes: [3, 55], lowerShadow: [3, 25],
    liner: [2, 82, 'catWing'], lashes: [4, 78, 'cluster'], aegyo: [2, 42], iris: [1, 30],
    blush: [1, 38], contour: [1, 22], highlight: [1, 15],
    lips: [2, 65], tint: [0, 30], gloss: [0, 25],
  },
}

export const softPink: Style = {
  name: '柔霧甜妹', tone: 'rose', tip: '上揚眼線、粉桃腮紅和水潤豆沙唇',
  recipe: {
    softFocus: [0, 29], brows: [1, 27], eyes: [3, 41], liner: [2, 72, 'softWing'],
    lashes: [4, 68, 'softWing'], iris: [1, 22], aegyo: [2, 36], blush: [1, 50, 'petal'],
    contour: [1, 17], highlight: [0, 27], lips: [2, 50], tint: [2, 30], gloss: [0, 26],
  },
}

export const feminine: Style[] = [
  {
    name: '溫柔奶茶', tone: 'balanced', tip: '奶茶棕眼影配裸粉唇，日常也自然',
    recipe: {
      softFocus: [0, 25], brows: [1, 42], eyes: [2, 42], liner: [0, 52],
      lashes: [1, 55], aegyo: [4, 38], blush: [0, 28], highlight: [0, 30],
      lips: [0, 65], gloss: [0, 42],
    },
  },
  {
    name: '清甜蜜桃', tone: 'warm', tip: '蜜桃眼影配珊瑚唇，亮澤又有朝氣',
    recipe: {
      brows: [0, 46], eyes: [1, 55], liner: [1, 52], lashes: [1, 62],
      aegyo: [3, 61], iris: [1, 39], blush: [1, 56], highlight: [4, 40],
      lips: [1, 48], tint: [1, 62], gloss: [2, 76],
    },
  },
  {
    name: '初戀櫻粉', tone: 'rose', tip: '粉晶臥蠶搭淡粉唇蜜，透出櫻桃紅',
    recipe: {
      softFocus: [0, 38], brows: [1, 38], eyes: [3, 48], liner: [3, 55],
      lashes: [2, 64], aegyo: [2, 83], iris: [5, 35], blush: [1, 60],
      highlight: [2, 55], lips: [0, 68], tint: [2, 72], gloss: [1, 78],
    },
  },
  {
    name: '氣質豆沙', tone: 'balanced', tip: '玫瑰棕眼影襯豆沙唇，柔和有氣質',
    recipe: {
      brows: [2, 48], eyes: [3, 57], liner: [2, 68], lashes: [4, 70],
      aegyo: [4, 30], blush: [3, 42], contour: [1, 32], highlight: [2, 26],
      lips: [2, 79],
    },
  },
  {
    name: '華麗金棕', tone: 'warm', tip: '香檳金打亮襯磚紅唇，適合晚宴',
    recipe: {
      brows: [4, 65], eyes: [2, 92], liner: [5, 93], lashes: [5, 94],
      aegyo: [1, 77], iris: [0, 63], blush: [5, 39], contour: [2, 51],
      highlight: [1, 86], lips: [3, 86], tint: [3, 69], gloss: [0, 52],
    },
  },
  {
    name: '魅惑莓紫', tone: 'rose', tip: '灰紫眼影搭莓紅唇，疊上葡萄唇蜜',
    recipe: {
      brows: [3, 66], eyes: [5, 89], liner: [3, 96], lashes: [5, 88],
      aegyo: [2, 44], iris: [5, 68], blush: [4, 32], contour: [1, 38],
      highlight: [3, 56], lips: [4, 84], tint: [5, 75], gloss: [5, 82],
    },
  },
]

export const creative: Style[] = [
  {
    name: '中性男妝', tone: 'balanced', tip: '霧灰眉搭淡可可眼影，唇色用裸粉',
    recipe: {
      brows: [3, 53], eyes: [4, 20], liner: [2, 24],
      blush: [5, 13], contour: [1, 29], lips: [0, 30],
    },
  },
  {
    name: '復古紅唇', tone: 'warm', tip: '深黑眼線襯磚紅唇，帶點復古感',
    recipe: {
      brows: [4, 70], eyes: [0, 49], liner: [5, 100], lashes: [5, 79],
      blush: [2, 26], contour: [2, 35], lips: [3, 99], tint: [2, 86],
    },
  },
  {
    name: '韓系舞台', tone: 'rose', tip: '墨藍眼線配莓紅唇，舞台上更亮眼',
    recipe: {
      softFocus: [0, 33], brows: [3, 59], eyes: [3, 80], liner: [4, 99],
      lashes: [5, 99], aegyo: [0, 91], iris: [4, 67], blush: [2, 50],
      contour: [1, 36], highlight: [0, 84], lips: [4, 67], tint: [0, 81], gloss: [4, 86],
    },
  },
  {
    name: '暗黑哥德', tone: 'balanced', tip: '濃黑眼線配酒紅唇，疊上黑醋栗色',
    recipe: {
      brows: [5, 84], eyes: [5, 100], liner: [5, 100], lashes: [5, 100],
      iris: [2, 59], blush: [3, 12], contour: [5, 52], highlight: [3, 39],
      lips: [5, 100], tint: [5, 100],
    },
  },
  {
    name: '焦糖辣妹', tone: 'warm', tip: '古銅打亮加焦糖唇蜜，暖調有光澤',
    recipe: {
      brows: [2, 69], eyes: [4, 85], liner: [2, 98], lashes: [5, 96],
      aegyo: [5, 68], iris: [0, 73], blush: [5, 50], contour: [3, 61],
      highlight: [5, 87], lips: [1, 62], gloss: [3, 94],
    },
  },
  {
    name: '清冷霧紫', tone: 'rose', tip: '灰紫眼影配煙灰美瞳，唇色用裸粉',
    recipe: {
      brows: [3, 47], eyes: [5, 66], liner: [4, 65], lashes: [3, 70],
      aegyo: [0, 49], iris: [3, 67], blush: [3, 30], highlight: [3, 52],
      lips: [0, 70], gloss: [5, 48],
    },
  },
]
