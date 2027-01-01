# Rules sources

The CommonJS files under gamenest/games and gamenest/public/js come from [GameNest](https://github.com/absswds/GameNest/tree/2b3502e30592a348dcc3735764a4bab578137bba), Apache 2.0. The package.json here only specifies CommonJS loading. LICENSE and NOTICE are retained. Chess.js carries its own BSD notice. Matter.js and the OpenCC table in the upstream NOTICE are absent.

## Runtime split

The host uses Rust for 32 of the 46 games. Impostor and Flipshift live in `src/word.rs` and `src/cards.rs`. The registry in `src/table/native/mod.rs` selects the other 30. Each module validates moves before mutation, chooses bot moves, and projects only the requesting seat's information. The serialized host snapshot contains private state and must never be sent to guests.

The native adaptations of Tic Tac Toe, Gomoku, Connect Four, Reversi, Checkers, Go, Old Maid, Number Bomb, Sudoku, Minesweeper and Snake Battle follow the corresponding GameNest modules under Apache 2.0. See [LICENSE](gamenest/LICENSE) and [NOTICE](gamenest/NOTICE). The Rust implementation changes the state representations, validation, player views and bot logic. Sudoku now generates a fresh puzzle in Rust and checks uniqueness with a bounded search before removing a clue.

The embedded QuickJS bundle contains the 12 GameNest modules listed in `scripts/rules.mjs` plus the local City and Team Chess adapters. QuickJS initializes lazily on a worker that needs one of these games. The browser never downloads this bundle. The build sets `OPENGAME_EMBEDDED` so esbuild can discard the old JavaScript reference paths and test bots.

## Verification

Run `npm run build` before Cargo so the web assets and fallback bundle exist. Run `cargo test --lib table::native` for native bot simulations, snapshot round trips, rejection and privacy checks. The Node tests still exercise the original JavaScript implementations as reference fixtures. Browser tests and Cargo tests use the actual host.
