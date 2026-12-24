// 設定の既定値・読み込み・保存（panel / viewer / content で共用）
(function (g) {
  const FEATURES = [
    ['gfm', 'GFM（表・打ち消し線・自動リンク）'],
    ['breaks', '改行をそのまま反映'],
    ['alerts', 'アラート／コールアウト（> [!NOTE]）'],
    ['footnotes', '脚注（[^1]）'],
    ['emoji', '絵文字（:smile:）'],
    ['math', '数式（$…$ / $$…$$）'],
    ['mermaid', 'Mermaid 図'],
    ['frontmatter', 'フロントマターを表で表示'],
    ['wikilink', 'Wikiリンク（[[ページ]] / ![[画像]]）'],
    ['highlight', 'ハイライト（==文字==）'],
    ['comments', 'コメントを隠す（%% … %%）'],
    ['containers', '囲みブロック（:::note / :::message / :::details）'],
    ['deflist', '定義リスト（用語の次の行に : 説明）'],
    ['supsub', '上付き・下付き（^x^ / ~x~）'],
  ];
  const preset = (label, ...on) => ({
    label, features: Object.fromEntries(FEATURES.map(([k]) => [k, on.includes(k)])),
  });
  const GITHUB = ['gfm', 'alerts', 'footnotes', 'emoji', 'math', 'mermaid', 'frontmatter'];
  const PRESETS = {
    github: preset('GitHub（GFM）', ...GITHUB),
    commonmark: preset('CommonMark（素の Markdown）'),
    obsidian: preset('Obsidian', ...GITHUB, 'breaks', 'wikilink', 'highlight', 'comments'),
    zenn: preset('Zenn / Qiita', ...GITHUB, 'breaks', 'containers'),
    all: preset('すべて有効', ...FEATURES.map(([k]) => k)),
  };

  const DEFAULTS = {
    useViewer: false,
    theme: 'auto', // 'auto' またはテーマID
    lightTheme: 'github-light',
    darkTheme: 'github-dark',
    fontSize: 16,
    codeFontSize: 85, // 本文に対する %
    lineHeight: 1.6,
    width: 980, // px。0 は全幅
    fontFamily: 'sans',
    codeFont: 'system',
    wrapCode: false,
    mdLinkTarget: 'same', // 'same' | 'new'
    extLinkTarget: 'same',
    features: PRESETS.github.features,
  };

  function normalize(raw) {
    const s = Object.assign({}, DEFAULTS, raw || {});
    // v1.0 の mdTheme から移行
    if (raw && !raw.theme && (raw.mdTheme === 'light' || raw.mdTheme === 'dark')) {
      s.theme = raw.mdTheme === 'dark' ? 'github-dark' : 'github-light';
    }
    delete s.mdTheme;
    s.features = Object.assign({}, DEFAULTS.features, s.features);
    return s;
  }

  async function load() {
    const d = await chrome.storage.local.get('settings');
    return normalize(d.settings);
  }

  // 連続操作（スライダー等）で書き込みが追い越さないよう直列化する
  let queue = Promise.resolve();
  function update(patch) {
    queue = queue.then(async () => {
      const next = Object.assign(await load(), patch);
      await chrome.storage.local.set({ settings: next });
    }).catch((e) => console.error(e));
    return queue;
  }

  function onChange(fn) {
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && ch.settings) fn(normalize(ch.settings.newValue));
    });
  }

  function presetOf(features) {
    return Object.keys(PRESETS).find((id) =>
      FEATURES.every(([k]) => !!PRESETS[id].features[k] === !!features[k])) || 'custom';
  }

  g.MDSettings = { FEATURES, PRESETS, DEFAULTS, normalize, load, update, onChange, presetOf };
})(globalThis);
