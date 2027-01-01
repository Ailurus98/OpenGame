# OpenGame

A game room for up to 12 people. Browse [46 games and variants](GAMES.md), including solo puzzles, card tables, party games and board games. One person hosts and plays. Friends can join by online code or use a QR invite on the same Wi-Fi. Local play works offline.

## Join by code

1. The host opens OpenGame and selects **Host online**. In the Windows online bundle, extract the ZIP and run **Launch Web.cmd**. Keep the terminal and host tab open.
2. Share the eight-character code with friends. Tap the code to copy it. Keep the private host URL to yourself.
3. Friends select **Join by code** in their own OpenGame lobby. Anyone without the app can open **OpenGame-Join.html** in a WebRTC browser such as Chrome. The host can download this file from the online dialog and share it. Open the saved file in a browser that allows scripts, outside any attachment preview.
4. Enter the code and a name, then select **Join room**. No IP address, port or matching Wi-Fi is needed. Once everyone is seated, the host selects **Start game**.

Refresh in the same browser to resume a seat. Use **Leave room** to return to your own lobby. Disconnected seats stay reserved until the host removes them. To end online access, tap the code in the host lobby and choose **Stop online play**. LAN guests can keep playing.

### How online play connects

The host and each guest contact [PeerJS Cloud](https://peerjs.com/server/cloud) for signalling and Google STUN for network discovery. The first five characters locate the host. The host checks the full code over WebRTC before connecting the guest to a separate local game session. The host still runs the rules and sees the full game. Share codes with trusted friends. Direct peers can learn each other's IP addresses.

If a room cannot be found, check that **Host online** shows an eight-character code. The five-character Wi-Fi code only works through a local invite. If a network blocks peer connections, try mobile data or a different Wi-Fi network. [PeerJS discontinued its public TURN relay](https://github.com/orgs/peers/discussions/1172). For a host with a TURN service, set `OPENGAME_TURN_URL` (a `turn:` or `turns:` URL), `OPENGAME_TURN_USERNAME` and `OPENGAME_TURN_PASSWORD` in the host process environment before launch. The host browser automatically considers that relay alongside direct routes. These credentials go only to the private host seat. The guest file contains no relay credentials.

## Play

**Fog Fleet** uses a 12 × 12 chart. Place seven ships privately or shuffle them. Each sonar sweep scans nine squares and spends one turn. Switch between Radar and My fleet, or zoom in before firing.

**Mafia** needs 4–12 people. Everyone uses a phone, including the host. With five or more people, the host can moderate and see the role list. Otherwise the host plays with a private role. Handle the night and debate in person, then open voting. The host can mark players out and rerun a tied vote. Only totals appear on the clients. As with other private games, use a host you trust.

**Trials** contains three original games for 2–12 seats. Search for Signal 100, Pulse Grid or Last Train. All support bots.

Mobile devices open directly into the game or join screen. Desktop browsers ask whether to enter fullscreen. Use the expand icon in the header to switch during play.

Run **Launch Web.cmd** on Windows if you have the portable build. To build from source, use Node 22.14+, npm, current stable Rust with a C compiler and a platform linker in a writable development directory. Windows needs Visual Studio C++ build tools and a Windows SDK. Installation and initial compilation require network access.

```sh
npm ci
npm run dev
```

Use `npm.cmd` in PowerShell if scripts are restricted. The command builds the interface, embeds it into Rust, starts Axum on port 8787 and opens a private host tab. Keep the terminal open. Ctrl+C ends the room. Set `$env:PORT="0"` in PowerShell first for a free port. After building, run `target/debug/opengame.exe --open` on Windows or `./target/debug/opengame --open` on Unix for offline startup. Rebuild after edits.

### Play offline

1. Connect to Wi-Fi or enable a reachable hotspot before launch. Keep the host awake and in front.
2. Use the pencil to set your name. Search by title or select a category. **Fits room** shows games that accommodate everyone. Choose a game. **Invite** enlarges the QR and offers a copyable LAN link. Choose the host's Wi-Fi or hotspot address if several adapters appear. Keep the private terminal URL and host browser address to yourself.
3. Scan the QR or open the link to take a guest seat automatically. Use the pencil to rename yourself. **Save QR image** downloads a PNG. The invite only works while that game is selected and seats are open in the lobby. Already connected guests follow game changes. If they open the numeric LAN address and port directly, they can enter the five-character code. Use separate devices or browser profiles. Two tabs in a profile share one seat.
4. Select **Start game**. Choose **Add bot** in any game except in-person Mafia to fill a free seat. Repeat up to the table limit. Search for World Tour, Mumbai, Harbor City or Monopoly and select Monopoly-style. Add up to five bots. Choose a match length in the center of the board before rolling. Inspect any space to see its price, ownership and actions. The Activity tab shows net worth and recent transactions. Bots use local strategies and scripted party actions. Return to **Lobby** to change games or remove missing players. Humans keep their seats and names. Switching games removes bots. If the table is smaller than the group, the first seats play while the others wait privately in the same room. **Play again** deals a fresh round.
5. Use Tab and Enter or Space to select controls. Some actions, including drawing, need touch or a mouse. System reduced motion is respected. Sound and theme are local preferences.

### Local connection help

Use trusted networks. HTTP and WebSockets are unencrypted. A person intercepting LAN traffic could see tokens and private information. The host has the complete state.

- Check Wi-Fi, port and adapter. VPNs and virtual adapters can put the wrong address first. A private IPv4 interface is required for invites. Restarting after a network change creates a new room.
- Check whether the firewall allows inbound TCP for OpenGame on trusted private networks. Avoid granting public network access. If guest Wi-Fi or a hotspot isolates devices, try another router or a personal hotspot with device-to-device access.
- Refresh or reopen the same invite in the same browser profile with storage enabled. Rejoining replaces the old tab. A disconnect reserves the seat. If storage was cleared or the origin changed, the host can end the round and remove the missing seat before the guest rejoins. Closing the host process loses the room.

## Games and scoring

See [the catalog](GAMES.md) for player counts, brief rules, GameNest equivalents and the extent of testing for each game. The two original games have the following scoring rules.

**Impostor (Secret Word)** · 4–12 humans. Exactly one random impostor gets no word. Everyone else sees the same random entry from `src/words.txt`. Reveal privately, hide the card and confirm. Starting with the host, give one clue aloud in seat order and press **Clue given**. Everyone votes once for another player. Participation is public. Totals appear only at the end. If the impostor alone has the most votes the group wins. Any other outcome, including a tie for first, gives the impostor the win. Score one win for the winning side. The MVP shows each round's result without accumulating a scoreboard.

**Flipshift** · 2–12 seats. Select Classic, Eclipse or Overdrive in the lobby. Seven cards per player. Match color or symbol. You may draw once and play the new card or keep it. Call Last before playing down to one card. A rival can catch a missed call for two cards until the next move. Classic has Skip, Reverse, +2 and wild +3. Eclipse flips every card between day and night. Overdrive adds escalating stacks, shields, color sweeps and elimination at 18 cards. Empty your hand or be the last player standing.

## Build and test

```sh
npm test
npm run test:e2e
npm run test:online
npm run test:library
node tests/bot-ui.mjs
node tests/harbor.mjs --match
npx playwright install webkit
npm run test:webkit
node tests/library.mjs --webkit
cargo clippy --all-targets -- -D warnings
```

Run in order after npm ci. The browser suite needs a private IPv4 interface and Chrome by default. Set BROWSER_CHANNEL to msedge for Edge. The WebKit test uses the preceding debug server build. Four independent profiles join, refresh during Secret Word, close and reopen a guest tab during Flipshift, verify both results, switch games and play a separate bot round. It rejects external page resources. The library suite opens the other 44 tables and checks selected interactions, including a Tic Tac Toe win. See [verification details](VERIFICATION.md). Screenshots are in `test-results/`.

The online suite runs two independent apps, then repeats with the portable guest page. It uses real WebRTC with simulated signalling and no external servers. To check live signalling after building, run `node tests/online.mjs --live` or `node tests/online.mjs --live --guest`. Testing from two physical networks is a separate check.

### Tauri 2 desktop

Install [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) including WebView2 on Windows. The npm install hook generates native icons from `web/logo.svg`. To regenerate run `npm run tauri -- icon web/logo.svg`.

```sh
npm run tauri -- dev
npm run tauri -- build --debug --bundles nsis --ci
npm run tauri -- build --bundles nsis
```

The last two commands build Windows installers under target/debug/bundle/nsis and target/release/bundle/nsis. Install the WebView runtime before going offline. The native host WebView connects over loopback on an ephemeral port. The same server handles guest browsers.

### Android packaging

Install Android Studio with JDK 21, SDK platforms 35 and 36, platform tools, build tools, command-line tools, CMake and a side-by-side NDK. Install LLVM with libclang for QuickJS binding generation. With standard Windows paths and a USB-authorized ARM64 phone, run in PowerShell from the repository root.

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME = (Get-ChildItem "$env:ANDROID_HOME\ndk" -Directory | Sort-Object Name -Descending | Select-Object -First 1).FullName
$env:LIBCLANG_PATH = "C:\Program Files\LLVM\bin"
$env:BINDGEN_EXTRA_CLANG_ARGS_aarch64_linux_android = "--sysroot=$env:NDK_HOME/toolchains/llvm/prebuilt/windows-x86_64/sysroot --target=aarch64-linux-android24"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
npm.cmd ci
npm.cmd run android:init
npm.cmd run tauri -- android build --debug --apk --target aarch64
adb devices
$apk = Get-ChildItem src-tauri/gen/android/app/build/outputs/apk -Recurse -Filter '*debug*.apk' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
adb install -r $apk.FullName
```

For debug development use `npm run tauri -- android dev`. For the offline check use the packaged APK.

### Android release

Use the same setup through `npm.cmd run android:init` above. From the repository root, build a release APK and sign it with the original Android release key. Keep the keystore outside the repository. The signer prompts for its password unless `OPENGAME_STORE_PASSWORD` is set in the current process.

```powershell
npm.cmd run tauri -- android build --apk --target aarch64 --ci
if ($LASTEXITCODE) { throw "Android build failed" }
$apks = @(Get-ChildItem src-tauri/gen/android/app/build/outputs/apk -Recurse -Filter '*release-unsigned.apk')
if ($apks.Count -ne 1) { throw "Expected one unsigned release APK" }
.\scripts\sign-android.ps1 -Apk $apks[0].FullName -Keystore $env:OPENGAME_KEYSTORE -KeyAlias opengame
```

Set `OPENGAME_KEYSTORE` to the path of the PKCS12 file before signing. The script checks the app ID, version and ABI, rejects debuggable builds, aligns and signs the APK, verifies the result, and prints its SHA-256 digest. Publish the verified `build/OpenGame-<version>-arm64-v8a.apk` with the release. Preserve the same signing key and increase the Android version code for updates.

Run `npm run android:init` after regenerating the project. The script initializes Tauri, enables loopback HTTP, sets network permissions and keeps the foreground activity awake. It requests local network access when both OS and target reach API 37. See [Android local network permissions](https://developer.android.com/privacy-and-security/local-network-permission). There is no background service. Backgrounding the host may interrupt the room.

**Device checklist** — turn off mobile data and disconnect upstream internet. Launch Android on Wi-Fi, grant any required LAN access and check the QR address. Join with iPhone Safari, a Windows browser and a third guest. Complete Secret Word, switch to Flipshift, close and reopen one guest tab, and play to a winner. Lock a guest and check recovery. Separately background the host and record suspension or room loss. Repeat on a hotspot. Apple describes Safari's local network behavior in [TN3179](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy). Native iOS permissions and macOS packaging remain future work.

## Protocol and recovery

- `src/lib.rs` owns one room. The rules and bots for 32 games run in Rust, including 30 in [the native table registry](src/table/native/mod.rs). `src/table.rs` checks seats, manages timers and routes the remaining 14 games to the embedded QuickJS bundle in `target/rules.js`. See [rules sources](rules/README.md) for the split and test commands. Players receive their own views over the same protocol. Node is only needed for development and builds. `src/server.rs` serves bundled files and distributes views using a Tokio watch channel.
- Open `/ws` from the numeric HTTP origin. Send `{room,game}` for automatic seating, `{room,name}` or `{room,token}` for a reconnect. The response contains only the caller's token, invite options and a versioned view with increasing seq, public seats, caller index and filtered round. Commands use a type tag. Invalid moves leave game state unchanged. A wrong Sudoku guess costs a life. Clients replace the view on each update and may skip intermediate sequence numbers.
- The full serializable v2 Snapshot includes tokens, hands, deck, roles and votes. Live connection IDs are skipped. The host holds it in memory. There is no public snapshot endpoint or automatic failover.
- A future paired native standby would accept encrypted authenticated snapshots privately and acknowledge durable writes by version and sequence. After stopping the previous host, resume the latest confirmed compatible snapshot, mark seats offline and increment the sequence. If the failed device was the hotspot, join another network first. Display a replacement QR. Browser storage is origin-bound, so provide secure transfer or host-approved seat reclaim and rotate tokens. The public code cannot prove seat ownership. Unconfirmed actions may be lost.

## Credits

Original OpenGame code and procedural art are MIT licensed. The additional games use [GameNest rules](rules/README.md) under Apache 2.0 alongside new OpenGame implementations. The imported chess.js code has a BSD notice. See the [bundled notices](public/GameNest.txt) and [upstream license](rules/gamenest/LICENSE). The DM Sans font and QR encoder licenses are in `public/`. All chips are for play only.
