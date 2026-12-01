/**
 * Fit the viseme sequence of each line to its recording, and build the merged "full" takes.
 *
 *   node scripts/align.ts        (run from web/, needs ffmpeg)
 *
 * Reads   ../assets-src/audio/<char>-<part>.mp3       (part = headline | gloss | caption)
 * Writes  public/audio/<char>/<part>.mp3              (copied as-is)
 *         public/audio/<char>/full.mp3, intro.mp3     (headline + gloss + caption / headline + gloss, with gaps)
 *         src/cues.json                               ({ [char]: { [take]: { dur, cues: [ms, viseme][] } } })
 *
 * How the fit works: the text gives the order of mouth shapes (textToCues) but not their timing.
 * Each shape has an expected loudness (open vowels loud, closed lips quiet, pauses silent) and an
 * expected hiss (s/sh/f are noisy). The recording gives the real loudness and hiss every 10 ms.
 * Dynamic time warping lines the two curves up, so each shape starts where the voice actually
 * makes it: pauses land on the silences, vowels on the loud parts.
 */
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { COPY, type Lang } from '../src/copy.ts'
import { textToCues, type Viseme } from '../src/visemes.ts'

const SRC = '../assets-src/audio'
const OUT = 'public/audio'
const RATE = 16000
const HOP = 160 // 10 ms frames
const GAP_S = 0.45 // silence between headline, gloss and caption in the merged takes
const PARTS = ['headline', 'gloss', 'caption'] as const
const CHARS: [string, Lang][] = [['yo_m', 'yo'], ['yo_f', 'yo'], ['ig_m', 'ig'], ['ig_f', 'ig'], ['ha_m', 'ha'], ['ha_f', 'ha']]

const LOUD: Record<Viseme, number> = { rest: 0, mbp: 0.2, aa: 1, o: 0.9, oh: 0.92, e: 0.85, eh: 0.88, i: 0.72, u: 0.66, l: 0.55, cons: 0.45, sh: 0.5, fv: 0.4, phi: 0.4, th: 0.45 }
const HISS: Record<Viseme, number> = { rest: 0, mbp: 0.05, aa: 0.1, o: 0.08, oh: 0.08, e: 0.12, eh: 0.12, i: 0.15, u: 0.08, l: 0.15, cons: 0.55, sh: 0.9, fv: 0.7, phi: 0.7, th: 0.6 }

function decode(file: string) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 's16le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1 << 28 })
  const n = raw.length / 2
  const x = new Float32Array(n)
  for (let i = 0; i < n; i++) x[i] = raw.readInt16LE(i * 2) / 32768
  return x
}

/** per 10 ms frame: loudness 0..1 (40 dB range under the peak) and hiss 0..1 (zero-crossing rate) */
function features(x: Float32Array) {
  const n = Math.floor(x.length / HOP)
  const db = new Float32Array(n), zcr = new Float32Array(n)
  for (let f = 0; f < n; f++) {
    let e = 0, z = 0
    for (let i = f * HOP; i < (f + 1) * HOP; i++) { e += x[i] * x[i]; if (i > f * HOP && (x[i] >= 0) !== (x[i - 1] >= 0)) z++ }
    db[f] = 10 * Math.log10(e / HOP + 1e-10)
    zcr[f] = z / HOP
  }
  const peak = Math.max(...db)
  const loud = db.map((d) => Math.min(1, Math.max(0, (d - (peak - 40)) / 40)))
  const hiss = zcr.map((z, f) => (loud[f] < 0.08 ? 0 : Math.min(1, z / 0.35)))
  return { loud, hiss, n }
}

