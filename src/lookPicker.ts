import { makeLook, presets, type Style } from './presets'
import { creative, dressUp, feminine, softPink } from './styleSets'
import { palettes } from './palette'
import { drawMakeup } from './makeup'
import type { Sample } from './skinSample'
import type { Point } from './geometry'

// 同一個場合依所選風格配妝。各列和下面的場合順序相同。
const occasions = ['日常', '上班', '約會', '聚餐', '拍照', '派對']
const strengths = [85, 78, 86, 88, 95, 100]
const collections = [
  { name: '日常精選', styles: presets, picks: [0, 4, 3, 2, 1, 5] },
  { name: '男生女裝', styles: feminine, picks: [1, 0, 2, 3, 4, 5] },
  { name: '更多風格', styles: creative, picks: [5, 0, 1, 4, 2, 3] },
]

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!

export function mountLookPicker(apply: (style: Style, amount?: number) => void, sample: () => Sample | null) {
  const suggestion = get('#suggestion')
  const featured = get('#featured')
  const dress = get('#dress-up')
  const match = get('#recommend')
  const grid = get('#presets')
  let collection = collections[0]
  let chosen: Style | null = null
  let occasion: number | null = null
  let portrait: HTMLImageElement
  let points: Point[]
  const tried = new Set<Style>()

  function showChoice(message?: string) {
    suggestion.textContent = message ?? (chosen ? chosen.name + ' · ' + chosen.tip
      : '按「幫我配妝」，依目前畫面的色調與亮度挑一套')
    get('#recommend span').textContent = tried.size ? '換一套' : '幫我配妝'
    featured.setAttribute('aria-pressed', String(chosen === softPink))
    dress.setAttribute('aria-pressed', String(chosen === dressUp))
    occasionsList.forEach((button, i) => button.setAttribute('aria-pressed', String(i === occasion)))
    cards.forEach(({ button }, i) => button.setAttribute('aria-pressed', String(collection.styles[i] === chosen)))
  }

  function choose(style: Style, amount?: number, occasionIndex: number | null = null, reason?: string) {
    chosen = style
    occasion = occasionIndex
    if (reason) tried.add(style)
    else tried.clear()
    apply(style, amount)
    const label = occasionIndex === null ? reason : occasions[occasionIndex]
    showChoice(label ? label + ' · ' + style.name + (reason ? '' : '　' + style.tip) : undefined)
  }

  match.onclick = () => {
    const result = sample()
    if (!result) {
      showChoice('請讓整張臉入鏡再試一次，已保留目前妝容。')
      return
    }
    // 僅按下時推薦，避免畫面色溫波動讓妝容一直變化。
    const { reliable, tone, light } = result
    const available = () => collection.styles.filter(item => item !== chosen && !tried.has(item))
    if (!available().length) tried.clear()
    const options = available()
    const style = options.find(item => item.tone === tone) ?? options[0]
    const amount = !reliable ? 60 : light === 'bright' ? 80 : light === 'low' ? 70 : 86
    const label = { warm: '偏暖', rose: '偏粉', balanced: '中性' }[tone]
    const brightness = { bright: '明亮', mid: '光線適中', low: '偏暗' }[light]
    const reason = reliable ? `畫面${label}、${brightness}` : '光線不穩，降低濃淡試試'
    choose(style, amount, null, reason)
  }

  featured.onclick = () => choose(softPink)
  dress.onclick = () => choose(dressUp, 100)
  const occasionsList = occasions.map((text, index) => {
    const button = document.createElement('button')
    button.textContent = text
    button.onclick = () => choose(collection.styles[collection.picks[index]], strengths[index], index)
    get('#occasions').append(button)
    return button
  })

  const sections = collections.map(group => {
    const button = document.createElement('button')
    button.textContent = group.name
    button.onclick = () => {
      if (group === collection) return
      collection = group
      occasion = null
      tried.clear()
      renderCards()
    }
    get('#collections').append(button)
    return button
  })

  const cards = presets.map((_, index) => {
    const button = document.createElement('button')
    const thumbnail = document.createElement('canvas')
    thumbnail.width = thumbnail.height = 360
    thumbnail.setAttribute('aria-hidden', 'true')
    const dots = document.createElement('span')
    dots.setAttribute('aria-hidden', 'true')
    const title = document.createTextNode('')
    button.append(thumbnail, dots, title)
    button.onclick = () => choose(collection.styles[index])
    grid.append(button)
    return { button, thumbnail, dots, title }
  })

  function renderCards() {
    sections.forEach((button, i) => button.setAttribute('aria-pressed', String(collection === collections[i])))
    cards.forEach(({ thumbnail, dots, title }, i) => {
      const { name, recipe } = collection.styles[i]
      title.data = name
      dots.replaceChildren()
      for (const key of ['eyes', 'blush', 'lips'] as const) {
        const dot = document.createElement('i')
        dot.style.background = palettes[key].shades[recipe[key]![0]][1]
        dots.append(dot)
      }
      if (!portrait?.naturalWidth) return
      const ctx = thumbnail.getContext('2d', { alpha: false })!
      ctx.drawImage(portrait, 0, 0, thumbnail.width, thumbnail.height)
      drawMakeup(ctx, points, makeLook(recipe, 100))
    })
    showChoice()
  }

  renderCards()
  return {
    reset() {
      chosen = null
      occasion = null
      tried.clear()
      showChoice()
    },
    sourceChanged() {
      tried.clear()
      showChoice()
    },
    thumbnails(image: HTMLImageElement, landmarks: Point[]) {
      portrait = image
      points = landmarks
      renderCards()
    },
  }
}
