// Usage:
//   node render.mjs            fetch live stats from GitHub, write assets/card-dark.svg and assets/card-light.svg
//   node render.mjs raw.json   offline: raw.json = {"user": {...}, "repos": [...]} in GitHub API shape
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fetchStats, summarize} from './stats.mjs'

const cfg = JSON.parse(readFileSync('profile.json', 'utf8'))
const data = process.argv[2] ? summarize(JSON.parse(readFileSync(process.argv[2], 'utf8'))) : await fetchStats(cfg.username)

const W = 985
const CW = 9 // character width at font-size 15
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono','Liberation Mono',monospace"

const themes = {
  dark: {bg: '#0d1117', border: '#30363d', bar: '#161b22', text: '#c9d1d9', key: '#ffa657', val: '#79c0ff', muted: '#484f58', soft: '#8b949e', accent: '#3fb950'},
  light: {bg: '#ffffff', border: '#d0d7de', bar: '#f6f8fa', text: '#1f2328', key: '#bc4c00', val: '#0550ae', muted: '#afb8c1', soft: '#59636e', accent: '#1a7f37'},
}

const LANG_COLOR = {TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#a371f7', Vue: '#41b883', Dart: '#00b4ab', HTML: '#e34c26', Java: '#b07219', 'Jupyter Notebook': '#da5b0b'}
const SHORT = {'Jupyter Notebook': 'Jupyter'}

// ASCII art made by tools/make_portrait.py. Every character is its own <text> at an exact
// position, so it stays aligned in any font and whitespace handling cannot break it.
const PORTRAIT = readFileSync('portrait.txt', 'utf8').split('\n').filter(l => l.length)
const ART_X = 30, ART_W = 460, GLYPH_ASPECT = 2.08
const GLYPH_W = ART_W / PORTRAIT[0].length, GLYPH_H = GLYPH_W * GLYPH_ASPECT

const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function build(name, t) {
  const body = []
  const text = (x, y, s, fill, attrs = '') => body.push(`<text x="${x}" y="${y}" fill="${fill}"${attrs}>${esc(s)}</text>`)
  const T = ' font-size="13.5"'
  const cmd = (x, y, c) => { text(x, y, '$', t.accent, T); if (c) text(x + 20, y, c, t.text, T) }

  // ---- left: ASCII art ----
  cmd(ART_X, 64, 'cat otter.txt')
  const iy = 80
  // outline = text colour, fur = key colour (warm brown), light fur = soft grey
  const tone = {'@': t.text, '+': t.key, '.': t.soft}
  body.push(`<g font-size="${(GLYPH_W / 0.6).toFixed(2)}" font-weight="700">`)
  for (const [ch, fill] of Object.entries(tone)) {
    body.push(`<g fill="${fill}">`)
    PORTRAIT.forEach((line, i) => {
      const y = (iy + (i + 1) * GLYPH_H).toFixed(1)
      for (let c = 0; c < line.length; c++) if (line[c] === ch) body.push(`<text x="${(ART_X + c * GLYPH_W).toFixed(1)}" y="${y}">${ch}</text>`)
    })
    body.push('</g>')
  }
  body.push('</g>')
  const cy = iy + PORTRAIT.length * GLYPH_H + 30
  cmd(ART_X, cy, '')
  body.push(`<rect class="cur" x="${ART_X + 20}" y="${cy - 12}" width="8" height="15" fill="${t.accent}"/>`)

  // ---- right: neofetch-style rows ----
  const X = 530, END = 960
  let y = 66
  const title = s => {
    text(X, y, s, t.accent, ' font-weight="700"')
    body.push(`<path d="M${X + s.length * CW + 14} ${y - 5}H${END}" stroke="${t.muted}"/>`)
    y += 22
  }
  const field = (k, v, x = X, end = END) => {
    v = String(v)
    if ((k.length + 2 + v.length) * CW > end - x - 8) throw Error('Row too long: ' + k)
    text(x, y, k + ':', t.key)
    text(end, y, v, t.val, ' text-anchor="end"')
    const a = x + (k.length + 1) * CW + 10
    const b = end - v.length * CW - 10
    if (b > a) body.push(`<path d="M${a} ${y - 3}H${b}" stroke="${t.muted}" stroke-width="2" stroke-dasharray="2 7"/>`)
  }

  title(cfg.handle)
  cfg.sections.forEach((sec, i) => {
    if (i > 0) y += 14
    if (sec.title) title(sec.title)
    for (const f of sec.fields) {
      field(f.key, f.value.replace('{{uptime}}', data.uptime))
      y += 20
    }
  })
  y += 14
  title('GitHub Stats')
  field('Repos.Own', data.repos, X, 730)
  field('Stars', data.stars, 750, END)
  y += 20
  field('Followers', data.followers, X, 730)
  y += 20

  // language share (by number of own repos, not bytes of code)
  const BW = END - X, by = y - 4
  const segs = data.langs.map(l => ({name: l.name, pct: l.pct, color: LANG_COLOR[l.name] || t.val}))
  if (data.other > 0) segs.push({name: 'Other', pct: data.other, color: t.muted})
  body.push(`<clipPath id="bar-${name}"><rect x="${X}" y="${by}" width="${BW}" height="10" rx="5"/></clipPath><g clip-path="url(#bar-${name})">`)
  let bx = X
  for (const s of segs) {
    const w = (BW * s.pct) / 100
    body.push(`<rect x="${bx.toFixed(2)}" y="${by}" width="${w.toFixed(2)}" height="10" fill="${s.color}"/>`)
    bx += w
  }
  body.push('</g>')
  segs.forEach((s, i) => {
    const lx = X + (i % 2) * Math.round(BW / 2), ly = by + 30 + Math.floor(i / 2) * 20
    body.push(`<rect x="${lx}" y="${ly - 9}" width="9" height="9" rx="2" fill="${s.color}"/>`)
    text(lx + 15, ly, `${SHORT[s.name] || s.name} ${s.pct}%`, t.text, ' font-size="12.5"')
  })
  y = by + 30 + Math.ceil(segs.length / 2) * 20

  const height = Math.round(Math.max(y + 12, cy + 24))
  const desc = `Terminal-style profile card for ${cfg.handle}: Ho Chi Minh City, software engineer, ${data.repos} original repositories, ${data.followers} followers.`
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" font-family="${MONO}" font-size="15" role="img" aria-labelledby="t d">`,
    `<title id="t">${esc(cfg.handle)}</title><desc id="d">${esc(desc)}</desc>`,
    `<style>.cur{animation:b 1.1s steps(1) infinite}@keyframes b{50%{opacity:0}}@media (prefers-reduced-motion:reduce){.cur{animation:none}}</style>`,
    `<rect x=".5" y=".5" width="${W - 1}" height="${height - 1}" rx="12" fill="${t.bg}" stroke="${t.border}"/>`,
    `<path d="M.5 36V12.5a12 12 0 0 1 12-12H${W - 12.5}a12 12 0 0 1 12 12V36Z" fill="${t.bar}" stroke="${t.border}"/>`,
    `<circle cx="22" cy="18" r="6" fill="#ff5f56"/><circle cx="42" cy="18" r="6" fill="#ffbd2e"/><circle cx="62" cy="18" r="6" fill="#27c93f"/>`,
    `<text x="${W / 2}" y="23" fill="${t.soft}" font-size="13" text-anchor="middle">${esc(cfg.handle)}: ~</text>`,
    ...body,
    '</svg>',
    '',
  ].join('\n')
}

mkdirSync('assets', {recursive: true})
let readme = readFileSync('README.md', 'utf8')
for (const [name, t] of Object.entries(themes)) {
  const svg = build(name, t)
  writeFileSync(`assets/card-${name}.svg`, svg)
  // cache-bust: browsers keep the old image otherwise, so the README links each card with a hash of its content
  const v = createHash('sha1').update(svg).digest('hex').slice(0, 8)
  readme = readme.replaceAll(new RegExp(`assets/card-${name}\\.svg(\\?v=[0-9a-f]+)?`, 'g'), `assets/card-${name}.svg?v=${v}`)
}
writeFileSync('README.md', readme)
console.log('Wrote assets/card-dark.svg and assets/card-light.svg', JSON.stringify(data))
