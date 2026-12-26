// unicode_math.js — simple LaTeX maths as real symbols (owner, 2026-12-26): in places that can't draw maths — Mermaid
// labels, SVG <text>, 3D (three.js) code — "$\omega$", "$x^2$", "$v_1$", "$\le$" are shown as ω, x², v₁, ≤, so
// symbols never have to be copied from elsewhere. TikZ is real LaTeX and doesn't need it.
//   · Greek letters, operators and relations, arrows, sets (\mathbb{R} → ℝ), dots, \infty, \partial, \nabla …
//   · ^ and _ → superscript / subscript characters where Unicode has them (x^2 → x², a_{n+1} → aₙ₊₁);
//     otherwise x^(…) / x_(…).
//   · \frac{a}{b} → a/b · \sqrt{x} → √x · \vec{F} / \mathbf{F} → bold 𝐅 · \hat{x} \bar{x} \dot{x} \tilde{x} → accents · \text{…} → its words.
//   · Fractions with big parts, matrices, etc. stay readable text (not drawn).
// latexToUnicode(tex) → text · mathToUnicode(text, { code }) → the text with each $…$ (and $$…$$) replaced
//   (only spans that look like maths: a backslash, ^ or _; "$5 and $10" stays). code: true = JavaScript source
//   ("\\omega" written with two backslashes inside strings; ${…} template parts are left alone).

const UM_SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ',
  iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omicron: 'ο', pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ',
  sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', ast: '∗', star: '⋆', circ: '∘', bullet: '•', oplus: '⊕', otimes: '⊗',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', neq: '≠', ne: '≠', ll: '≪', gg: '≫', approx: '≈', equiv: '≡', sim: '∼', simeq: '≃',
  cong: '≅', propto: '∝', perp: '⊥', parallel: '∥', mid: '∣', infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏',
  coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮', surd: '√', to: '→', rightarrow: '→', leftarrow: '←', gets: '←',
  leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⟹', iff: '⟺', mapsto: '↦',
  uparrow: '↑', downarrow: '↓', longrightarrow: '⟶', longleftarrow: '⟵', rightleftharpoons: '⇌', in: '∈', notin: '∉', ni: '∋',
  subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅', varnothing: '∅',
  forall: '∀', exists: '∃', nexists: '∄', neg: '¬', lnot: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨', angle: '∠',
  triangle: '△', square: '□', degree: '°', prime: '′', cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱',
  hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ', wp: '℘', langle: '⟨', rangle: '⟩', lceil: '⌈', rceil: '⌉',
  lfloor: '⌊', rfloor: '⌋', therefore: '∴', because: '∵', dagger: '†', ddagger: '‡', checkmark: '✓', sharp: '♯', flat: '♭',
  quad: '\u2003', qquad: '\u2003\u2003', lbrace: '{', rbrace: '}', '{': '{', '}': '}', '%': '%', '$': '$', '&': '&', '#': '#', _: '_',
};
const UM_LETTERLIKE = new Set(['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta', 'vartheta', 'iota', 'kappa', 'lambda',
  'mu', 'nu', 'xi', 'omicron', 'pi', 'varpi', 'rho', 'varrho', 'sigma', 'varsigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega', 'Gamma',
  'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega', 'hbar', 'ell', 'partial', 'nabla', 'infty']);
// \vec / \mathbf letters in bold (an arrow over a letter doesn't draw in most fonts)
function umBold(text) {
  return [...text].map((ch) => {
    const c = ch.codePointAt(0);
    if (c >= 65 && c <= 90) return String.fromCodePoint(0x1D400 + c - 65);
    if (c >= 97 && c <= 122) return String.fromCodePoint(0x1D41A + c - 97);
    if (c >= 48 && c <= 57) return String.fromCodePoint(0x1D7CE + c - 48);
    return ch;
  }).join('');
}
const UM_BB = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', H: 'ℍ', E: '𝔼' };
const UM_SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ',
  s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', T: 'ᵀ', '∗': '*', '′': '′', 'α': 'ᵅ', 'β': 'ᵝ', 'θ': 'ᶿ', 'ϕ': 'ᵠ' };
