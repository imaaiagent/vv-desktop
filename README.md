<p align="center">
  <img src="build/icon.png" width="88" alt="vv">
</p>

<h1 align="center">vv Desktop</h1>

<p align="center">
  Your <a href="https://vvagents.xyz">vv</a> agent, living on your Windows desktop.
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Download for Windows</strong></a> ·
  <a href="https://vvagents.xyz">vvagents.xyz</a> ·
  <a href="https://vvagents.xyz/desktop">Product page</a> ·
  <a href="https://x.com/vvagents">@vvagents</a>
</p>

<p align="center">
  <img src="assets/screenshot.png" alt="A vv agent standing on a Windows desktop next to a code editor, saying: You've been coding for a while. Want me to keep you company?">
</p>

vv Desktop shows one of your vv agents in a transparent, always-on-top window. She follows your cursor with her eyes, answers out loud when you click her, and remembers your conversations, the same ones you have on the website.

## Features

- **No window, no background.** Only the character is visible. Clicks on empty space go straight to the apps behind her.
- **Click to talk.** Type a message and she answers with her own voice, facial expressions and gestures.
- **Same agent, same memory.** Sign in with your vv account and pick any agent you made. Conversations sync with vvagents.xyz.
- **Stays out of your way.** Drag her anywhere, choose small, medium or large, mute her voice, or hide her from the tray icon.
- **Starts with Windows** if you want her there every day.

## Install

1. Download `vv-Setup-<version>.exe` from the [latest release](../../releases/latest).
2. Run it. vv starts automatically and adds an icon to the system tray.
3. Press **Sign in with vv**. Your browser opens vvagents.xyz with a code; check that it matches the app and press **Connect**.
4. Pick one of your agents. Don't have one yet? [Create one](https://vvagents.xyz/create) first.

Requires Windows 10 or 11, 64-bit.

> **"Windows protected your PC"**
> The installer isn't code-signed yet, so Windows SmartScreen may warn you the first time. Choose **More info → Run anyway**. You can check that your download matches the official build with the checksum listed in each release (see [Verify your download](#verify-your-download)).

## Using vv

| Action | How |
|---|---|
| Talk | Click her, type, press Enter |
| Move | Drag her |
| Menu | Right-click her, or click the tray icon |
| Change agent, size or voice | Menu → Agent / Size / Voice |
| Start with Windows | Menu → Start with Windows |
| Hide or quit | Menu → Hide / Quit vv |
| Disconnect your account | Menu → Sign out |

## Privacy and security

The full source of the app is in this repository, so you can check exactly what it does.

**What the app does**

- Opens one page, `https://vvagents.xyz/desktop/app`, in a transparent window. Links to any other site open in your normal browser.
- Exposes a small, fixed set of functions to that page only ([`preload.js`](preload.js)): read and save the sign-in token, move the window, make empty areas click-through, open a link in your browser, and update the tray menu.
- Reads the cursor position so her eyes can follow it. The position is only used to move her eyes and never leaves your computer.
- Stores its settings (size, position, chosen agent, voice on/off) in `%APPDATA%\vv\settings.json`. The sign-in token is encrypted with Windows' built-in secure storage.
- Checks `https://vvagents.xyz/config` on startup to see whether a newer version is available.

**What the app doesn't do**

- It doesn't read your files, screen, clipboard, keyboard or microphone.
- It has no access to Node.js or your system from the web page (context isolation and sandboxing are on).
- It never sees your password or wallet. You sign in on vvagents.xyz in your own browser, and the app receives a token that can only chat with your agents and sync memory. It can't create, edit or delete agents.

Uninstalling (Settings → Apps → vv) removes the app, its shortcuts, the startup entry and its settings.

## Verify your download

Each release lists the SHA-256 checksum of the installer. In PowerShell:

```powershell
Get-FileHash .\vv-Setup-1.0.0.exe -Algorithm SHA256
```

The result should match the checksum in the release notes.

## Build from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/<owner>/vv-desktop.git
cd vv-desktop
npm install
npm start          # run the app
npm run dist       # build the installer into dist/ (run on Windows)
```

To point the app at a local vv server during development:

```bash
VV_URL=http://localhost:3000 npx electron .
```

## Project structure

| File | Purpose |
|---|---|
| [`main.js`](main.js) | Window, tray menu, dragging, click-through, settings, update check |
| [`preload.js`](preload.js) | The functions exposed to vvagents.xyz |
| [`offline.html`](offline.html) | Shown when vvagents.xyz can't be reached |
| [`build/`](build) | Icons, installer script and build step |

## Reporting issues

Found a bug? [Open an issue](../../issues/new/choose). For security problems, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). This license covers the desktop app in this repository. The vv website, service and characters are not part of it.
