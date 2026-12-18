import { categories, palettes, type Category, type Look, type Finish } from './palette'

// 套妝只指定用到的品項，切換時會一次換掉所有彩妝，保留使用者的原始膚色。
export type Choice = [index: number, strength: number, finish?: Finish]
export type Recipe = Partial<Record<Category, [...Choice, extras?: Choice[]]>>
export type Style = {
  name: string
  recipe: Recipe
  tone: 'warm' | 'rose' | 'balanced'
  tip: string
}

export const presets: Style[] = [
  {
    name: '自然裸妝', tone: 'balanced', tip: '香檳米眼影和裸粉唇，適合日常淡妝',
    recipe: {
      brows: [1, 36], eyes: [0, 38], liner: [0, 42], lashes: [1, 38],
      blush: [0, 32], highlight: [0, 22], lips: [0, 62], gloss: [0, 26],
    },
  },
  {
    name: '韓系清透', tone: 'rose', tip: '蜜桃腮紅配櫻桃咬唇，疊上淡粉唇蜜',
    recipe: {
      softFocus: [0, 34], brows: [3, 44], eyes: [3, 33], liner: [2, 58], lashes: [4, 57],
      aegyo: [2, 72], iris: [1, 48], blush: [1, 43], highlight: [0, 65],
      lips: [0, 32], tint: [2, 91], gloss: [1, 82],
    },
  },
  {
    name: '日系蜜桃', tone: 'warm', tip: '暖調眼影配珊瑚唇，妝感明亮',
    recipe: {
      brows: [0, 53], eyes: [1, 76], liner: [0, 72], lashes: [1, 69],
      aegyo: [1, 54], iris: [0, 51], blush: [2, 48], highlight: [1, 42],
      lips: [1, 79], gloss: [2, 58],
    },
  },
  {
    name: '玫瑰約會', tone: 'rose', tip: '玫瑰棕眼影配莓紅唇，突出唇色',
    recipe: {
      brows: [2, 40], eyes: [3, 74], liner: [3, 80], lashes: [2, 78],
      aegyo: [2, 61], blush: [3, 47], contour: [1, 32], highlight: [2, 45],
      lips: [4, 67], tint: [4, 38], gloss: [4, 40],
    },
  },
  {
    name: '通勤大地', tone: 'warm', tip: '大地色眼妝搭磚紅唇，沉穩俐落',
    recipe: {
      brows: [4, 62], eyes: [2, 68], liner: [2, 79], lashes: [4, 66],
      blush: [5, 37], contour: [2, 49], highlight: [4, 24], lips: [3, 68],
    },
  },
  {
    name: '歐美煙燻', tone: 'balanced', tip: '深色眼線搭酒紅唇，加強眼唇對比',
    recipe: {
      brows: [4, 86], eyes: [4, 98], liner: [5, 100], lashes: [5, 95],
      iris: [3, 68], blush: [3, 31], contour: [4, 47], highlight: [1, 57],
      lips: [5, 96], tint: [5, 62],
    },
  },
]

export function makeLook(recipe: Recipe, amount: number): Look {
  const result = {} as Look
  for (const key of categories) {
    const choice = recipe[key]
    const pigment = ([index, strength, finish]: Choice) => ({
      color: palettes[key].shades[index][1],
      intensity: strength * amount / 10000,
      finish,
    })
    result[key] = choice ? {
      ...pigment([choice[0], choice[1], choice[2]]),
      extras: choice[3]?.map(pigment),
    } : null
  }
  return result
}
