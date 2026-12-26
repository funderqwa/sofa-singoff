# Sofa Sing-Off

A karaoke contest for the living room. The TV shows the song, phones are the microphones.

## Play it online

The game lives at https://funderqwa.github.io/sofa-singoff/ once GitHub Pages is on
(Settings, Pages, Deploy from a branch, `main`, `/docs`).

Phones only allow the microphone on a secure (https) address. The `docs` folder is plain files with no build step,
server or keys, so any static host works.

## Play

1. Open the address in a browser on the TV. A laptop on an HDMI cable is best.
2. Everyone scans the QR code, types a name and allows the microphone.
3. Press **Sync the sound** once, with the room quiet. The TV beeps and each phone measures the delay.
4. Pick a song and start. Hold the phone close, like a real mic.

Keep the TV volume moderate: phones ignore sound that is only as loud as the TV was during the intro.

## YouTube karaoke

Paste a link to a karaoke video on the TV or on any phone. It plays in YouTube's own player and the link is kept in the
TV's browser. The phones listen for the first 8 seconds to learn how loud the music is, so don't sing yet. The game can't know a
video's tune, so it scores steady, in-tune singing and how much of the song you sang. **Finish and score** ends early.
Some videos can't be played on other sites; the game says so when you add them.

## Your own songs

**Add my songs** takes songs in the UltraStar format: the `.txt` and its audio file, selected together.
They stay in that browser and are not uploaded.

## Scoring

Built-in and UltraStar songs: up to 9,000 for notes and 1,000 for finishing lines well. Gold notes count double. Octaves don't matter.

## How phones reach the TV

Phones connect directly to the TV's browser with WebRTC. The free public PeerJS server introduces them, so the TV
and phones need internet, and work best on the same Wi-Fi. To use your own PeerJS server, edit `docs/js/net.js`.
Voices are analysed on the phone; only pitch and loudness numbers are sent.

## Develop

    npm install
    npm start          # http://localhost:3000 (this computer only)
    npm test           # rules, songs, pitch detection
    npm run test:e2e   # a real TV page and phones with simulated voices (needs Playwright)