function align(text: string, lang: Lang, file: string) {
  const { loud, hiss, n } = features(decode(file))
  const seq = textToCues(text, lang).map((c) => ({ v: c.viseme, ms: c.ms }))
  seq.unshift({ v: 'rest', ms: 120 })
  // nominal timeline, stretched to the recording's length
  const total = seq.reduce((s, c) => s + c.ms, 0)
  const frames: number[] = [] // cue index per nominal frame
  seq.forEach((c, i) => { for (let k = 0; k < Math.max(1, Math.round((c.ms / total) * n)); k++) frames.push(i) })
  const m = frames.length
  // DTW inside a band around the diagonal
  const band = Math.max(40, Math.round(0.22 * Math.max(n, m)))
  const INF = 1e9
  const D = new Float64Array((m + 1) * (n + 1)).fill(INF)
  const at = (i: number, j: number) => i * (n + 1) + j
  D[at(0, 0)] = 0
  for (let i = 1; i <= m; i++) {
    const c = seq[frames[i - 1]].v
    const centre = Math.round((i * n) / m)
    for (let j = Math.max(1, centre - band); j <= Math.min(n, centre + band); j++) {
      const cost = Math.abs(LOUD[c] - loud[j - 1]) + 0.6 * Math.abs(HISS[c] - hiss[j - 1])
      D[at(i, j)] = cost + Math.min(D[at(i - 1, j - 1)], D[at(i - 1, j)] + 0.15, D[at(i, j - 1)] + 0.15)
    }
  }
  // backtrack: first audio frame for each nominal frame
  const map = new Int32Array(m).fill(-1)
  let i = m, j = n
  while (i > 0 && j > 0) {
    map[i - 1] = j - 1
    const d = D[at(i - 1, j - 1)], u = D[at(i - 1, j)] + 0.15, l = D[at(i, j - 1)] + 0.15
    if (d <= u && d <= l) { i--; j-- } else if (u <= l) i--; else j--
  }
  // cue starts in audio time
  const out: [number, Viseme][] = []
  for (let f = 0; f < m; f++) {
    if (f > 0 && frames[f] === frames[f - 1]) continue
    const t = Math.max(0, map[f]) * 10
    const v = seq[frames[f]].v
    if (out.length && t - out[out.length - 1][0] < 40) { out[out.length - 1][1] = LOUD[v] > LOUD[out[out.length - 1][1]] ? v : out[out.length - 1][1]; continue } // too short to read: keep the more open shape
    if (out.length && out[out.length - 1][1] === v) continue
    out.push([t, v])
  }
  // anything the voice is silent for becomes rest; close at the end
  const dur = Math.round((n * HOP * 1000) / RATE)
  const quiet = (a: number, b: number) => { for (let f = Math.floor(a / 10); f < Math.min(n, Math.ceil(b / 10)); f++) if (loud[f] > 0.12) return false; return true }
  const cues = out.filter(([t, v], k) => v === 'rest' || !quiet(t, out[k + 1]?.[0] ?? dur))
  let last = n - 1
  while (last > 0 && loud[last] < 0.1) last--
  const end = Math.min(dur, (last + 1) * 10)
  if (cues[cues.length - 1][1] === 'rest') cues[cues.length - 1][0] = Math.min(cues[cues.length - 1][0], end)
  else cues.push([end, 'rest'])
  return { dur, cues }
}

const silence = (s: number) => ['-f', 'lavfi', '-t', String(s), '-i', `anullsrc=r=${RATE}:cl=mono`]
function merge(inputs: string[], out: string) {
  const args = ['-v', 'error', '-y']
  const parts: string[] = []
  inputs.forEach((f, k) => {
    args.push('-i', f); parts.push(`[${parts.length}:a]`)
    if (k < inputs.length - 1) { args.push(...silence(GAP_S)); parts.push(`[${parts.length}:a]`) }
  })
  args.push('-filter_complex', `${parts.join('')}concat=n=${parts.length}:v=0:a=1[a]`, '-map', '[a]', '-ac', '1', '-ar', String(RATE), '-b:a', '64k', out)
  execFileSync('ffmpeg', args)
}

const result: Record<string, Record<string, { dur: number; cues: [number, Viseme][] }>> = {}
for (const [ch, lang] of CHARS) {
  mkdirSync(`${OUT}/${ch}`, { recursive: true })
  const c = COPY[lang]
  const texts = { headline: c.headline, gloss: c.gloss, caption: c.body }
  const takes: Record<string, { dur: number; cues: [number, Viseme][] }> = {}
  for (const p of PARTS) {
    const src = `${SRC}/${ch}-${p}.mp3`
    copyFileSync(src, `${OUT}/${ch}/${p}.mp3`)
    takes[p] = align(texts[p], lang, src)
  }
  // merged takes: offsets follow the real durations plus the gaps
  for (const [name, list] of [['full', PARTS], ['intro', ['headline', 'gloss']]] as const) {
    merge(list.map((p) => `${SRC}/${ch}-${p}.mp3`), `${OUT}/${ch}/${name}.mp3`)
    const cues: [number, Viseme][] = []
    let off = 0
    for (const p of list) {
      for (const [t, v] of takes[p].cues) cues.push([t + off, v])
      off += takes[p].dur + GAP_S * 1000
    }
    takes[name] = { dur: Math.round(off - GAP_S * 1000), cues }
  }
  result[ch] = takes
  console.log(ch, Object.entries(takes).map(([k, t]) => `${k} ${t.dur}ms/${t.cues.length}`).join('  '))
}
writeFileSync('src/cues.json', JSON.stringify(result))
