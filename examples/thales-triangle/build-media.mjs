/**
 * Génère les figures du QCM « Le théorème de Thalès dans le triangle » : SVG (svg/) puis WebP (media/).
 * Usage : node examples/thales-triangle/build-media.mjs
 * Code couleur repris du cahier : petit triangle en bleu, grand triangle en orange.
 * Les figures « neutres » (sans couleur) servent aux questions où l'élève doit repérer seul la configuration.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const here = dirname(fileURLToPath(import.meta.url))
const W = 960
const H = 600
const FONT = "font-family=\"'DejaVu Sans', 'Segoe UI', Arial, sans-serif\""
const INK = '#1f2937'
const BLUE = '#0284c7'
const BLUE_FILL = '#bae6fd'
const ORANGE = '#ea580c'
const ORANGE_FILL = '#fed7aa'
const BG = '#fbfcfe'

const lerp = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]
const poly = (pts) => pts.map((p) => p.join(',')).join(' ')

/** Point marqué d'une croix, avec son nom placé à l'opposé du centre de la figure. */
function point(P, name, center, size = 30, dist = 30) {
  const dx = P[0] - center[0]
  const dy = P[1] - center[1]
  const n = Math.hypot(dx, dy) || 1
  const lx = P[0] + (dx / n) * dist
  const ly = P[1] + (dy / n) * dist + size * 0.35
  return `<path d="M ${P[0] - 7} ${P[1] - 7} L ${P[0] + 7} ${P[1] + 7} M ${P[0] - 7} ${P[1] + 7} L ${P[0] + 7} ${P[1] - 7}" stroke="${INK}" stroke-width="3"/>
  <text x="${lx}" y="${ly}" font-size="${size}" font-weight="700" fill="${INK}" text-anchor="middle">${name}</text>`
}

const line = (P, Q, color = INK, w = 4, dash = '') =>
  `<line x1="${P[0]}" y1="${P[1]}" x2="${Q[0]}" y2="${Q[1]}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`

/** Panneau de texte à droite de la figure. */
function panel(lines, x = 620, y = 150, size = 30) {
  const h = lines.length * (size + 22) + 40
  const body = lines
    .map((t, i) => `<text x="${x + 24}" y="${y + 50 + i * (size + 22)}" font-size="${size}" fill="${INK}">${t}</text>`)
    .join('\n')
  return `<rect x="${x}" y="${y}" width="${W - x - 30}" height="${h}" rx="18" fill="#ffffff" stroke="#94a3b8" stroke-width="3"/>\n${body}`
}

const wrap = (inner) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" ${FONT}>
<rect width="${W}" height="${H}" fill="${BG}"/>
${inner}
</svg>`

/** Configuration de Thalès : sommet S, côtés vers P et Q, points p (sur [SP]) et q (sur [SQ]) au rapport t. */
function thales({ S, P, Q, t, names, colored, lengths = [] }) {
  const p = lerp(S, P, t)
  const q = lerp(S, Q, t)
  const c = [(S[0] + P[0] + Q[0]) / 3, (S[1] + P[1] + Q[1]) / 3]
  let s = ''
  if (colored) {
    s += `<polygon points="${poly([S, P, Q])}" fill="${ORANGE_FILL}" stroke="${ORANGE}" stroke-width="7" stroke-linejoin="round"/>`
    s += `<polygon points="${poly([S, p, q])}" fill="${BLUE_FILL}" stroke="${BLUE}" stroke-width="7" stroke-linejoin="round"/>`
  } else {
    s += `<polygon points="${poly([S, P, Q])}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`
    s += line(p, q)
  }
  s += point(S, names[0], c) + point(P, names[1], c) + point(Q, names[2], c)
  // Les points intermédiaires : nom placé à l'extérieur du côté.
  // Nom d'un point placé sur un côté : du côté extérieur, perpendiculairement à ce côté.
  const sideLabel = (M, A, B, name) => {
    let nx = -(B[1] - A[1])
    let ny = B[0] - A[0]
    if (nx * (c[0] - M[0]) + ny * (c[1] - M[1]) > 0) (nx = -nx), (ny = -ny)
    return point(M, name, [M[0] - nx, M[1] - ny])
  }
  s += sideLabel(p, S, P, names[3]) + sideLabel(q, S, Q, names[4])
  for (const [A, B, text, side] of lengths) {
    const m = lerp(A, B, 0.5)
    const dx = B[0] - A[0]
    const dy = B[1] - A[1]
    const n = Math.hypot(dx, dy)
    const ox = (-dy / n) * 34 * side
    const oy = (dx / n) * 34 * side
    s += `<text x="${m[0] + ox}" y="${m[1] + oy + 10}" font-size="28" font-weight="700" fill="${INK}" text-anchor="middle">${text}</text>`
  }
  return { svg: s, p, q }
}

