// エディタ系アプリで定番の配色テーマ。CSS 変数に展開して適用する
(function (g) {
  const KEYS = ['bg', 'fg', 'muted', 'subtle', 'border', 'accent',
    'keyword', 'string', 'number', 'title', 'builtin', 'comment', 'tag',
    'red', 'green', 'yellow', 'purple'];
  // 各配色は KEYS の順
  const t = (label, dark, colors) => {
    const c = colors.split(' ').map((v) => '#' + v);
    return { label, dark, colors: Object.fromEntries(KEYS.map((k, i) => [k, c[i]])) };
  };
  const THEMES = {
    'github-light': t('GitHub Light', false, 'ffffff 1f2328 59636e f6f8fa d1d9e0 0969da cf222e 0a3069 0550ae 6639ba 953800 6e7781 116329 d1242f 1a7f37 9a6700 8250df'),
    'github-dark': t('GitHub Dark', true, '0d1117 f0f6fc 9198a1 151b23 3d444d 4493f8 ff7b72 a5d6ff 79c0ff d2a8ff ffa657 8b949e 7ee787 f85149 3fb950 d29922 ab7df8'),
    'github-dimmed': t('GitHub Dimmed', true, '212830 d1d7e0 9198a1 262c36 3d444d 478be6 f47067 96d0ff 6cb6ff dcbdfb f69d50 768390 8ddb8c e5534b 57ab5a c69026 986ee2'),
    'vscode-light': t('VS Code Light+', false, 'ffffff 1f1f1f 616161 f3f3f3 e5e5e5 005fb8 0000ff a31515 098658 795e26 267f99 008000 800000 e51400 388a34 bf8803 af00db'),
    'vscode-dark': t('VS Code Dark+', true, '1e1e1e d4d4d4 9d9d9d 2a2a2a 3c3c3c 4daafc 569cd6 ce9178 b5cea8 dcdcaa 4ec9b0 6a9955 569cd6 f48771 89d185 cca700 c586c0'),
    'one-light': t('One Light', false, 'fafafa 383a42 696c77 f0f0f1 dbdbdc 4078f2 a626a4 50a14f 986801 4078f2 c18401 a0a1a7 e45649 e45649 50a14f c18401 a626a4'),
    'one-dark': t('One Dark', true, '282c34 abb2bf 828997 21252b 3e4451 61afef c678dd 98c379 d19a66 61afef e5c07b 7f848e e06c75 e06c75 98c379 e5c07b c678dd'),
    'dracula': t('Dracula', true, '282a36 f8f8f2 a4abc9 343746 44475a 8be9fd ff79c6 f1fa8c bd93f9 50fa7b 8be9fd 6272a4 ff79c6 ff5555 50fa7b f1fa8c bd93f9'),
    'monokai': t('Monokai', true, '272822 f8f8f2 a59f85 32332b 49483e 66d9ef f92672 e6db74 ae81ff a6e22e 66d9ef 88846f f92672 f92672 a6e22e e6db74 ae81ff'),
    'solarized-light': t('Solarized Light', false, 'fdf6e3 586e75 839496 eee8d5 ddd6c1 268bd2 859900 2aa198 d33682 268bd2 b58900 93a1a1 268bd2 dc322f 859900 b58900 6c71c4'),
    'solarized-dark': t('Solarized Dark', true, '002b36 93a1a1 657b83 073642 0f4b59 268bd2 859900 2aa198 d33682 268bd2 b58900 586e75 268bd2 dc322f 859900 b58900 6c71c4'),
    'nord': t('Nord', true, '2e3440 d8dee9 9aa5b8 3b4252 4c566a 88c0d0 81a1c1 a3be8c b48ead 88c0d0 8fbcbb 7b88a1 81a1c1 bf616a a3be8c ebcb8b b48ead'),
    'tokyo-night': t('Tokyo Night', true, '1a1b26 c0caf5 9aa5ce 24283b 3b4261 7aa2f7 bb9af7 9ece6a ff9e64 7aa2f7 2ac3de 565f89 f7768e f7768e 9ece6a e0af68 bb9af7'),
    'catppuccin-latte': t('Catppuccin Latte', false, 'eff1f5 4c4f69 6c6f85 e6e9ef ccd0da 1e66f5 8839ef 40a02b fe640b 1e66f5 df8e1d 8c8fa1 179299 d20f39 40a02b df8e1d 8839ef'),
    'catppuccin-mocha': t('Catppuccin Mocha', true, '1e1e2e cdd6f4 a6adc8 313244 45475a 89b4fa cba6f7 a6e3a1 fab387 89b4fa f9e2af 7f849c 94e2d5 f38ba8 a6e3a1 f9e2af cba6f7'),
    'gruvbox-light': t('Gruvbox Light', false, 'fbf1c7 3c3836 7c6f64 f2e5bc d5c4a1 076678 9d0006 79740e 8f3f71 427b58 b57614 928374 427b58 9d0006 79740e b57614 8f3f71'),
    'gruvbox-dark': t('Gruvbox Dark', true, '282828 ebdbb2 a89984 32302f 504945 83a598 fb4934 b8bb26 d3869b 8ec07c fabd2f 928374 8ec07c fb4934 b8bb26 fabd2f d3869b'),
    'night-owl': t('Night Owl', true, '011627 d6deeb 8badc1 0b2942 1d3b53 82aaff c792ea ecc48d f78c6c 82aaff addb67 637777 7fdbca ef5350 addb67 ecc48d c792ea'),
    'ayu-light': t('Ayu Light', false, 'fcfcfc 5c6166 8a9199 f3f4f5 e1e3e5 399ee6 fa8d3e 86b300 a37acc f2ae49 55b4d4 787b80 55b4d4 e65050 6cbf43 f2ae49 a37acc'),
    'ayu-mirage': t('Ayu Mirage', true, '1f2430 cccac2 8a92a3 242936 3a4150 73d0ff ffad66 d5ff80 dfbfff ffd173 5ccfe6 6c7a8b 5ccfe6 f28779 87d96c ffd173 dfbfff'),
  };

  const FONTS = {
    sans: ['ゴシック体', '-apple-system, BlinkMacSystemFont, "Segoe UI", "Hiragino Sans", "Noto Sans JP", Meiryo, sans-serif'],
    serif: ['明朝体', '"Iowan Old Style", Georgia, "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif'],
    rounded: ['丸ゴシック体', 'ui-rounded, "Hiragino Maru Gothic ProN", "M PLUS Rounded 1c", sans-serif'],
    mono: ['等幅', 'ui-monospace, Menlo, Consolas, "Osaka-Mono", monospace'],
  };
  // 端末にインストール済みの場合に使われる（未インストールなら標準の等幅）
  const CODE_FONTS = {
    system: ['システム標準', 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'],
    jetbrains: ['JetBrains Mono', '"JetBrains Mono", ui-monospace, Menlo, monospace'],
    fira: ['Fira Code', '"Fira Code", ui-monospace, Menlo, monospace'],
    source: ['Source Code Pro', '"Source Code Pro", ui-monospace, Menlo, monospace'],
    cascadia: ['Cascadia Code', '"Cascadia Code", ui-monospace, Menlo, monospace'],
  };

  const prefersDark = () => matchMedia('(prefers-color-scheme: dark)').matches;

  // 設定から実際に使うテーマIDを決める
  function resolve(s) {
    if (THEMES[s.theme]) return s.theme;
    const id = prefersDark() ? s.darkTheme : s.lightTheme;
    return THEMES[id] ? id : (prefersDark() ? 'github-dark' : 'github-light');
  }

  function apply(s, el) {
    el = el || document.documentElement;
    const theme = THEMES[resolve(s)];
    const st = el.style;
    KEYS.forEach((k) => st.setProperty('--md-' + k, theme.colors[k]));
    el.dataset.theme = theme.dark ? 'dark' : 'light';
    st.setProperty('--md-font-size', s.fontSize + 'px');
    st.setProperty('--md-code-size', s.codeFontSize + '%');
    st.setProperty('--md-line-height', s.lineHeight);
    st.setProperty('--md-width', s.width ? s.width + 'px' : 'none');
    st.setProperty('--md-font', (FONTS[s.fontFamily] || FONTS.sans)[1]);
    st.setProperty('--md-code-font', (CODE_FONTS[s.codeFont] || CODE_FONTS.system)[1]);
    el.toggleAttribute('data-wrap', !!s.wrapCode);
    return theme;
  }

  g.MDThemes = { THEMES, FONTS, CODE_FONTS, resolve, apply };
})(globalThis);
