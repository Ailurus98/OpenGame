# Rules sources

The CommonJS files under gamenest/games and gamenest/public/js come from [GameNest](https://github.com/absswds/GameNest/tree/2b3502e30592a348dcc3735764a4bab578137bba), Apache 2.0. The package.json here only specifies CommonJS loading. LICENSE and NOTICE are retained. Chess.js carries its own BSD notice. Matter.js and the OpenCC table in the upstream NOTICE are absent.

scripts/rules.mjs bundles only the local rule modules for QuickJS inside the host. The browser never receives the bundle. engine.cjs adapts turn and privacy conventions. original.cjs implements additional OpenGame rules. The lobby, game renderers, icons and visual design are original.

Sudoku uses 48 locally generated unique-solution boards at build time to bound stack and CPU usage on the host.
