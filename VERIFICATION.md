# OpenGame 0.10.0 verification

Chrome and WebKit opened Fog Fleet at 390 px and desktop widths. Browser tests checked 144 cells, seven illustrated vessels, invalid and confirmed placement, zoom, a private sonar sweep and firing against a bot. The Node suite checked 100 random deployment pairs, secrecy, duplicate shots, scan limits, sinking and victory. All 16 Rust tests and Clippy passed. The catalog now contains 48 games. The Windows debug builds are unsigned. Physical devices and the installer remain untested.

# OpenGame 0.9.0 verification

Four isolated sessions in Chrome and WebKit completed in-person Mafia with private role cards, synchronized night timer, pause, resume, expiry, a ballot and role reveal. The host-side tests cover moderator privileges, role filtering, excluded players, duplicate votes, ties, cancellation and stale ballots. Signal 100, Pulse Grid and Last Train finished six rounds with bots in Chrome. The Node suites, 16 Rust tests and Clippy passed. The unsigned Windows installer and physical phones remain untested.

# OpenGame 0.8.0 verification

Chrome opened all 45 games with bots. Chrome and WebKit exercised team chess moves, Super Ludo launch and fullscreen on a phone-sized viewport. All 16 Rust tests, Clippy and the Node game suites passed. The board tests cover checkmate, safe squares, captures, turbo, the third six and exact finish. Chrome and WebKit also completed all three Flipshift modes with bots during 0.7 development. The Windows debug builds are unsigned. Physical phones and the installer remain untested.

# OpenGame 0.6.0 verification

Chrome opened all 45 games with bots at 390 × 844 without page overflow or script errors. A separate check exercised Mahjong selection while sorting and Make 24 keypad editing. Chrome and WebKit passed fullscreen entry and exit, repeat prompting on refresh, windowed play, rejection and unsupported browser checks. The rules suite, 13 Rust tests and Clippy passed. The Windows debug builds are unsigned. The installer and physical phone layouts remain untested.

# OpenGame 0.5.0 verification

World Tour uses 22 cities across nine property groups. Chrome and WebKit opened every purchasable deed, checked its title and area, opened the activity graph and rolled on the phone-sized layout. Chrome also completed a 16-round match and replay before a visual correction to the dice. Both browsers were rechecked after that change. All 13 Rust tests passed. City scenes are original illustrations, with fictional prices and routes. Physical devices and the unsigned Windows installer remain untested.

# OpenGame 0.4.0 verification

Chrome on Windows completed a 16-round Harbor City match against a local bot, including auctions, settlement, final standings and replay. Playwright WebKit exercised startup, the activity graph, deed inspection, duration selection and rolling at a mobile viewport. The automated rules suite checked three consecutive doubles, Customs, rent, auctions, trades, counteroffers, even construction, mortgages, event deck privacy, debt and creditor settlement. All 13 Rust tests passed, including a six-seat simulation.

The Windows builds are unsigned debug builds. The installer, physical mobile devices and game balance over extended play have not been tested. Earlier results below describe earlier versions.

# OpenGame 0.3.0 verification

Chrome on Windows started all 45 games with bot seats, including a phone-sized host viewport. The property board, deed inspection and dice were exercised in the browser. Automated rules simulations covered all 43 additional games with bots through at least one result. The Rust tests include six-seat property play, bot actions, the Make 24 delay and the original rules. Separate property checks cover auctions, swaps, invalid offers, development, mortgages, redemption and bankruptcy. The final Sudoku change was tested at the rules layer.

The Windows debug executable and installer were built unsigned. Installation and physical device testing remain outstanding. Bot difficulty, complete browser playthroughs and parity with commercial games are unverified. The previous version’s browser results below refer to that build only.

# OpenGame 0.2.0 verification

Windows development run, 17 December 2026. Rust 1.95, Node 22.14 and npm 11.12.1. Windows Controlled Folder Access blocked build writes under OneDrive. The build and tests ran in the matching development copy at `C:\Users\Ansum\GitHub\openGame`.

| Check | Observed result |
| --- | --- |
| Build and rule checks | TypeScript, Vite and the local rules bundle built. Each of the 43 additions accepted an opening action. The catalog suite also checks selected private fields. Across the Rust tests and scripted JavaScript matches, each addition reached at least one end state. This includes timeouts, draws, folds, skips and the pool turn limits. |
| Rust | All 11 tests passed. Coverage includes original game rules, role and hand privacy, reconnect, switching, waiting seats, min/max table sizes, snapshot round trips, scripted outcomes, timers and full-power shots. Clippy passed with warnings denied for the default package. |
| Chrome on Windows | Four independent profiles on one computer completed Secret Word and Flipshift via loopback and private IPv4. Refresh, guest tab close and reopen, restored hand, replay, same lobby, seat identity and a separate bot game passed. |
| Library in Chrome and Playwright WebKit on Windows | All 43 additions opened and returned to the lobby. Checked desktop and phone-size layouts, a Tic Tac Toe win, a chess opening across two browser contexts, placement and shot replays in both pool games, and waiting seats. See the [per-game results](GAMES.md). Only Secret Word, Flipshift and Tic Tac Toe were played through to a result in a browser. |
| Windows host | Built an unsigned x64 Tauri debug executable and NSIS installer. The updated native window and installation were not exercised. WebView2 is required. |
| Physical networks | Browser tests used one machine. Its upstream connection stayed on. No Windows Firewall changes were made. Physical QR scanning, multi-device play, an offline hotspot and foreground or sleep behavior remain unverified. |
| Mobile and other hosts | The earlier Android setup lacked Java, the NDK and a connected phone. No APK or physical iPhone Safari tests were run. Native iOS and macOS are untested. |

The [README](README.md) includes build commands, a physical device checklist and a proposed standby design. Only the running host retains the current room.




