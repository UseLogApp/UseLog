// Справочники форм, способов употребления и единиц измерения.
//
// 1. Общие варианты (commonForms / commonRoutes / commonUnits) доступны для любого вещества.
//    Это не список «допустимых» значений: приложение не запрещает необычные сочетания.
// 2. Локальные варианты (localChoices) привязаны к стабильным ID веществ. Они добавляются
//    к общим только в контексте своего вещества и никогда не попадают в общий справочник.
// 3. Приоритет показа: значение по умолчанию, затем локальные варианты вещества, затем остальные общие.
//    Это только порядок, а не ограничение выбора.
//
// Конвертация единиц (units.ts) от этого файла не зависит: мкг, мг и г — одна группа массы,
// всё остальное (в том числе «пластырь» и «мкг/ч») считается отдельно и ни во что не переводится.

export type ChoiceOption = {
  icon: string
  label: string
}

export const commonRoutes: ChoiceOption[] = [
  { icon: '💊', label: 'Перорально' },
  { icon: '👃', label: 'Интраназально' },
  { icon: '🚬', label: 'Курение' },
  { icon: '💉', label: 'Инъекционно' },
  { icon: '👅', label: 'Через слизистые' },
]

export const commonForms: ChoiceOption[] = [
  { icon: '💊', label: 'Таблетка' },
  { icon: '💊', label: 'Капсула' },
  { icon: '🧂', label: 'Порошок / кристаллы' },
  { icon: '🃏', label: 'Марка' },
  { icon: '💧', label: 'Жидкость / раствор' },
]

export const commonUnits: string[] = ['мг', 'мкг', 'г', 'мл', 'таблетки']

export type LocalChoices = {
  forms?: ChoiceOption[]
  routes?: ChoiceOption[]
  units?: string[]
}

// Одинаковые наборы для нескольких веществ.
const mushroomForms: ChoiceOption[] = [
  { icon: '🍄', label: 'Свежие грибы' },
  { icon: '🍄', label: 'Сушёные грибы' },
  { icon: '🧪', label: 'Экстракт' },
]
const vaporization: ChoiceOption = { icon: '💨', label: 'Вапоризация' }

export const localChoices: Record<string, LocalChoices> = {
  // Фентанил
  sub_013: {
    forms: [{ icon: '🩹', label: 'Пластырь' }],
    routes: [{ icon: '🩹', label: 'Трансдермально' }],
    // «мкг/ч» — скорость высвобождения, а не масса: в мг/мкг/г не переводится.
    units: ['пластырь', 'мкг/ч'],
  },
  // Каннабис (марихуана, гашиш, THC-концентраты)
  sub_038: {
    forms: [
      { icon: '🌿', label: 'Цветы / соцветия' },
      { icon: '🟤', label: 'Гашиш' },
      { icon: '🧪', label: 'Концентрат' },
    ],
    routes: [vaporization],
  },
  // Псилоцибиновые грибы, мухомор красный, мухомор пантерный
  sub_039: { forms: mushroomForms },
  sub_040: { forms: mushroomForms },
  sub_041: { forms: mushroomForms },
  // Закись азота
  sub_080: {
    forms: [{ icon: '🌫️', label: 'Газ' }],
    routes: [{ icon: '🌫️', label: 'Вдыхание газа' }],
  },
  // Сальвинорин A
  sub_081: {
    forms: [
      { icon: '🌿', label: 'Растительное сырьё' },
      { icon: '🧪', label: 'Экстракт' },
      { icon: '🧂', label: 'Чистое вещество' },
    ],
    routes: [vaporization],
  },
}

export function localFormsFor(substanceId: string): ChoiceOption[] {
  return localChoices[substanceId]?.forms ?? []
}

export function localRoutesFor(substanceId: string): ChoiceOption[] {
  return localChoices[substanceId]?.routes ?? []
}

export function localUnitsFor(substanceId: string): string[] {
  return localChoices[substanceId]?.units ?? []
}

/** Значение по умолчанию, затем локальные варианты вещества, затем остальные общие. */
function orderOptions(common: ChoiceOption[], local: ChoiceOption[], defaultLabel?: string): ChoiceOption[] {
  const all = [...local, ...common.filter(option => !local.some(item => item.label === option.label))]
  const first = defaultLabel ? all.find(option => option.label === defaultLabel) : undefined
  return first ? [first, ...all.filter(option => option !== first)] : all
}

export function formChoicesFor(substanceId: string, defaultLabel?: string): ChoiceOption[] {
  return orderOptions(commonForms, localFormsFor(substanceId), defaultLabel)
}

export function routeChoicesFor(substanceId: string, defaultLabel?: string): ChoiceOption[] {
  return orderOptions(commonRoutes, localRoutesFor(substanceId), defaultLabel)
}

/** Единицы: по умолчанию, затем локальные единицы вещества, затем остальные общие. */
export function unitChoicesFor(substanceId: string, defaultUnit?: string): string[] {
  const local = localUnitsFor(substanceId)
  const all = [...local, ...commonUnits.filter(unit => !local.includes(unit))]
  return defaultUnit && all.includes(defaultUnit)
    ? [defaultUnit, ...all.filter(unit => unit !== defaultUnit)]
    : all
}
