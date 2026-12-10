(() => {
  const $ = (id) => document.getElementById(id);

  const inputText = $('inputText');
  const engineStatus = $('engineStatus');
  const btnPaste = $('btnPaste');
  const btnExample = $('btnExample');
  const btnClear = $('btnClear');
  const btnConvert = $('btnConvert');
  const btnCopyRich = $('btnCopyRich');
  const btnCopyPlain = $('btnCopyPlain');
  const optAutoBreak = $('optAutoBreak');
  const optScale = $('optScale');
  const resultSection = $('resultSection');
  const watchPreview = $('watchPreview');
  const copyFeedback = $('copyFeedback');
  const fallbackImages = $('fallbackImages');
  const imageList = $('imageList');

  let lastBlocks = [];

  const EXAMPLE_TEXT = `Problem 1
Natural frequencies: $\\omega_1 = \\sqrt{\\frac{k}{m}}$, $\\omega_2 = \\sqrt{\\frac{3k}{m}}$

Mode shapes: From $(2k - m\\omega^2)X_1 - kX_2 = 0 \\implies \\frac{X_2}{X_1} = \\frac{2k - m\\omega^2}{k}$:
$$\\vec{X}^{(1)} = \\begin{Bmatrix} 1 \\\\ 1 \\end{Bmatrix}, \\quad \\vec{X}^{(2)} = \\begin{Bmatrix} 1 \\\\ -1 \\end{Bmatrix}$$

Problem 4
The mass and stiffness matrices are:
$$[M] = \\begin{bmatrix} 2 & 0 \\\\ 0 & 1 \\end{bmatrix}, \\quad [K] = \\begin{bmatrix} 10 & -5 \\\\ -5 & 5 \\end{bmatrix}$$

Free-vibration response:
$$x_1(t) = 0.7143\\cos(1.5811t) + 0.2857\\cos(2.4495t)$$`;

  const GREEK_MAP = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ',
    sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ',
    psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };

  const SYMBOL_MAP = {
    implies: '⇒', iff: '⇔', to: '→', rightarrow: '→', leftarrow: '←',
    approx: '≈', sim: '∼', equiv: '≡', le: '≤', leq: '≤', ge: '≥', geq: '≥',
    ne: '≠', neq: '≠', pm: '±', mp: '∓', times: '×', cdot: '·', div: '÷',
    partial: '∂', infty: '∞', nabla: '∇', forall: '∀', exists: '∃',
    vert: '|', lvert: '|', rvert: '|', Vert: '‖',
    quad: ' ', qquad: '  ', ',': ' ', ';': ' ', '!': ''
  };

  const SUB_MAP = {
    '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄',
    '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
    a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', h: 'ₕ', k: 'ₖ',
    l: 'ₗ', m: 'ₘ', n: 'ₙ', p: 'ₚ', s: 'ₛ', t: 'ₜ',
    i: 'ᵢ', j: 'ⱼ', r: 'ᵣ', u: 'ᵤ', v: 'ᵥ'
  };

  const SUP_MAP = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
    '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
    '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
    n: 'ⁿ', i: 'ⁱ', T: 'ᵀ'
  };

  function toScript(str, map, prefix) {
    const clean = str.trim();
    if (!clean) return '';
    let out = '';
    for (const ch of clean) {
      if (map[ch]) {
        out += map[ch];
      } else {
        return clean.length === 1 ? `${prefix}${clean}` : `${prefix}(${clean})`;
      }
    }
    return out;
  }

  function replaceBalancedCommand(str, cmd, replacer) {
    const token = `\\${cmd}{`;
    let idx = str.indexOf(token);
    while (idx !== -1) {
      let depth = 1;
      let i = idx + token.length;
      while (i < str.length && depth > 0) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') depth--;
        i++;
      }
      if (depth === 0) {
        const inner = str.slice(idx + token.length, i - 1);
        const replacement = replacer(inner);
        str = str.slice(0, idx) + replacement + str.slice(i);
        idx = str.indexOf(token, idx + replacement.length);
      } else {
        break;
      }
    }
    return str;
  }

  function replaceFrac(str) {
    const token = '\\frac{';
    let idx = str.indexOf(token);
    while (idx !== -1) {
      const readGroup = (start) => {
        if (str[start] !== '{') return null;
        let depth = 1;
        let i = start + 1;
        while (i < str.length && depth > 0) {
          if (str[i] === '{') depth++;
          else if (str[i] === '}') depth--;
          i++;
        }
        return depth === 0 ? { content: str.slice(start + 1, i - 1), end: i } : null;
      };
      const num = readGroup(idx + 5);
      if (!num) break;
      const den = readGroup(num.end);
      if (!den) break;
      const n = latexToUnicode(num.content).trim();
      const d = latexToUnicode(den.content).trim();
      const nWrap = n.length <= 2 && !/[+\-*/\s]/.test(n) ? n : `(${n})`;
      const dWrap = d.length <= 2 && !/[+\-*/\s]/.test(d) ? d : `(${d})`;
      const rep = `${nWrap}/${dWrap}`;
      str = str.slice(0, idx) + rep + str.slice(den.end);
      idx = str.indexOf(token, idx + rep.length);
    }
    return str;
  }

  function latexToUnicode(tex) {
    let s = tex.trim();
    s = s.replace(/\\left\s*/g, '').replace(/\\right\s*/g, '');
    s = s.replace(/\\(text|mathrm|mathbf|boldsymbol)\{([^}]*)\}/g, '$2');
    s = s.replace(/\{\}/g, ' ');

    s = replaceFrac(s);
    s = replaceBalancedCommand(s, 'sqrt', (inner) => {
      const u = latexToUnicode(inner).trim();
      return u.length === 1 ? `√${u}` : `√(${u})`;
    });
    s = replaceBalancedCommand(s, 'dot', (inner) => `${latexToUnicode(inner).trim()}\u0307`);
    s = replaceBalancedCommand(s, 'ddot', (inner) => `${latexToUnicode(inner).trim()}\u0308`);
    s = replaceBalancedCommand(s, 'vec', (inner) => `${latexToUnicode(inner).trim()}\u20D7`);
    s = replaceBalancedCommand(s, 'bar', (inner) => `${latexToUnicode(inner).trim()}\u0304`);
    s = replaceBalancedCommand(s, 'hat', (inner) => `${latexToUnicode(inner).trim()}\u0302`);

    s = s.replace(/\\([a-zA-Z]+|[,;!])/g, (m, name) => {
      if (GREEK_MAP[name]) return GREEK_MAP[name];
      if (SYMBOL_MAP[name] !== undefined) return SYMBOL_MAP[name];
      if (['cos', 'sin', 'tan', 'ln', 'log', 'exp', 'max', 'min'].includes(name)) return name;
      return m;
    });

    s = s.replace(/_\{([^}]*)\}/g, (_, g) => toScript(g, SUB_MAP, '_'));
    s = s.replace(/_([a-zA-Z0-9])/g, (_, g) => toScript(g, SUB_MAP, '_'));
    s = s.replace(/\^\{([^}]*)\}/g, (_, g) => toScript(g, SUP_MAP, '^'));
    s = s.replace(/\^([a-zA-Z0-9])/g, (_, g) => toScript(g, SUP_MAP, '^'));

    s = s.replace(/[{}]/g, '');
    s = s.replace(/\s{2,}/g, ' ').trim();
    return s;
  }

  function splitWithRegex(text, regex) {
    const parts = [];
    let last = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) {
        parts.push({ type: 'text', value: text.slice(last, m.index) });
      }
      parts.push({ type: 'math', value: m[1].trim() });
      last = regex.lastIndex;
    }
    if (last < text.length) {
      parts.push({ type: 'text', value: text.slice(last) });
    }
    return parts;
  }

  function cleanPlainText(raw) {
    let s = raw;
    // Handle inline $...$ and \(...\)
    s = s.replace(/\\\(([\s\S]*?)\\\)/g, (_, inner) => latexToUnicode(inner));
    s = s.replace(/\$([^$\n]+?)\$/g, (_, inner) => latexToUnicode(inner));
    // Handle bare LaTeX tokens if user copied without $ signs
    if (/\\(frac|sqrt|omega|theta|phi|vec|dot|ddot|implies|approx|cos|sin)/.test(s)) {
      s = latexToUnicode(s);
    }
    // Clean simple markdown bold/italic markers
    s = s.replace(/\*\*([^*]+)\*\*/g, '$1');
    s = s.replace(/^#{1,4}\s*/gm, '');
    s = s.replace(/^\s*\*\s+/gm, '• ');
    return s;
  }

  function parseContentToBlocks(raw) {
    // 1. Extract display math $$...$$, \[...\], or bare \begin{env}...\end{env}
    const blockRegex = /\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]|(\\begin\{(?:bmatrix|Bmatrix|pmatrix|vmatrix|Vmatrix|matrix|aligned|align\*?|cases|gather\*?)\}[\s\S]*?\\end\{(?:bmatrix|Bmatrix|pmatrix|vmatrix|Vmatrix|matrix|aligned|align\*?|cases|gather\*?)\})/g;
    const rawSegments = [];
    let last = 0;
    let m;
    while ((m = blockRegex.exec(raw)) !== null) {
      if (m.index > last) {
        rawSegments.push({ type: 'text', value: raw.slice(last, m.index) });
      }
      const tex = (m[1] || m[2] || m[3] || '').trim();
      if (tex) {
        rawSegments.push({ type: 'math', value: tex });
      }
      last = blockRegex.lastIndex;
    }
    if (last < raw.length) {
      rawSegments.push({ type: 'text', value: raw.slice(last) });
    }

    // 2. Promote any inline $...$ containing \begin{...} to a block math image
    const finalBlocks = [];
    for (const seg of rawSegments) {
      if (seg.type === 'math') {
        finalBlocks.push(seg);
        continue;
      }
      const inlineMatrixRegex = /\$([^$\n]*\\begin\{[^}]+\}[\s\S]*?\\end\{[^}]+\}[^$\n]*)\$/g;
      const subParts = splitWithRegex(seg.value, inlineMatrixRegex);
      for (const sp of subParts) {
        if (sp.type === 'math') {
          finalBlocks.push(sp);
        } else {
          const cleaned = cleanPlainText(sp.value);
          if (cleaned.trim()) {
            finalBlocks.push({ type: 'text', value: cleaned });
          }
        }
      }
    }
    return finalBlocks;
  }

  function maybeAutoWrapLatex(tex) {
    if (!optAutoBreak.checked) return tex;
    if (/\\begin\{(aligned|align|cases|bmatrix|Bmatrix|pmatrix|gather|array|split)/.test(tex)) {
      return tex;
    }
    if (tex.length <= 40) return tex;
    // Break on '=' or '+'/'-' after ~28 chars
    const eqIdx = tex.indexOf('=', 12);
    if (eqIdx > 0 && tex.length - eqIdx > 22) {
      const lhs = tex.slice(0, eqIdx).trim();
      const rhs = tex.slice(eqIdx + 1).trim();
      return `\\begin{aligned} ${lhs} &= ${rhs} \\end{aligned}`;
    }
    return tex;
  }

  async function ensureMathJaxReady() {
    if (window.MathJax && typeof window.MathJax.tex2svg === 'function') {
      return true;
    }
    if (window.MathJax && window.MathJax.startup && window.MathJax.startup.promise) {
      await window.MathJax.startup.promise;
      return typeof window.MathJax.tex2svg === 'function';
    }
    return new Promise((resolve) => {
      let tries = 0;
      const timer = setInterval(() => {
        tries++;
        if (window.MathJax && typeof window.MathJax.tex2svg === 'function') {
          clearInterval(timer);
          resolve(true);
        } else if (tries > 60) {
          clearInterval(timer);
          resolve(false);
        }
      }, 200);
    });
  }

  async function renderLatexToPng(tex, scaleFactor) {
    const processedTex = maybeAutoWrapLatex(tex);
    const wrapper = window.MathJax.tex2svg(processedTex, { display: true });
    const svg = wrapper.querySelector('svg');
    if (!svg) throw new Error('SVG render failed');

    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svg.style.color = '#ffffff';
    svg.setAttribute('color', '#ffffff');

    // Determine natural pixel size from ex attributes
    // Watch 41mm body text is ~14px, where 1ex ≈ 7-8px.
    const wAttr = svg.getAttribute('width') || '10ex';
    const hAttr = svg.getAttribute('height') || '3ex';
    const exToPx = 8.0 * scaleFactor;
    let w = parseFloat(wAttr) * exToPx;
    let h = parseFloat(hAttr) * exToPx;

    if (!Number.isFinite(w) || w <= 0) w = 120;
    if (!Number.isFinite(h) || h <= 0) h = 28;

    // Clamp max width for 41mm Apple Watch Notes readability (~280 logical px)
    const maxContentWidth = 280;
    if (w > maxContentWidth) {
      const ratio = maxContentWidth / w;
      w = maxContentWidth;
      h = h * ratio;
    }

    const padX = 8;
    const padY = 6;
    const dpr = 2; // 2x retina crispness for Watch & iPhone
    const canvasW = Math.ceil((w + padX * 2) * dpr);
    const canvasH = Math.ceil((h + padY * 2) * dpr);

    svg.setAttribute('width', `${w}px`);
    svg.setAttribute('height', `${h}px`);

    const svgStr = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = (e) => reject(e);
        image.src = url;
      });

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.drawImage(img, padX * dpr, padY * dpr, w * dpr, h * dpr);

      return {
        dataUrl: canvas.toDataURL('image/png'),
        displayWidth: Math.round(w + padX * 2),
        displayHeight: Math.round(h + padY * 2),
        tex: processedTex
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function showFeedback(msg, isWarn = false) {
    copyFeedback.textContent = msg;
    copyFeedback.classList.remove('hidden', 'warn');
    if (isWarn) copyFeedback.classList.add('warn');
  }

  function escapeHtml(s) {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function formatStructuredLines(text) {
    const lines = text.split(/\r?\n/);
    const out = [];
    for (const rawLine of lines) {
      const t = rawLine.trim();
      if (!t) continue;
      if (/^(Problem|Question|Part|Section|第.+[题部分章])\b/i.test(t) || /^Q\d+[\.\:\s]/i.test(t)) {
        out.push({ kind: 'major', text: t.replace(/^▶\s*/, '') });
      } else if (/^(\([a-z0-9]{1,3}\)|\([ivx]{1,4}\)|[a-z]\))\s*/i.test(t)) {
        out.push({ kind: 'sub', text: t.replace(/^▎\s*/, '') });
      } else {
        out.push({ kind: 'normal', text: t });
      }
    }
    return out;
  }

  function renderPreview(blocks) {
    watchPreview.innerHTML = '';
    imageList.innerHTML = '';
    let imgCount = 0;
    let seenMajor = false;

    for (const block of blocks) {
      if (block.type === 'text') {
        const items = formatStructuredLines(block.value);
        for (const item of items) {
          if (item.kind === 'major') {
            if (seenMajor) {
              const div = document.createElement('div');
              div.className = 'watch-divider';
              div.textContent = '════════════';
              watchPreview.appendChild(div);
            }
            seenMajor = true;
            const p = document.createElement('p');
            p.className = 'watch-heading';
            p.textContent = `▶ ${item.text}`;
            watchPreview.appendChild(p);
          } else if (item.kind === 'sub') {
            const p = document.createElement('p');
            p.className = 'watch-subhead';
            p.textContent = `▎${item.text}`;
            watchPreview.appendChild(p);
          } else {
            const p = document.createElement('p');
            p.textContent = item.text;
            watchPreview.appendChild(p);
          }
        }
      } else if (block.type === 'image') {
        imgCount++;
        const img = document.createElement('img');
        img.className = 'watch-formula-img';
        img.src = block.dataUrl;
        img.alt = block.tex;
        // Scale to match 204px preview bezel vs ~300px logical Watch width
        img.style.width = `${Math.min(Math.round(block.displayWidth * 0.68), 184)}px`;
        watchPreview.appendChild(img);

        const item = document.createElement('div');
        item.className = 'image-item';
        const fbImg = document.createElement('img');
        fbImg.src = block.dataUrl;
        fbImg.alt = `公式 ${imgCount}`;
        const meta = document.createElement('div');
        meta.className = 'image-item-meta';
        meta.innerHTML = `<span>公式 #${imgCount}</span><span>长按图片可保存/拷贝</span>`;
        item.appendChild(fbImg);
        item.appendChild(meta);
        imageList.appendChild(item);
      } else if (block.type === 'error') {
        const p = document.createElement('p');
        p.style.color = '#f87171';
        p.textContent = `[公式渲染失败: ${block.tex}]`;
        watchPreview.appendChild(p);
      }
    }

    fallbackImages.classList.toggle('hidden', imgCount === 0);
    resultSection.classList.remove('hidden');
  }

  async function handleConvert() {
    const raw = inputText.value.trim();
    if (!raw) {
      showFeedback('请先粘贴内容或点击「填入示例」', true);
      resultSection.classList.remove('hidden');
      return;
    }

    btnConvert.disabled = true;
    btnConvert.textContent = '⏳ 正在生成 41mm 黑底公式图…';
    copyFeedback.classList.add('hidden');

    const ready = await ensureMathJaxReady();
    if (!ready) {
      btnConvert.disabled = false;
      btnConvert.textContent = '✨ 一键转换并生成 41mm 预览';
      showFeedback('公式引擎尚未加载完成，请检查网络后刷新重试。', true);
      resultSection.classList.remove('hidden');
      return;
    }

    const scale = parseFloat(optScale.value) || 1.25;
    const parsed = parseContentToBlocks(raw);
    const rendered = [];

    // Warn if text looks like web-selected copy with stripped display equations
    const hasMissingBlocks = /:\s*\n\s*\n/.test(raw) && !/\$\$|\\\[/.test(raw);

    for (const block of parsed) {
      if (block.type === 'text') {
        rendered.push(block);
      } else {
        try {
          const png = await renderLatexToPng(block.value, scale);
          rendered.push({ type: 'image', ...png });
        } catch (err) {
          console.error(err);
          rendered.push({ type: 'error', tex: block.value });
        }
      }
    }

    lastBlocks = rendered;
    renderPreview(rendered);

    if (hasMissingBlocks) {
      showFeedback('⚠️ 检测到文本里有“冒号后空行”且缺少 $$ 公式块，可能是直接选区复制网页导致公式丢失。请改用 AI 回复底部的「复制」按钮！', true);
    }

    btnConvert.disabled = false;
    btnConvert.textContent = '✨ 一键转换并生成 41mm 预览';
  }

  function buildPlainText(blocks) {
    let seenMajor = false;
    return blocks
      .map((b) => {
        if (b.type === 'text') {
          return formatStructuredLines(b.value)
            .map((item) => {
              if (item.kind === 'major') {
                const prefix = seenMajor ? '════════════\n' : '';
                seenMajor = true;
                return `${prefix}▶ ${item.text}`;
              }
              if (item.kind === 'sub') return `▎${item.text}`;
              return item.text;
            })
            .join('\n');
        }
        if (b.type === 'image') return `[公式: ${latexToUnicode(b.tex)}]`;
        return '';
      })
      .filter(Boolean)
      .join('\n\n');
  }

  function buildRichHtml(blocks) {
    const parts = [];
    let seenMajor = false;
    for (const b of blocks) {
      if (b.type === 'text') {
        const items = formatStructuredLines(b.value);
        for (const item of items) {
          if (item.kind === 'major') {
            if (seenMajor) {
              parts.push('<p>════════════</p>');
            }
            seenMajor = true;
            parts.push(`<p><b>▶ ${escapeHtml(item.text)}</b></p>`);
          } else if (item.kind === 'sub') {
            parts.push(`<p><b>▎${escapeHtml(item.text)}</b></p>`);
          } else {
            parts.push(`<p>${escapeHtml(item.text)}</p>`);
          }
        }
      } else if (b.type === 'image') {
        parts.push(`<p><img src="${b.dataUrl}" width="${b.displayWidth}" height="${b.displayHeight}" alt="formula" /></p>`);
      }
    }
    return `<div>${parts.join('')}</div>`;
  }

  async function handleCopyRich() {
    if (!lastBlocks.length) return;
    const html = buildRichHtml(lastBlocks);
    const plain = buildPlainText(lastBlocks);

    try {
      if (navigator.clipboard && window.ClipboardItem) {
        const item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' })
        });
        await navigator.clipboard.write([item]);
        showFeedback('✅ 已复制图文！现在打开 iPhone「备忘录」长按空白处点「粘贴」即可。');
        return;
      }
    } catch (err) {
      console.warn('ClipboardItem failed:', err);
    }

    // Fallback: execCommand selection copy on a temporary container
    try {
      const container = document.createElement('div');
      container.style.position = 'fixed';
      container.style.left = '-9999px';
      container.innerHTML = html;
      document.body.appendChild(container);
      const range = document.createRange();
      range.selectNodeContents(container);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      const ok = document.execCommand('copy');
      sel.removeAllRanges();
      document.body.removeChild(container);
      if (ok) {
        showFeedback('✅ 已通过兼容模式复制图文！请打开「备忘录」粘贴。');
        return;
      }
    } catch (err) {
      console.warn('Fallback copy failed:', err);
    }

    showFeedback('⚠️ 当前浏览器限制了图文剪贴板，请使用「仅复制纯文本」+ 下方单张图片长按保存。', true);
  }

  async function handleCopyPlain() {
    if (!lastBlocks.length) return;
    const plain = buildPlainText(lastBlocks);
    try {
      await navigator.clipboard.writeText(plain);
      showFeedback('✅ 已复制纯文本（公式已转为 Unicode 占位）。');
    } catch {
      showFeedback('⚠️ 剪贴板写入失败，请手动全选复制。', true);
    }
  }

  btnPaste.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        inputText.value = text;
        handleConvert();
      } else {
        showFeedback('剪贴板里没有检测到文字。', true);
      }
    } catch {
      inputText.focus();
      alert('Safari 需要你手动点击输入框并选择「粘贴」。');
    }
  });

  btnExample.addEventListener('click', () => {
    inputText.value = EXAMPLE_TEXT;
    handleConvert();
  });

  btnClear.addEventListener('click', () => {
    inputText.value = '';
    lastBlocks = [];
    resultSection.classList.add('hidden');
  });

  btnConvert.addEventListener('click', handleConvert);
  btnCopyRich.addEventListener('click', handleCopyRich);
  btnCopyPlain.addEventListener('click', handleCopyPlain);

  ensureMathJaxReady().then((ok) => {
    if (ok) {
      engineStatus.textContent = '公式引擎就绪';
      engineStatus.className = 'badge badge-ready';
    } else {
      engineStatus.textContent = '引擎加载超时';
      engineStatus.className = 'badge badge-error';
    }
  });
})();
