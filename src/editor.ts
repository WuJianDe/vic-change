import { categories, groups, palettes, variants, type Category, type Finish, type Look } from './palette'
import { makeLook, type Choice, type Recipe } from './presets'
import { styles, type Hair, type HairStyle } from './hair'
import { dressUp } from './styleSets'
import { mountLookPicker } from './lookPicker'
import type { Sample } from './skinSample'

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!

function setSlider(input: HTMLInputElement, value: number) {
  input.value = String(value)
  const min = Number(input.min)
  input.style.setProperty('--amount', (value - min) * 100 / (Number(input.max) - min) + '%')
  get(`output[for="${input.id}"]`).textContent = value + '%'
}

export function mountEditor(onChange: (look: Look, hair: Hair | null) => void, sample: () => Sample | null) {
  const panels = ['looks', 'products', 'hair', 'current'] as const
  type Panel = typeof panels[number]
  const tabs = document.querySelectorAll<HTMLButtonElement>('[role="tab"]')
  const next = get<HTMLButtonElement>('#next')
  const clear = get<HTMLButtonElement>('#clear')
  const removeOne = get<HTMLButtonElement>('#remove-one')
  const swatches = get('#swatches')
  const options = get('#variants')
  let area: Finish = 'cheeks'
  let hair: Hair | null = null
  let autoHair = false
  const hairY = get<HTMLInputElement>('#hair-y')
  const hairWidth = get<HTMLInputElement>('#hair-width')
  const hairLength = get<HTMLInputElement>('#hair-length')
  const hairButtons = document.querySelectorAll<HTMLButtonElement>('#hair-options button')
  const removeHair = get<HTMLButtonElement>('#remove-hair')
  const slider = get<HTMLInputElement>('#strength')
  const overall = get<HTMLInputElement>('#overall')
  let recipe: Recipe = {}
  let active: Category = 'lips'
  let amount = 100
  let panel: Panel = 'looks'

  function openPanel(name: Panel, focus = false) {
    panel = name
    tabs.forEach((tab, i) => {
      const chosen = name === panels[i]
      tab.tabIndex = chosen ? 0 : -1
      tab.setAttribute('aria-selected', String(chosen))
      get('#' + panels[i]).hidden = !chosen
      if (chosen && focus) tab.focus()
    })
    updateNext()
  }

  function updateNext() {
    get('#next span').textContent = panel === 'products' || panel === 'hair' ? '挑選妝容'
      : Object.keys(recipe).length ? '微調彩妝' : '自由配色'
  }

  tabs.forEach((tab, i) => {
    tab.onclick = () => openPanel(panels[i])
    tab.onkeydown = event => {
      const move = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      if (!move) return
      event.preventDefault()
      openPanel(panels[(i + move + tabs.length) % tabs.length], true)
    }
  })
  next.onclick = () => openPanel(panel === 'products' || panel === 'hair' ? 'looks' : 'products', true)
  get('#pick').onclick = () => openPanel('looks', true)

  const handPicked: Recipe = {}
  const picker = mountLookPicker((style, strength) => {
    // 手選底色可跨妝容沿用，一鍵配方內建的底色不會帶到其他妝。
    recipe = { ...style.recipe, ...handPicked }
    if (regional(active)) area = recipe[active]?.[2] ?? 'cheeks'
    if (autoHair) setHair(null)
    if (style === dressUp && !hair) setHair('air', true)
    amount = strength ?? (amount || 100)
    update()
  }, sample)

  for (const group of groups) {
    const section = document.createElement('div')
    section.setAttribute('role', 'group')
    section.classList.toggle('four', group.items.length % 4 === 0)
    section.classList.toggle('double', group.items.length > 4)
    section.setAttribute('aria-label', group.name)
    const heading = document.createElement('strong')
    heading.textContent = group.name
    section.append(heading)
    for (const key of group.items) {
      const button = document.createElement('button')
      button.id = key
      button.textContent = palettes[key].label
      button.onclick = () => chooseProduct(key)
      section.append(button)
    }
    get('#categories').append(section)
  }

  function regional(key: Category) {
    return key === 'zoneBase' || key === 'zoneCover'
  }
  function regions(key: Category): Choice[] {
    const choice = recipe[key]
    if (!choice) return []
    return [[choice[0], choice[1], choice[2]], ...(choice[3] ?? [])]
  }
  function currentChoice() {
    return regional(active) ? regions(active).find(item => item[2] === area) : recipe[active]
  }
  function chooseProduct(key: Category) {
    active = key
    const palette = palettes[key]
    area = recipe[key]?.[2] ?? 'cheeks'
    const choices = variants[key] ?? []
    options.hidden = !choices.length
    options.setAttribute('aria-label', regional(key) ? '上妝部位' : palette.label + '款式')
    options.replaceChildren(...choices.map(([name, finish]) => {
      const button = document.createElement('button')
      button.textContent = name
      button.onclick = () => {
        if (regional(key)) {
          area = finish!
          displayProduct()
        } else {
          apply(recipe[key]?.[0] ?? 0, slider.valueAsNumber || palette.strength, finish)
        }
      }
      return button
    }))
    swatches.hidden = key === 'softFocus'
    swatches.replaceChildren(...palette.shades.map(([name, color], index) => {
      const button = document.createElement('button')
      button.style.setProperty('--tone', color)
      button.textContent = name
      // 歸零後重新選色，恢復這項單品的預設濃淡。
      button.onclick = () => apply(index, slider.valueAsNumber || palette.strength, currentChoice()?.[2])
      return button
    }))
    displayProduct()
  }

  function displayProduct() {
    const choice = currentChoice()
    const palette = palettes[active]
    const selected = regional(active) ? area : choice?.[2]
    options.querySelectorAll('button').forEach((button, i) => {
      const finish = variants[active]![i][1]
      button.setAttribute('aria-pressed', String(finish === selected))
      button.classList.toggle('used', regional(active) && regions(active).some(item => item[2] === finish))
    })
    removeOne.textContent = regional(active) ? '卸除此區' : '卸除此項'
    const soft = active === 'softFocus'
    get('#shade-name').textContent = soft ? '柔焦底妝' :
      choice ? palette.label + ' · ' + palette.shades[choice[0]][0] : '選擇' + palette.label
    removeOne.disabled = !choice
    swatches.querySelectorAll('button').forEach((button, i) =>
      button.setAttribute('aria-pressed', String(i === choice?.[0])))
    get('label[for="strength"]').textContent = soft ? '柔焦強度' : '濃淡'
    setSlider(slider, choice?.[1] ?? (soft ? 0 : palette.strength))
    for (const key of categories) {
      const button = get('#' + key)
      button.setAttribute('aria-pressed', String(key === active))
      button.classList.toggle('used', !!recipe[key])
      button.style.setProperty('--tone', recipe[key] ? palettes[key].shades[recipe[key][0]][1] : 'transparent')
    }
  }

  function editRegion(choice?: Choice) {
    const others = regions(active).filter(item => item[2] !== area)
    // 濃淡歸零仍記住當區色號。只要有顯色區域，就把它放在主項供渲染判斷。
    if (choice?.[1]) others.unshift(choice)
    else if (choice) others.push(choice)
    const first = others.shift()
    if (first) recipe[active] = [first[0], first[1], first[2], others]
    else delete recipe[active]
  }

  function apply(index: number, strength: number, finish?: Finish) {
    if (regional(active)) {
      editRegion([index, strength, area])
    } else {
      recipe[active] = [index, strength, finish]
    }
    if (active === 'foundation' || active === 'concealer') {
      if (strength) handPicked[active] = recipe[active]
      else delete handPicked[active]
    } else picker.reset()
    if (!amount && strength > 0) amount = 100
    update()
  }
  function remove(key: Category) {
    delete recipe[key]
    delete handPicked[key]
    if (key !== 'foundation' && key !== 'concealer') picker.reset()
    update()
  }

  const rows = categories.map(key => {
    const row = document.createElement('li')
    const edit = document.createElement('button')
    const label = document.createElement('strong')
    const shade = document.createElement('span')
    const level = document.createElement('small')
    const erase = document.createElement('button')
    label.textContent = palettes[key].label
    edit.append(label, shade, level)
    edit.onclick = () => {
      openPanel('products')
      chooseProduct(key)
      get('#' + key).focus()
    }
    erase.setAttribute('aria-label', '卸除' + label.textContent)
    erase.innerHTML = '<svg aria-hidden="true"><use href="#close"/></svg>'
    erase.onclick = () => {
      remove(key)
      get<HTMLButtonElement>('#applied li:not([hidden]) button, #empty:not([hidden]) button').focus()
    }
    row.append(edit, erase)
    get('#applied').append(row)
    return { key, row, shade, level }
  })

  const hairRow = document.createElement('li')
  hairRow.innerHTML = '<button><strong>髮型</strong><span></span></button>' +
    '<button aria-label="卸除髮型"><svg aria-hidden="true"><use href="#close"/></svg></button>'
  get('#applied').append(hairRow)
  hairRow.querySelector('button')!.onclick = () => openPanel('hair', true)
  hairRow.querySelector<HTMLButtonElement>('button:last-child')!.onclick = () => {
    removeHair.click()
    get<HTMLButtonElement>('#applied li:not([hidden]) button, #empty:not([hidden]) button').focus()
  }

  function setHair(style: HairStyle | null, automatic = false) {
    autoHair = automatic
    hair = style ? {
      style, image: get<HTMLImageElement>(style === 'long' ? '#hair-long' : '#hair-air'),
      offset: 0, width: 100, length: 100,
    } : null
  }

  function displayHair() {
    for (const button of hairButtons) button.setAttribute('aria-pressed', String(hair?.style === button.dataset.hair))
    hairRow.hidden = !hair
    removeHair.disabled = !hair
    get<HTMLFieldSetElement>('#hair-fit').disabled = !hair
    hairLength.disabled = hair?.style === 'fringe'
    setSlider(hairY, hair?.offset ?? 0)
    setSlider(hairWidth, hair?.width ?? 100)
    setSlider(hairLength, hair?.length ?? 100)
    if (hair) {
      hairRow.querySelector('span')!.textContent = styles[hair.style]
      hairRow.style.setProperty('--tone', hair.style === 'long' ? '#503025' : '#322422')
    }
    get('#hair-hint').textContent = !hair ? '選一款髮型，正面看向鏡頭試戴。'
      : !hair.image.complete ? '髮型載入中…' : !hair.image.naturalWidth ? '髮型載入失敗，請重新整理。'
      : '髮型會跟著臉移動。原有髮絲仍可能露出，可調整位置與寬度。'
  }

  for (const button of hairButtons) button.onclick = () => {
    setHair(button.dataset.hair as HairStyle)
    update()
  }
  for (const image of [get('#hair-air'), get('#hair-long')]) {
    image.onload = image.onerror = () => { if (hair?.image === image) update() }
  }
  removeHair.onclick = () => {
    setHair(null)
    update()
  }
  get('#reset-hair').onclick = () => {
    if (hair) setHair(hair.style, autoHair)
    update()
  }
  hairY.oninput = hairWidth.oninput = hairLength.oninput = () => {
    if (!hair) return
    autoHair = false
    hair.offset = hairY.valueAsNumber
    hair.width = hairWidth.valueAsNumber
    hair.length = hairLength.valueAsNumber
    update()
  }

  function update() {
    const look = makeLook(recipe, amount)
    const count = Object.keys(recipe).length + Number(!!hair)
    get('#count').textContent = String(count)
    get('#empty').hidden = !!count
    get('#applied').hidden = !count
    clear.disabled = !count
    for (const { key, row, shade, level } of rows) {
      const choice = recipe[key]
      row.hidden = !choice
      if (!choice) continue
      const [name, color] = palettes[key].shades[choice[0]]
      row.style.setProperty('--tone', color)
      const option = variants[key]?.find(([, finish]) => finish === choice[2])
      const zones = choice[3]?.length ?? 0
      shade.textContent = key === 'softFocus' ? '' : zones ? (zones + 1) + ' 個區域' :
        name + (option ? ' · ' + option[0] : '')
      level.textContent = zones ? '' : choice[1] + '%'
    }
    updateNext()
    setSlider(overall, amount)
    displayProduct()
    displayHair()
    onChange(look, hair)
  }

  overall.oninput = () => {
    amount = overall.valueAsNumber
    update()
  }
  slider.oninput = () => {
    const value = slider.valueAsNumber
    if (active === 'softFocus' && !value) remove(active)
    else apply(currentChoice()?.[0] ?? 0, value, currentChoice()?.[2])
  }
  removeOne.onclick = () => {
    if (!regional(active)) return remove(active)
    editRegion()
    picker.reset()
    update()
  }
  clear.onclick = () => {
    recipe = {}
    delete handPicked.foundation
    delete handPicked.concealer
    setHair(null)
    picker.reset()
    amount = 100
    update()
  }
  chooseProduct(active)
  update()

  return picker
}
