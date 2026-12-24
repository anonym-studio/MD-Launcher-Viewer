// 表示設定フォーム（ビューアの設定パネルと拡張の設定タブで共用）
(function (g) {
  function h(tag, props, ...kids) {
    const e = Object.assign(document.createElement(tag), props || {});
    e.append(...kids);
    return e;
  }

  function build(container, initial) {
    let s = initial;
    const syncers = [];
    const set = (patch) => {
      s = Object.assign({}, s, patch);
      sync(s);
      MDSettings.update(patch);
    };
    const section = (title, ...kids) => h('section', { className: 'mds-section' }, h('h3', { textContent: title }), ...kids);
    const row = (label, control) => h('label', { className: 'mds-row' }, h('span', { textContent: label }), control);

    const select = (key, label, options) => {
      const sel = h('select', { name: key });
      options.forEach(([v, t]) => sel.add(new Option(t, v)));
      sel.addEventListener('change', () => set({ [key]: sel.value }));
      syncers.push(() => { sel.value = s[key]; });
      return row(label, sel);
    };
    const range = (key, label, min, max, step, format) => {
      const input = h('input', { type: 'range', name: key, min, max, step });
      const out = h('output');
      input.addEventListener('input', () => set({ [key]: Number(input.value) }));
      syncers.push(() => { input.value = s[key]; out.textContent = format(s[key]); });
      return row(label, h('span', { className: 'mds-range' }, input, out));
    };
    const check = (name, label, get, put) => {
      const input = h('input', { type: 'checkbox', name });
      input.addEventListener('change', () => put(input.checked));
      syncers.push(() => { input.checked = get(); });
      return h('label', { className: 'mds-check' }, input, h('span', { textContent: label }));
    };

    // ---------- テーマ ----------
    const card = (value, label, ids) => {
      const swatch = h('span', { className: 'mds-swatch' });
      ids.forEach((id) => {
        const c = MDThemes.THEMES[id].colors;
        const chip = h('span', { className: 'mds-chip' }, h('b', { textContent: 'Aa' }));
        chip.style.background = c.bg;
        chip.style.color = c.fg;
        [c.accent, c.keyword, c.string].forEach((color) => {
          const dot = h('i');
          dot.style.background = color;
          chip.append(dot);
        });
        swatch.append(chip);
      });
      const btn = h('button', { type: 'button', className: 'mds-card' }, swatch, h('span', { textContent: label }));
      btn.dataset.theme = value;
      btn.addEventListener('click', () => set({ theme: value }));
      syncers.push(() => {
        btn.setAttribute('aria-pressed', String(s.theme === value));
      });
      return btn;
    };
    const ids = Object.keys(MDThemes.THEMES);
    const group = (dark) => h('div', { className: 'mds-grid' },
      ...ids.filter((id) => MDThemes.THEMES[id].dark === dark).map((id) => card(id, MDThemes.THEMES[id].label, [id])));
    const themeOptions = (dark) => ids.filter((id) => MDThemes.THEMES[id].dark === dark)
      .map((id) => [id, MDThemes.THEMES[id].label]);

    const theme = section('テーマ',
      h('div', { className: 'mds-grid' }, card('auto', 'システムに従う', ['github-light', 'github-dark'])),
      select('lightTheme', 'ライト時のテーマ', themeOptions(false)),
      select('darkTheme', 'ダーク時のテーマ', themeOptions(true)),
      h('h4', { textContent: 'ライト' }), group(false),
      h('h4', { textContent: 'ダーク' }), group(true),
    );

    // ---------- 文字とレイアウト ----------
    const fontOptions = (map) => Object.entries(map).map(([k, v]) => [k, v[0]]);
    const width = h('select', { name: 'width' });
    [[720, '狭い'], [980, '標準'], [1280, '広い'], [0, '全幅']].forEach(([v, t]) => width.add(new Option(t, v)));
    width.addEventListener('change', () => set({ width: Number(width.value) }));
    syncers.push(() => { width.value = String(s.width); });
    const type = section('文字とレイアウト',
      range('fontSize', '文字サイズ', 12, 28, 1, (v) => v + 'px'),
      range('codeFontSize', 'コードの文字サイズ', 70, 110, 5, (v) => v + '%'),
      range('lineHeight', '行間', 1.3, 2.2, 0.1, (v) => Number(v).toFixed(1)),
      select('fontFamily', '本文フォント', fontOptions(MDThemes.FONTS)),
      select('codeFont', 'コードフォント', fontOptions(MDThemes.CODE_FONTS)),
      row('本文の幅', width),
      check('wrapCode', '長いコードを折り返す', () => s.wrapCode, (v) => set({ wrapCode: v })),
    );

    // ---------- リンク ----------
    const targets = [['same', '同じタブで開く'], ['new', '別タブで開く']];
    const links = section('リンクの開き方',
      select('mdLinkTarget', 'Markdown へのリンク', targets),
      select('extLinkTarget', 'その他のリンク', targets),
      h('p', { className: 'mds-note', textContent: 'ページ内リンク（#見出し）は常に同じタブで移動します。' }),
    );

    // ---------- 方言 ----------
    const presetSel = h('select', { name: 'preset' });
    Object.entries(MDSettings.PRESETS).forEach(([id, p]) => presetSel.add(new Option(p.label, id)));
    const custom = new Option('カスタム', 'custom');
    custom.disabled = true;
    presetSel.add(custom);
    presetSel.addEventListener('change', () => {
      set({ features: Object.assign({}, MDSettings.PRESETS[presetSel.value].features) });
    });
    syncers.push(() => { presetSel.value = MDSettings.presetOf(s.features); });
    const dialect = section('Markdown 方言',
      row('プリセット', presetSel),
      h('details', {}, h('summary', { textContent: '記法を個別に切り替える' }),
        ...MDSettings.FEATURES.map(([key, label]) => check('feature-' + key, label,
          () => !!s.features[key],
          (v) => set({ features: Object.assign({}, s.features, { [key]: v }) })))),
    );

    const reset = h('button', { type: 'button', className: 'mds-reset', textContent: '表示設定を初期値に戻す' });
    reset.addEventListener('click', () => {
      const d = Object.assign({}, MDSettings.DEFAULTS, { useViewer: s.useViewer });
      set(d);
    });

    container.replaceChildren(theme, type, links, dialect, reset);
    function sync(next) {
      s = next;
      syncers.forEach((fn) => fn());
    }
    sync(s);
    return { sync };
  }

  g.MDSettingsUI = { build };
})(globalThis);
