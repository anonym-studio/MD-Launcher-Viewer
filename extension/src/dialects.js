// 方言ごとの記法を marked の拡張として組み立てる
(function (g) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // インライン拡張の定型
  const inline = (name, start, re, renderer, make) => ({
    name, level: 'inline',
    start: (src) => { const i = src.indexOf(start); return i < 0 ? undefined : i; },
    tokenizer(src) {
      const m = re.exec(src);
      if (!m) return undefined;
      const tok = Object.assign({ type: name, raw: m[0] }, make ? make(m) : { text: m[1] });
      if (tok.inner !== undefined) tok.tokens = this.lexer.inlineTokens(tok.inner);
      return tok;
    },
    renderer,
  });

  // 数式は描画をサニタイズ後に行うため、TeX をテキストとして埋め込むだけにする
  const math = (tex, display) =>
    `<${display ? 'div' : 'span'} class="mdlv-math"${display ? ' data-display' : ''}>${esc(tex.trim())}</${display ? 'div' : 'span'}>`;

  const mathExtensions = [
    {
      name: 'mathBlock', level: 'block',
      start: (src) => { const i = src.indexOf('$$'); return i < 0 ? undefined : i; },
      tokenizer(src) {
        const m = /^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/.exec(src);
        return m ? { type: 'mathBlock', raw: m[0], text: m[1] } : undefined;
      },
      renderer: (t) => math(t.text, true) + '\n',
    },
    // $`…`$（GitHub 形式）と $…$。金額表記（$5 と $10）は数式にしない
    inline('mathTick', '$`', /^\$`([^`\n]+)`\$/, (t) => math(t.text, false)),
    inline('mathInline', '$', /^\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<!\s)\$(?!\d)/, (t) => math(t.text, false)),
  ];

  const CONTAINER_KIND = {
    note: 'note', info: 'note', message: 'note', tip: 'tip', success: 'tip',
    important: 'important', warning: 'warning', warn: 'warning',
    caution: 'caution', danger: 'caution', alert: 'caution',
  };

  const containerExtension = {
    name: 'container', level: 'block',
    start: (src) => { const m = /^:{3,}/m.exec(src); return m ? m.index : undefined; },
    tokenizer(src) {
      const m = /^(:{3,})[ \t]*([a-zA-Z]+)([^\n]*)\n([\s\S]*?)\n\1[ \t]*(?:\n|$)/.exec(src);
      if (!m) return undefined;
      const type = m[2].toLowerCase();
      let title = m[3].trim().replace(/^\[(.*)\]$/, '$1');
      let kind = CONTAINER_KIND[type];
      // Zenn の :::message alert / Qiita の :::note warn
      if ((type === 'message' || type === 'note') && CONTAINER_KIND[title]) {
        kind = CONTAINER_KIND[title];
        title = '';
      }
      if (!kind && type !== 'details') return undefined;
      return { type: 'container', raw: m[0], kind, title, tokens: this.lexer.blockTokens(m[4]) };
    },
    renderer(t) {
      const body = this.parser.parse(t.tokens);
      if (!t.kind) return `<details><summary>${esc(t.title || '詳細')}</summary>${body}</details>\n`;
      const title = t.title ? `<p class="mdlv-callout-title">${esc(t.title)}</p>` : '';
      return `<div class="mdlv-callout" data-kind="${t.kind}">${title}${body}</div>\n`;
    },
  };

  const deflistExtension = {
    name: 'deflist', level: 'block',
    tokenizer(src) {
      const m = /^(?:[^\s:#>\-*+|`][^\n]*\n(?::[ \t]+[^\n]*(?:\n|$))+\n?)+/.exec(src);
      if (!m) return undefined;
      const rows = m[0].split('\n').filter(Boolean).map((line) => {
        const d = /^:[ \t]+(.*)$/.exec(line);
        const tokens = [];
        this.lexer.inline(d ? d[1] : line, tokens);
        return { tag: d ? 'dd' : 'dt', tokens };
      });
      return { type: 'deflist', raw: m[0], rows };
    },
    renderer(t) {
      return '<dl>' + t.rows.map((r) => `<${r.tag}>${this.parser.parseInline(r.tokens)}</${r.tag}>`).join('') + '</dl>\n';
    },
  };

  // [[ページ#見出し|表示名]] と ![[画像|幅]]。同じフォルダ基準の相対パスとして扱う
  const wikilinkExtension = inline('wikilink', '[[', /^(!?)\[\[([^\[\]|\n]+)(?:\|([^\[\]\n]+))?\]\]/,
    (t) => {
      const [page, anchor] = t.target.split('#');
      const isImage = /\.(png|jpe?g|gif|svg|webp|avif|bmp)$/i.test(page);
      const hasExt = /\.[a-z0-9]{1,8}$/i.test(page);
      const path = page ? page.trim().split('/').map(encodeURIComponent).join('/') : '';
      let href = path && !hasExt ? path + '.md' : path;
      if (path && !href.startsWith('.') && !href.startsWith('/')) href = './' + href;
      if (anchor) href += '#' + encodeURIComponent(g.MDDialects.slug(anchor));
      if (t.embed && isImage) {
        const width = /^\d+$/.test(t.alias || '') ? ` width="${t.alias}"` : '';
        return `<img src="${esc(href)}" alt="${esc(page)}"${width}>`;
      }
      return `<a href="${esc(href)}">${esc(t.alias || t.target)}</a>`;
    },
    (m) => ({ embed: !!m[1], target: m[2].trim(), alias: m[3] && m[3].trim() }));

  const tagged = (name, start, re, tag) => inline(name, start, re,
    function (t) { return `<${tag}>${this.parser.parseInline(t.tokens)}</${tag}>`; },
    (m) => ({ inner: m[1] }));

  // コードブロック・インラインコードを避けて置換する
  const outsideCode = (src, fn) => src
    .split(/(^(?:```|~~~)[\s\S]*?^(?:```|~~~)[ \t]*$|`[^`\n]*`)/m)
    .map((part, i) => (i % 2 ? part : fn(part)))
    .join('');

  function splitFrontmatter(text) {
    const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(text);
    if (!m) return { body: text, meta: null };
    const meta = [];
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^([^\s#:\-][^:]*):(?:\s+(.*))?$/.exec(line);
      if (kv) meta.push([kv[1], (kv[2] || '').replace(/^["'](.*)["']$/, '$1')]);
      else if (meta.length && line.trim()) {
        const last = meta[meta.length - 1];
        const v = line.trim().replace(/^-\s+/, '');
        last[1] = last[1] ? last[1] + ', ' + v : v;
      }
    }
    // 「---」で挟まれただけの本文はフロントマター扱いしない
    return meta.length ? { body: text.slice(m[0].length), meta } : { body: text, meta: null };
  }

  const metaTable = (meta) => '<table class="mdlv-meta"><tbody>' +
    meta.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') +
    '</tbody></table>\n';

  function slug(s) {
    return String(s).trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '').replace(/ /g, '-');
  }

  // 設定に応じた Markdown → HTML（未サニタイズ）
  function toHtml(text, f) {
    const md = new marked.Marked({ gfm: !!f.gfm, breaks: !!f.breaks });
    const ext = [];
    if (f.math) ext.push(...mathExtensions);
    if (f.containers) ext.push(containerExtension);
    if (f.deflist) ext.push(deflistExtension);
    if (f.wikilink) ext.push(wikilinkExtension);
    if (f.highlight) ext.push(tagged('mark', '==', /^==(?!\s)([^\n]+?)(?<!\s)==/, 'mark'));
    if (f.supsub) {
      ext.push(tagged('sup', '^', /^\^(?!\s)([^\s^\[\]]+)\^/, 'sup'));
      ext.push(tagged('sub', '~', /^~(?![~\s])([^\s~]+)~(?!~)/, 'sub'));
    }
    if (f.emoji) {
      ext.push(inline('emoji', ':', /^:([a-z0-9_+\-]+):/, (t) => t.text, (m) => {
        const found = Object.prototype.hasOwnProperty.call(g.MD_EMOJI || {}, m[1]);
        return { text: found ? g.MD_EMOJI[m[1]] : m[0] };
      }));
    }
    if (ext.length) md.use({ extensions: ext });
    if (f.footnotes && g.markedFootnote) md.use(g.markedFootnote({ description: '脚注' }));

    let body = text;
    let head = '';
    if (f.frontmatter) {
      const fm = splitFrontmatter(text);
      body = fm.body;
      if (fm.meta) head = metaTable(fm.meta);
    }
    if (f.comments) body = outsideCode(body, (s) => s.replace(/%%[\s\S]*?%%/g, ''));
    return head + md.parse(body);
  }

  g.MDDialects = { toHtml, slug };
})(globalThis);
