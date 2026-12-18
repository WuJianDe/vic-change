export const groups = [
  { name: '底妝', items: ['foundation', 'concealer', 'softFocus'] },
  { name: '校色', items: ['beard', 'lipCorrect', 'zoneBase', 'zoneCover'] },
  { name: '眉眼', items: ['brows', 'browTint', 'eyes', 'lowerShadow', 'liner', 'lashes', 'aegyo', 'iris'] },
  { name: '頰彩', items: ['blush', 'contour', 'highlight'] },
  { name: '唇妝', items: ['lips', 'tint', 'gloss'] },
] as const
export type Category = typeof groups[number]['items'][number]
export const categories = groups.flatMap<Category>(group => group.items)
export type Zone = 'cheeks' | 'forehead' | 'nose' | 'chin'
export type Finish = 'softWing' | 'petal' | 'longWing' | 'catWing' | 'cluster' | 'wispy'
  | 'softArch' | 'straightBrow' | Zone
type Pigment = { color: string; intensity: number; finish?: Finish }
export type Look = Record<Category, (Pigment & { extras?: Pigment[] }) | null>

type Option = [name: string, finish?: Finish]
const areas: Option[] = [['雙頰', 'cheeks'], ['額頭', 'forehead'], ['鼻翼', 'nose'], ['下巴', 'chin']]
export const variants: Partial<Record<Category, Option[]>> = {
  zoneBase: areas, zoneCover: areas,
  browTint: [['自然', undefined], ['柔弧', 'softArch'], ['平眉', 'straightBrow']],
  liner: [['自然'], ['柔翹', 'softWing'], ['延伸', 'longWing'], ['微上揚', 'catWing']],
  lashes: [['自然'], ['輕翹', 'softWing'], ['分束', 'cluster'], ['纖長', 'wispy']],
}

type Palette = {
  label: string
  strength: number
  shades: [name: string, color: string][]
}

const baseShades: Palette['shades'] = [
  ['象牙白', '#fae6d9'], ['暖瓷', '#f5d3b3'], ['自然膚', '#deb08d'],
  ['蜂蜜', '#c08d62'], ['焦糖', '#9c6744'], ['深可可', '#603c30'],
]
const coverShades: Palette['shades'] = [
  ['亮瓷', '#ffe6d9'], ['杏桃', '#ffc8a5'], ['米膚', '#f6ccad'],
  ['暖橙', '#dc9265'], ['太妃', '#af7250'], ['栗棕', '#83503c'],
]