const figures = {}

// q2 : (UV) et (ST) se coupent en K — on ne peut pas utiliser Thalès.
{
  const R = [420, 70]
  const S = [260, 520]
  const T = [600, 520]
  const U = lerp(R, S, 0.7)
  const V = lerp(R, T, 0.35)
  // Intersection de (UV) avec (ST) : y = 520.
  const k = (520 - U[1]) / (V[1] - U[1])
  const K = [U[0] + (V[0] - U[0]) * k, 520]
  const c = [(R[0] + S[0] + T[0]) / 3, (R[1] + S[1] + T[1]) / 3]
  figures.thales_droites_secantes = wrap(`
<polygon points="${poly([R, S, T])}" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
${line(U, V)}${line(U, K, INK, 3, '12 10')}${line(S, K, INK, 3, '12 10')}
${point(R, 'R', c)}${point(S, 'S', [S[0] + 60, S[1] - 60])}${point(T, 'T', c)}
${point(U, 'U', [U[0] + 100, U[1] + 40])}${point(V, 'V', [V[0] - 100, V[1] + 40])}${point(K, 'K', [K[0] + 40, K[1] - 100])}
${panel(['U ∈ [RS]', 'V ∈ [RT]', '(UV) et (ST)', 'se coupent en K'], 650, 150, 30)}`)
}

// q3 : quatre figures, une seule permet d'utiliser Thalès (la figure B).
{
  const cells = [
    { x: 0, y: 0, letter: 'A', t1: 0.4, t2: 0.65, cap: ['K ∈ [EF]', 'L ∈ [EG]'] },
    { x: 480, y: 0, letter: 'B', t1: 0.5, t2: 0.5, cap: ['(KL) // (FG)', 'K ∈ [EF]', 'L ∈ [EG]'] },
    { x: 0, y: 300, letter: 'C', t1: 0.35, t2: 0.7, right: true, cap: ['EFG est', 'rectangle', 'en E', 'K ∈ [EF]', 'L ∈ [EG]'] },
    { x: 480, y: 300, letter: 'D', t1: 0.6, t2: 0.42, cap: ['EK = EL', 'K ∈ [EF]', 'L ∈ [EG]'] },
  ]
  let s = ''
  for (const cell of cells) {
    const ox = cell.x
    const oy = cell.y
    const E = cell.right ? [ox + 70, oy + 60] : [ox + 140, oy + 55]
    const F = cell.right ? [ox + 70, oy + 230] : [ox + 50, oy + 230]
    const G = [ox + (cell.right ? 260 : 290), oy + 230]
    const K = lerp(E, F, cell.t1)
    const L = lerp(E, G, cell.t2)
    const c = [(E[0] + F[0] + G[0]) / 3, (E[1] + F[1] + G[1]) / 3]
    s += `<rect x="${ox + 8}" y="${oy + 8}" width="464" height="284" rx="16" fill="#ffffff" stroke="#cbd5e1" stroke-width="3"/>`
    s += `<polygon points="${poly([E, F, G])}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`
    if (cell.right) s += `<path d="M ${E[0]} ${E[1] + 24} H ${E[0] + 24} V ${E[1]}" fill="none" stroke="${INK}" stroke-width="3"/>`
    s += line(K, L, INK, 3.5)
    s += point(E, 'E', c, 24, 24) + point(F, 'F', c, 24, 24) + point(G, 'G', c, 24, 24)
    s += point(K, 'K', [K[0] + 80, K[1]], 24, 24) + point(L, 'L', [L[0] - 30, L[1] + 80], 24, 24)
    s += `<circle cx="${ox + 420}" cy="${oy + 52}" r="28" fill="#ffffff" stroke="${INK}" stroke-width="3.5"/>`
    s += `<text x="${ox + 420}" y="${oy + 63}" font-size="30" font-weight="700" fill="${INK}" text-anchor="middle">${cell.letter}</text>`
    cell.cap.forEach((t, i) => {
      s += `<text x="${ox + (cell.right ? 330 : 318)}" y="${oy + 110 + i * 32}" font-size="21" fill="${INK}">${t}</text>`
    })
  }
  figures.thales_quatre_figures = wrap(s)
}