const UM_SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  'β': 'ᵦ', 'γ': 'ᵧ', 'ρ': 'ᵨ', 'ϕ': 'ᵩ', 'χ': 'ᵪ' };
const UM_ACCENTS = { hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0305', dot: '\u0307', ddot: '\u0308', tilde: '\u0303', widetilde: '\u0303' };

// The {group} (or single character / \command) starting at i → [text inside, index after]
function umGroup(s, i) {
  while (s[i] === ' ') i++;
  if (s[i] === '{') {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === '\\') { j++; continue; }
      if (s[j] === '{') depth++;
      else if (s[j] === '}' && --depth === 0) return [s.slice(i + 1, j), j + 1];
    }
    return [s.slice(i + 1), s.length];
  }
  if (s[i] === '\\') { const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); return m ? [m[0], i + m[0].length] : ['', i + 1]; }
  return [s[i] || '', i + 1];
}

function umScript(text, table, mark) {
  const chars = [...text];
  if (chars.length && chars.every(c => table[c])) return chars.map(c => table[c]).join('');
  return chars.length === 1 ? `${mark}${text}` : `${mark}(${text})`;
}

export function latexToUnicode(tex) {
  const s = String(tex || '');
  let out = '';
  for (let i = 0; i < s.length;) {
    const c = s[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i));
      const name = m ? m[1] : '';
      i += m ? m[0].length : 1;
      // a letter-like symbol (Greek …) followed by " f": the space goes, as in LaTeX (2\pi f → 2πf); around = ≤ → it stays
      if (UM_LETTERLIKE.has(name) && s[i] === ' ' && /[A-Za-z0-9\\]/.test(s[i + 1] || '')) i++;
      if (name === ',' || name === ';' || name === ':' || name === '!' || name === ' ') { out += name === '!' ? '' : '\u2009'; continue; }
      if (name === '\\') { out += ' '; continue; }
      if (name === 'left' || name === 'right' || name === 'big' || name === 'Big' || name === 'displaystyle' || name === 'limits') continue;
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const [a, j] = umGroup(s, i); const [b, k] = umGroup(s, j); i = k;
        const A = latexToUnicode(a); const B = latexToUnicode(b);
        out += `${/^[\w′]+$/u.test(A) ? A : `(${A})`}/${/^[\w′]+$/u.test(B) ? B : `(${B})`}`;
        continue;
      }
      if (name === 'sqrt') {
        const [a, j] = umGroup(s, i); i = j;
        const A = latexToUnicode(a);
        out += [...A].length === 1 ? `√${A}` : `√(${A})`;
        continue;
      }
      if (name === 'mathbb') { const [a, j] = umGroup(s, i); i = j; out += [...a].map(ch => UM_BB[ch] || ch).join(''); continue; }
      if (name === 'vec' || name === 'mathbf' || name === 'boldsymbol' || name === 'bm' || name === 'textbf') { const [a, j] = umGroup(s, i); i = j; out += umBold(latexToUnicode(a)); continue; }
      if (UM_ACCENTS[name]) { const [a, j] = umGroup(s, i); i = j; const A = latexToUnicode(a); out += A ? `${A}${UM_ACCENTS[name]}` : ''; continue; }
      if (['text', 'textrm', 'mathrm', 'mathit', 'textit', 'mathsf', 'mathcal', 'operatorname'].includes(name)) {
        const [a, j] = umGroup(s, i); i = j; out += latexToUnicode(a); continue;
      }
      if (UM_SYMBOLS[name] !== undefined) { out += UM_SYMBOLS[name]; continue; }
      out += name; // \sin \cos \log \max … → the word
      continue;
    }
    if (c === '^' || c === '_') {
      const [a, j] = umGroup(s, i + 1); i = j;
      out += umScript(latexToUnicode(a), c === '^' ? UM_SUP : UM_SUB, c);
      continue;
    }
    if (c === '{' || c === '}') { i++; continue; }
    if (c === '~') { out += '\u00a0'; i++; continue; }
    out += c;
    i++;
  }
  return out;
}

// Each $…$ / $$…$$ that looks like maths → symbols. code: JavaScript source (doubled backslashes, ${…} kept).
export function mathToUnicode(text, { code = false } = {}) {
  const src = String(text == null ? '' : text);
  if (!src.includes('$')) return src;
  const re = code ? /\$\$([^$\n]+?)\$\$|\$(?![{(\s])([^$\n'"`]{1,120}?)\$/g : /\$\$([^$]+?)\$\$|\$(?!\s)([^$\n]+?)\$/g;
  return src.replace(re, (m, a, b) => {
    let tex = a != null ? a : b;
    if (code) tex = tex.replace(/\\\\/g, '\\');
    if (!/[\\^_]/.test(tex)) return m; // "$5 and $10": not maths
    return latexToUnicode(tex);
  });
}