export const palettes: Record<Category, Palette> = {
  foundation: { label: '粉底', strength: 42, shades: baseShades },
  concealer: { label: '眼下遮瑕', strength: 40, shades: coverShades },
  zoneBase: { label: '分區粉底', strength: 34, shades: baseShades },
  zoneCover: { label: '分區遮瑕', strength: 36, shades: coverShades },
  beard: {
    label: '鬍根校色', strength: 44,
    shades: [
      ['桃米', '#f5c5a5'], ['蜜桃橘', '#f29968'], ['杏珊瑚', '#e7836c'],
      ['橙棕', '#cd6e39'], ['陶紅', '#a84938'], ['深栗', '#7b3c31'],
    ],
  },
  lipCorrect: {
    label: '唇周提亮', strength: 32,
    shades: [
      ['柔粉', '#f7c4bc'], ['杏桃', '#f0b48b'], ['裸膚', '#df9f77'],
      ['暖橘', '#d77a46'], ['焦杏', '#b1613c'], ['栗紅', '#864231'],
    ],
  },
  browTint: {
    label: '染眉', strength: 38,
    shades: [
      ['淺亞麻', '#c69c76'], ['奶灰棕', '#997c69'], ['暖栗棕', '#935332'],
      ['冷灰', '#74717a'], ['可可', '#5c4037'], ['墨黑', '#302927'],
    ],
  },
  lowerShadow: {
    label: '下眼影', strength: 32,
    shades: [
      ['香檳', '#cf9e71'], ['杏粉', '#ce7966'], ['奶茶', '#956044'],
      ['玫瑰棕', '#a3505d'], ['灰紫', '#6f536e'], ['可可', '#513028'],
    ],
  },
  softFocus: { label: '柔焦', strength: 36, shades: [['柔焦', '#e7d4c7']] },
  brows: {
    label: '眉粉', strength: 54,
    shades: [
      ['亞麻', '#9a7658'], ['奶灰棕', '#795e4a'], ['栗棕', '#713f2c'],
      ['霧灰', '#554b47'], ['深棕', '#432a23'], ['自然黑', '#252224'],
    ],
  },
  liner: {
    label: '眼線', strength: 72,
    shades: [
      ['棕茶', '#905336'], ['赤褐', '#782e27'], ['濃咖啡', '#482a25'],
      ['葡萄紫', '#532341'], ['墨藍', '#1f304a'], ['深黑', '#130e13'],
    ],
  },
  lashes: {
    label: '睫毛', strength: 70,
    shades: [
      ['奶茶', '#936340'], ['栗棕', '#693b22'], ['酒紅', '#642434'],
      ['灰黑', '#3c363b'], ['黑棕', '#311e19'], ['濃黑', '#100d12'],
    ],
  },
  aegyo: {
    label: '臥蠶', strength: 48,
    shades: [
      ['月光', '#fff3e7'], ['金杏', '#ffe2aa'], ['粉晶', '#ffc6c5'],
      ['蜜桃', '#ffb295'], ['香檳', '#e5c4a2'], ['古銅', '#c18e6c'],
    ],
  },
  iris: {
    label: '美瞳', strength: 64,
    shades: [
      ['琥珀', '#bf823b'], ['榛果', '#96623c'], ['橄欖', '#879455'],
      ['煙灰', '#8b979c'], ['海藍', '#4e8db0'], ['藤紫', '#9972a4'],
    ],
  },
  contour: {
    label: '修容', strength: 38,
    shades: [
      ['燕麥', '#b58e71'], ['冷灰棕', '#907364'], ['可可', '#84563d'],
      ['暖棕', '#8d5032'], ['濃咖啡', '#58382c'], ['烏木', '#402b2d'],
    ],
  },
  highlight: {
    label: '打亮', strength: 43,
    shades: [
      ['珍珠白', '#fffcf5'], ['香檳金', '#ffe6ae'], ['玫瑰金', '#ffccbe'],
      ['淡紫光', '#e8d8ff'], ['暖杏', '#ffbe8a'], ['古銅', '#e39d65'],
    ],
  },
  tint: {
    label: '咬唇', strength: 76,
    shades: [
      ['粉桃', '#d64159'], ['橘紅', '#ed481e'], ['櫻桃', '#cb1233'],
      ['楓葉', '#982313'], ['覆盆子', '#941047'], ['黑醋栗', '#560f32'],
    ],
  },
  gloss: {
    label: '唇蜜', strength: 60,
    shades: [
      ['水晶', '#fff5ed'], ['淡粉', '#ffb7c1'], ['蜜桃', '#ff9476'],
      ['焦糖', '#ce8454'], ['草莓', '#e65171'], ['葡萄', '#a64166'],
    ],
  },
  lips: {
    label: '口紅', strength: 60,
    shades: [
      ['裸粉', '#cf8286'], ['珊瑚', '#eb6452'], ['玫瑰豆沙', '#b74055'],
      ['磚紅', '#ac3324'], ['莓紅', '#b01048'], ['酒紅', '#6c1331'],
    ],
  },
  blush: {
    label: '腮紅', strength: 35,
    shades: [
      ['杏桃', '#f59563'], ['蜜桃粉', '#f17f81'], ['珊瑚粉', '#ee5a62'],
      ['乾燥玫瑰', '#c36170'], ['莓果', '#c13968'], ['陶土', '#bd5944'],
    ],
  },
  eyes: {
    label: '眼影', strength: 40,
    shades: [
      ['香檳米', '#dbb688'], ['蜜桃', '#db886a'], ['奶茶棕', '#a76b4e'],
      ['玫瑰棕', '#924951'], ['可可', '#5e372b'], ['灰紫', '#775674'],
    ],
  },
}
