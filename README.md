# Meet Scribe

A Chrome extension for Google Meet. It records the meeting tab (with your voice and everyone else's), lists who joined, and saves a transcript. Nothing is uploaded anywhere.

## What each file does
| File | What it does |
|---|---|
| `manifest.json` | 🪪 The ID card: tells Chrome the extension's name, what it may do and which files to use |
| `popup.html` | 🪟 The little window that opens when you click the icon |
| `popup.js` | 🔘 Makes the Start and Stop button work |
| `background.js` | 👋 The coordinator: starts, stops and saves your files |
| `content.js` | 👀 Reads names, captions and the mute button on the Meet page |
| `offscreen.html` | 🫥 An invisible page where the recorder runs |
| `offscreen.js` | 🎥 The recorder: video, your voice and everyone else's |
| `mic.html` | 🎤 The page that asks for microphone permission |
| `mic.js` | ✅ Asks Chrome for the microphone and tells you if it worked |
| `README.md` | 📖 This guide |

## Install
1. Click **Code > Download ZIP** above and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder (the one containing `manifest.json`).

## Use
1. Join a Google Meet. If it was already open when you installed, reload it.
2. Turn on captions (**CC**) and set the caption language to the language being spoken.
3. Click the Meet Scribe icon, then **Start recording**. The first time, allow the microphone.
4. Click the icon again and **Stop and save**.

Each recording gets its own number, date and time. Files are saved to `Downloads/MeetScribe/<number> - <date>/`, for example `recording 1 - 2026-12-31_15-45-10.webm` and `transcript 1 - 2026-12-31_15-45-10.txt`.

## Limits
- The transcript comes from Meet's captions, so it is only as accurate as they are, and empty if CC is off.
- It records the Meet tab (including screens shared in the call), not your whole desktop.
- Muting in Meet also mutes you in the recording. If Meet's mute button can't be read, your mic is left out and the popup says so.
- Opening the people panel once helps catch names of people who are not on screen.
- Google changes Meet's page from time to time, which can break name or caption detection.

Tell participants you are recording. In many places this is required by law.