// q4 : un poteau, un bâton, les rayons du soleil.
{
  const ground = 440
  const Sp = [90, ground] // bout commun des deux ombres
  const poteauX = 540
  const batonX = 300
  const topPoteau = [poteauX, 130]
  const k = (batonX - Sp[0]) / (poteauX - Sp[0])
  const topBaton = [batonX, ground + (topPoteau[1] - ground) * k]
  const sun = `<circle cx="80" cy="90" r="42" fill="#fde68a" stroke="#d97706" stroke-width="4"/>`
  const measure = (x2, y, text) =>
    `${line([Sp[0], y], [x2, y], INK, 2.5)}${line([Sp[0], y - 10], [Sp[0], y + 10], INK, 2.5)}${line([x2, y - 10], [x2, y + 10], INK, 2.5)}
<text x="${(Sp[0] + x2) / 2}" y="${y + 34}" font-size="24" fill="${INK}" text-anchor="middle">${text}</text>`
  figures.thales_ombre_poteau = wrap(`
<rect x="0" y="${ground}" width="${W}" height="${H - ground}" fill="#e7e5e4"/>
${line([20, ground], [W - 20, ground], INK, 4)}
${sun}
${line(Sp, [topPoteau[0] + 30, topPoteau[1] - 25], '#d97706', 3, '14 10')}
<rect x="${poteauX - 9}" y="${topPoteau[1]}" width="18" height="${ground - topPoteau[1]}" fill="#78716c" stroke="${INK}" stroke-width="3"/>
<rect x="${batonX - 5}" y="${topBaton[1]}" width="10" height="${ground - topBaton[1]}" fill="#a16207" stroke="${INK}" stroke-width="2.5"/>
<text x="${poteauX + 24}" y="${(topPoteau[1] + ground) / 2 + 10}" font-size="28" font-weight="700" fill="${INK}">poteau</text>
<text x="${batonX + 16}" y="${topBaton[1] + 50}" font-size="26" font-weight="700" fill="${INK}">bâton</text>
${measure(batonX, ground + 30, 'ombre du bâton')}
${measure(poteauX, ground + 100, 'ombre du poteau')}
${panel(['Le bâton et le poteau', 'sont verticaux,', 'donc parallèles.'], 640, 60, 23)}`)
}

// q5, q6, q7, q9 : petit triangle AMN (bleu) et grand triangle ABC (orange).
{
  const { svg } = thales({ S: [470, 70], P: [140, 530], Q: [800, 530], t: 0.45, names: ['A', 'B', 'C', 'M', 'N'], colored: true })
  figures.thales_amn_abc_couleur = wrap(`${svg}
<text x="40" y="60" font-size="28" font-weight="700" fill="${INK}">(MN) // (BC)</text>`)
}

