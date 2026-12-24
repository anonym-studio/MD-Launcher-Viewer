// Markdown → サニタイズ済みHTML を描画し、表示設定を反映する
(function (g) {
  // file: を許可した URI ホワイトリスト（DOMPurify 既定は file: を除去するため）
  const URI_RE = /^(?:(?:(?:f|ht)tps?|file|mailto|tel):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i;
  const ALERTS = { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' };
  // Obsidian のコールアウト種別を5色に寄せる
  const ALERT_ALIAS = {
    abstract: 'note', summary: 'note', info: 'note', todo: 'note', example: 'important',
    quote: 'note', cite: 'note', success: 'tip', check: 'tip', done: 'tip', hint: 'tip',
    question: 'warning', help: 'warning', faq: 'warning', attention: 'warning',
    failure: 'caution', fail: 'caution', missing: 'caution', danger: 'caution', error: 'caution', bug: 'caution',
  };

  // baseUrl: 元ファイルの file:// URL
  // opts.viewerHref: 指定時、.md リンクを viewer ページ経由のリンクに書き換える関数
  async function render(text, baseUrl, container, s, opts) {
    const clean = DOMPurify.sanitize(MDDialects.toHtml(text, s.features), {
      ALLOWED_URI_REGEXP: URI_RE,
    });
    container.innerHTML = clean;

    if (s.features.alerts) decorateAlerts(container);
    addHeadingIds(container);
    resolveUrls(container, baseUrl, s, opts);
    if (s.features.math) renderMath(container);
    if (s.features.mermaid) await renderMermaid(container);
    container.querySelectorAll('pre code').forEach((el) => {
      try { hljs.highlightElement(el); } catch (e) { /* 無視 */ }
      addCopyButton(el);
    });
    const h1 = container.querySelector('h1');
    return h1 ? h1.textContent.trim() : '';
  }

  function decorateAlerts(container) {
    container.querySelectorAll('blockquote').forEach((q) => {
      const p = q.firstElementChild;
      const first = p && p.tagName === 'P' && p.firstChild;
      if (!first || first.nodeType !== Node.TEXT_NODE) return;
      const m = /^\[!([a-z]+)\]([+-]?)[ \t]*([^\n]*)/i.exec(first.textContent);
      if (!m) return;
      const type = m[1].toLowerCase();
      const kind = ALERTS[type] ? type : ALERT_ALIAS[type];
      if (!kind) return;
      first.textContent = first.textContent.slice(m[0].length).replace(/^\n/, '');
      if (!first.textContent && first.nextSibling && first.nextSibling.nodeName === 'BR') first.nextSibling.remove();

      // +/- 付きは折りたたみ（Obsidian）
      const box = document.createElement(m[2] ? 'details' : 'div');
      box.className = 'mdlv-callout';
      box.dataset.kind = kind;
      if (m[2] === '+') box.open = true;
      const title = document.createElement(m[2] ? 'summary' : 'p');
      title.className = 'mdlv-callout-title';
      title.textContent = m[3].trim() || ALERTS[type] || type[0].toUpperCase() + type.slice(1);
      if (!p.textContent.trim() && !p.querySelector('img')) p.remove();
      box.append(title, ...q.childNodes);
      q.replaceWith(box);
    });
  }

  function addHeadingIds(container) {
    const used = new Map();
    container.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach((h) => {
      const base = MDDialects.slug(h.textContent);
      const n = used.get(base) || 0;
      used.set(base, n + 1);
      if (!h.id && base) h.id = n ? `${base}-${n}` : base;
    });
  }

  function resolveUrls(container, baseUrl, s, opts) {
    const resolve = (v) => {
      if (!v || v.startsWith('#')) return null;
      try { return new URL(v, baseUrl).href; } catch (e) { return null; }
    };
    container.querySelectorAll('img[src]').forEach((el) => {
      const r = resolve(el.getAttribute('src'));
      if (r) el.setAttribute('src', r);
    });
    container.querySelectorAll('a[href]').forEach((el) => {
      // Markdown 内の生 HTML が指定した target は使わず、設定に従う
      el.removeAttribute('target');
      const r = resolve(el.getAttribute('href'));
      if (!r) return;
      const isMd = /^file:/i.test(r) && MDUtil.isMdUrl(r);
      let href = r;
      if (isMd && opts.viewerHref) {
        const u = new URL(r);
        href = opts.viewerHref(r.slice(0, r.length - u.hash.length)) + u.hash;
      }
      el.setAttribute('href', href);
      if ((isMd ? s.mdLinkTarget : s.extLinkTarget) === 'new') {
        el.target = '_blank';
        el.rel = 'noopener';
      }
    });
  }

  function renderMath(container) {
    const nodes = [...container.querySelectorAll('.mdlv-math')].map((el) => [el, el.textContent, el.hasAttribute('data-display')]);
    // ```math フェンス（GitHub 形式）
    container.querySelectorAll('pre > code.language-math').forEach((code) => {
      const div = document.createElement('div');
      div.className = 'mdlv-math';
      code.parentElement.replaceWith(div);
      nodes.push([div, code.textContent, true]);
    });
    nodes.forEach(([el, tex, displayMode]) => {
      // MathML 出力なのでフォントや CSS の同梱は不要
      katex.render(tex, el, { displayMode, output: 'mathml', throwOnError: false, trust: false });
    });
  }

  let mermaidSeq = 0;
  async function renderMermaid(container) {
    const blocks = container.querySelectorAll('pre > code.language-mermaid');
    if (!blocks.length) return;
    try {
      // 大きいので図がある文書でだけ読み込む
      if (!g.mermaid) await import(chrome.runtime.getURL('lib/mermaid.min.js'));
      g.mermaid.initialize({
        startOnLoad: false, securityLevel: 'strict',
        theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default',
      });
    } catch (e) {
      console.error('Mermaid を読み込めませんでした', e);
      return;
    }
    for (const code of blocks) {
      const id = 'mdlv-mermaid-' + (++mermaidSeq);
      try {
        const { svg } = await g.mermaid.render(id, code.textContent);
        const div = document.createElement('div');
        div.className = 'mdlv-mermaid';
        div.innerHTML = svg;
        code.parentElement.replaceWith(div);
      } catch (e) {
        // 構文エラーの図はコードのまま表示する
        const left = document.getElementById('d' + id);
        if (left) left.remove();
      }
    }
  }

  function addCopyButton(code) {
    const pre = code.parentElement;
    if (!pre || pre.tagName !== 'PRE') return;
    const wrap = document.createElement('div');
    wrap.className = 'mdlv-code';
    const btn = button('コピー', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        btn.textContent = 'コピーしました';
      } catch (e) {
        btn.textContent = '失敗';
      }
      setTimeout(() => { btn.textContent = 'コピー'; }, 1500);
    });
    btn.className = 'mdlv-copy';
    pre.replaceWith(wrap);
    wrap.append(pre, btn);
  }

  function button(label, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  // 拡張ページ（viewer）からは file:// を直接開けないため tabs API で遷移する
  function openFileLinks(container) {
    const handler = (e) => {
      const a = e.target.closest && e.target.closest('a[href^="file:"]');
      if (!a) return;
      e.preventDefault();
      const newTab = a.target === '_blank' || e.metaKey || e.ctrlKey || e.button === 1;
      if (newTab) chrome.tabs.create({ url: a.href });
      else chrome.tabs.update({ url: a.href });
    };
    container.addEventListener('click', handler);
    container.addEventListener('auxclick', (e) => { if (e.button === 1) handler(e); });
  }

  // ツールバー・設定パネル・ソース表示付きで描画
  async function mount(root, text, baseUrl, opts) {
    opts = opts || {};
    let s = await MDSettings.load();

    root.textContent = '';
    const el = (tag, className) => Object.assign(document.createElement(tag), { className });
    const bar = el('div', 'mdlv-bar');
    const body = el('article', 'markdown-body mdlv-body');
    const src = el('pre', 'mdlv-source');
    src.hidden = true;
    src.textContent = text;

    const drawer = el('aside', 'mdlv-drawer');
    drawer.hidden = true;
    const drawerHead = el('div', 'mdlv-drawer-head');
    const form = el('div', 'mds-settings');
    const closeBtn = button('閉じる', () => { drawer.hidden = true; settingsBtn.focus(); });
    drawerHead.append(Object.assign(el('strong'), { textContent: '表示設定' }), closeBtn);
    drawer.append(drawerHead, form);

    const toggleBtn = button('', () => {
      const dark = MDThemes.THEMES[MDThemes.resolve(s)].dark;
      MDSettings.update({ theme: dark ? s.lightTheme : s.darkTheme });
    });
    toggleBtn.title = 'ライト／ダーク表示を切り替え';
    const settingsBtn = button('表示設定', () => { drawer.hidden = !drawer.hidden; });
    const srcBtn = button('ソース表示', () => {
      body.hidden = !body.hidden;
      src.hidden = !body.hidden;
      srcBtn.textContent = body.hidden ? 'レンダリング表示' : 'ソース表示';
    });
    bar.append(toggleBtn, settingsBtn, srcBtn);
    root.append(bar, body, src, drawer);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') drawer.hidden = true; });
    if (opts.viewerHref) openFileLinks(body);

    const settingsUi = MDSettingsUI.build(form, s);

    const applyStyle = () => {
      const theme = MDThemes.apply(s);
      toggleBtn.textContent = theme.dark ? 'ライト' : 'ダーク';
    };
    // 再描画の要否を決めるキー（配色は Mermaid を使う場合のみ影響する）
    const renderKey = () => JSON.stringify([
      s.features, s.mdLinkTarget, s.extLinkTarget,
      s.features.mermaid && body.querySelector('.mdlv-mermaid') && MDThemes.THEMES[MDThemes.resolve(s)].dark,
    ]);

    let key;
    let title = '';
    // 別の場所に描いてから差し替え、描画中のちらつきとスクロール位置のずれを防ぐ
    let queue = Promise.resolve();
    const rerender = () => {
      queue = queue.then(async () => {
        const next = document.createElement('div');
        title = await render(text, baseUrl, next, s, opts);
        body.replaceChildren(...next.childNodes);
        key = renderKey();
      }).catch((e) => console.error(e));
      return queue;
    };

    const onSettings = (next) => {
      s = next;
      applyStyle();
      settingsUi.sync(s);
      if (renderKey() !== key) rerender();
    };
    applyStyle();
    MDSettings.onChange(onSettings);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => onSettings(s));

    await rerender();
    scrollToHash();
    addEventListener('hashchange', scrollToHash);
    return title;
  }

  function scrollToHash() {
    if (!location.hash) return;
    let id = location.hash.slice(1);
    try { id = decodeURIComponent(id); } catch (e) { /* そのまま */ }
    const target = document.getElementById(id) || document.getElementById(MDDialects.slug(id));
    if (target) target.scrollIntoView();
  }

  g.MDRender = { render, mount };
})(globalThis);
