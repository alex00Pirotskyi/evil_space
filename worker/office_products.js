// Match exact catalogue names so staff-entered names stay unchanged.
const products = new Map([
  ['Молоко Далат', { en: 'Dalat milk', vi: 'Sữa Đà Lạt', icon: 'milk' }],
  ['Сливки Браво', { en: 'Bravo cream', vi: 'Kem Bravo', icon: 'cream' }],
  ['Гранатовый сок', { en: 'Pomegranate juice', vi: 'Nước ép lựu', icon: 'juice' }],
  ['Апельсин', { en: 'Orange', vi: 'Cam', icon: 'orange' }],
  ['Ананас', { en: 'Pineapple', vi: 'Dứa', icon: 'pineapple' }],
  ['Лайм', { en: 'Lime', vi: 'Chanh', icon: 'lime' }],
  ['Банан', { en: 'Banana', vi: 'Chuối', icon: 'banana' }],
  ['Мята', { en: 'Mint', vi: 'Bạc hà', icon: 'leaf' }],
  ['Базилик', { en: 'Basil', vi: 'Húng quế', icon: 'herb' }],
  ['Лёд Moonmilk', { en: 'Moonmilk ice', vi: 'Đá Moonmilk', icon: 'ice' }],
  ['Кофе в зёрнах', { en: 'Coffee beans', vi: 'Cà phê hạt', icon: 'beans' }],
  ['Малиновый джем', { en: 'Raspberry jam', vi: 'Mứt mâm xôi', icon: 'jar' }],
  ['Клубничный джем', { en: 'Strawberry jam', vi: 'Mứt dâu tây', icon: 'jar' }],
  ['Персиковый джем', { en: 'Peach jam', vi: 'Mứt đào', icon: 'jar' }],
  ['Арахисовая паста', { en: 'Peanut butter', vi: 'Bơ đậu phộng', icon: 'jar' }],
  ['Тхина', { en: 'Tahini', vi: 'Bơ mè', icon: 'jar' }],
  ['Крем-чиз', { en: 'Cream cheese', vi: 'Kem phô mai', icon: 'cream' }],
  ['Мёд', { en: 'Honey', vi: 'Mật ong', icon: 'honey' }],
  ['Кокосовое молоко', { en: 'Coconut milk', vi: 'Sữa dừa', icon: 'coconut' }],
  ['Стаканчик', { en: 'Cups', vi: 'Ly', icon: 'cup' }],
  ['Сироп Monin', { en: 'Monin syrup', vi: 'Siro Monin', icon: 'bottle' }],
  ['Тоник Schweppes', { en: 'Schweppes tonic', vi: 'Nước tonic Schweppes', icon: 'can' }],
]);
export function stockLabel(name, language) {
  return products.get(name)?.[language] || name;
}
export const stockIcon = (name) => products.get(name)?.icon;