// q8 : petit triangle ADE (bleu) et grand triangle ABC (orange), comme l'exemple du cahier.
{
  const { svg } = thales({ S: [130, 90], P: [380, 540], Q: [820, 460], t: 0.38, names: ['A', 'B', 'C', 'D', 'E'], colored: true })
  figures.thales_ade_abc_couleur = wrap(`${svg}
<text x="560" y="80" font-size="28" font-weight="700" fill="${INK}">(DE) // (BC)</text>
<text x="560" y="120" font-size="28" font-weight="700" fill="${INK}">D ∈ [AB], E ∈ [AC]</text>`)
}

// q10 : agrandissement, ABC dans A'B'C', sommet commun A.
{
  const A = [470, 70]
  const B2 = [130, 540]
  const C2 = [810, 540]
  const B = lerp(A, B2, 0.55)
  const C = lerp(A, C2, 0.55)
  const c = [(A[0] + B2[0] + C2[0]) / 3, (A[1] + B2[1] + C2[1]) / 3]
  figures.thales_agrandissement_couleur = wrap(`
<polygon points="${poly([A, B2, C2])}" fill="${ORANGE_FILL}" stroke="${ORANGE}" stroke-width="7" stroke-linejoin="round"/>
<polygon points="${poly([A, B, C])}" fill="${BLUE_FILL}" stroke="${BLUE}" stroke-width="7" stroke-linejoin="round"/>
${point(A, 'A', c)}${point(B2, "B'", c)}${point(C2, "C'", c)}
${point(B, 'B', [B[0] + 300, B[1] + 30])}${point(C, 'C', [C[0] - 300, C[1] + 30])}
<text x="40" y="60" font-size="28" font-weight="700" fill="${INK}">(BC) // (B'C')</text>`)
}

// q14, q15 : calcul de AC, figure sans couleur.
{
  const { svg } = thales({ S: [120, 80], P: [140, 540], Q: [560, 440], t: 0.4, names: ['A', 'B', 'C', 'D', 'E'], colored: false })
  figures.thales_calcul_ac = wrap(`${svg}
${panel(['(DE) // (BC)', 'D ∈ [AB], E ∈ [AC]', 'AD = 3 cm', 'AB = 7,5 cm', 'AE = 4 cm', 'AC = ?'], 600, 70, 28)}`)
}

// q16 : calcul de DE, figure sans couleur.
{
  const { svg } = thales({ S: [330, 70], P: [70, 520], Q: [560, 520], t: 0.4, names: ['A', 'B', 'C', 'D', 'E'], colored: false })
  figures.thales_calcul_de = wrap(`${svg}
${panel(['(DE) // (BC)', 'D ∈ [AB], E ∈ [AC]', 'AD = 2 cm', 'AB = 5 cm', 'BC = 8 cm', 'DE = ?'], 620, 70, 28)}`)
}

mkdirSync(join(here, 'svg'), { recursive: true })
mkdirSync(join(here, 'media'), { recursive: true })

const { chromium } = createRequire(import.meta.url)('playwright')
const browser = await chromium.launch()
const page = await browser.newPage()
await page.setContent('<canvas id="c" width="1280" height="800"></canvas>')
for (const [name, svg] of Object.entries(figures)) {
  writeFileSync(join(here, 'svg', `${name}.svg`), svg)
  const b64 = await page.evaluate(async (source) => {
    const img = new Image()
    const url = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }))
    await new Promise((ok, ko) => ((img.onload = ok), (img.onerror = ko), (img.src = url)))
    const ctx = document.getElementById('c').getContext('2d')
    ctx.clearRect(0, 0, 1280, 800)
    ctx.drawImage(img, 0, 0, 1280, 800)
    return document.getElementById('c').toDataURL('image/webp', 0.9).split(',')[1]
  }, svg)
  const bytes = Buffer.from(b64, 'base64')
  writeFileSync(join(here, 'media', `${name}.webp`), bytes)
  console.log(`media/${name}.webp ${bytes.length} octets`)
}
await browser.close()
