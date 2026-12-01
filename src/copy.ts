// Copy per language. Mirrors the "Mother Tongue / Copy" variable collection in Figma.
// Translations are drafts — get native-speaker sign-off before shipping.

export type Lang = 'en' | 'yo' | 'ha' | 'ig'
export type Gender = 'm' | 'f'

export const LANGS: { code: Lang; name: string; initial: string }[] = [
  { code: 'en', name: 'English', initial: 'E' },
  { code: 'ha', name: 'Hausa', initial: 'H' },
  { code: 'ig', name: 'Igbo', initial: 'I' },
  { code: 'yo', name: 'Yorùbá', initial: 'Y' },
]

export interface Copy {
  nav: [string, string, string, string]
  signIn: string
  headline: string
  gloss: string
  body: string
  cta: string
  man: string
  woman: string
  slow: string
  speaker: string
  highlight: string
}

export const COPY: Record<Lang, Copy> = {
  en: {
    nav: ['Learn', 'Stories', 'For kids', 'About'],
    signIn: 'Sign in',
    headline: 'MOTHER’S TONGUE',
    gloss: '“Speak your home language.”',
    body: 'Learn Hausa, Igbo, and Yorùbá with guides who talk back. Hear every word, watch every sound, and switch tongues in a tap.',
    cta: 'Start here',
    man: 'Man',
    woman: 'Woman',
    slow: 'Slow',
    speaker: 'Hear it',
    highlight: 'Select text',
  },
  yo: {
    nav: ['Kẹ́kọ̀ọ́', 'Ìtàn', 'Fún àwọn ọmọdé', 'Nípa wa'],
    signIn: 'Wọlé',
    headline: 'ÈDÈ ABÍNIBÍ',
    gloss: '“Sọ èdè ilé rẹ.”',
    body: 'Kọ́ èdè Hausa, Igbo àti Yorùbá pẹ̀lú àwọn amọ̀nà tí wọ́n ń dá ọ lóhùn. Gbọ́ ọ̀rọ̀ kọ̀ọ̀kan, wo bí a ṣe ń pè é, kí o sì yí èdè padà ní ìfọwọ́kàn kan.',
    cta: 'Bẹ̀rẹ̀ níbí',
    man: 'Ọkùnrin',
    woman: 'Obìnrin',
    slow: 'Lọ́ra',
    speaker: 'Gbọ́ ọ',
    highlight: 'Yan ọ̀rọ̀',
  },
  ha: {
    nav: ['Koyo', 'Labarai', 'Na yara', 'Game da mu'],
    signIn: 'Shiga',
    headline: 'HARSHEN UWA',
    gloss: '“Yi magana da harshen gida.”',
    body: 'Koyi Hausa, Igbo da Yarbanci tare da jagororin da ke amsa maka. Ji kowace kalma, kalli yadda ake furta ta, kuma ka sauya harshe da taɓawa ɗaya.',
    cta: 'Fara nan',
    man: 'Namiji',
    woman: 'Mace',
    slow: 'A hankali',
    speaker: 'Saurara',
    highlight: 'Zaɓi rubutu',
  },
  ig: {
    nav: ['Mụta', 'Akụkọ', 'Maka ụmụaka', 'Gbasara anyị'],
    signIn: 'Banye',
    headline: 'ASỤSỤ NNE',
    gloss: '“Sụọ asụsụ obodo gị.”',
    body: 'Mụta Hausa, Igbo na Yoruba site n’aka ndị nduzi na-aza gị. Nụrụ okwu ọ bụla, hụ ka esi akpọ ya, ma gbanwee asụsụ n’otu mmetụ.',
    cta: 'Malite ebe a',
    man: 'Nwoke',
    woman: 'Nwaanyị',
    slow: 'Nwayọọ',
    speaker: 'Gee ntị',
    highlight: 'Họrọ okwu',
  },
}

/** Mobile headline breaks onto two lines, as in the Figma mobile frames. */
export function mobileHeadline(h: string) {
  const i = h.indexOf(' ')
  return i === -1 ? h : `${h.slice(0, i)}\n${h.slice(i + 1)}`
}

/** Split body copy into sentences so each one can be selected on its own. */
export function sentences(text: string) {
  return text.match(/[^.!?]+[.!?]+["”’]?\s*/g)?.map((s) => s.trim()) ?? [text]
}
