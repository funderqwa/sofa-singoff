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

The bars show one line of the song at a time and fill in your colour as you hit the notes. Gold ones count double.
Your voice comes softly out of the TV; set it with the **Voices** slider (0 turns it off). Afterwards, **Hear it back**
replays the performance until the next song.

Plug the computer in with HDMI, or open the game in the TV's own browser. Casting or screen mirroring puts the TV seconds behind;
**Sync the sound** detects that. On slow computers the background gets simpler so the bars keep up.

If the TV starts to howl or echo, turn **Voices** down and keep phones away from its speakers.
Keep the TV volume moderate: phones ignore sound that is only as loud as the TV was during the intro.

## YouTube karaoke

Paste a link to a karaoke video on the TV or on any phone. It plays in YouTube's own player and the link is kept in the
TV's browser. The phones listen for the first 8 seconds to learn how loud the music is, so don't sing yet. The game can't know a
video's tune, so it scores steady, in-tune singing and how much of the song you sang. **Finish and score** ends early.

A link to a whole **playlist** adds all its songs at once (YouTube shows other sites the first 200). It must be public or unlisted.
YouTube blocks some playlists from opening on other sites, and mixes can't be added.
Some videos can't be played on other sites; the game says so when you add them.
YouTube may show ads first. The game waits, and scoring starts with the song.

## Your own songs

**Add my songs** takes songs in the UltraStar format: the `.txt` and its audio file, selected together.
They stay in that browser and are not uploaded.

- **Music video:** select the video file (`.mp4`, `.webm`) as well and it plays behind the bars. Without one, the game draws a scene.
- **YouTube video:** a `.txt` with a YouTube link (`#VIDEO:v=...` or `#VIDEOURL:...`) needs no audio file. The bars and lyrics go
  below the video, because YouTube doesn't allow anything on top of its player.
- **Lyrics early or late?** Press the left or right arrow key during the song. The game remembers it.

## Scoring

Built-in and UltraStar songs: up to 9,000 for notes and 1,000 for finishing lines well. Gold notes count double. Octaves don't matter.

## How phones reach the TV

Phones connect directly to the TV's browser with WebRTC. The free public PeerJS server introduces them, so the TV
and phones need internet, and work best on the same Wi-Fi. To use your own PeerJS server, edit `docs/js/net.js`.
There is no relay server, so guest networks, mobile data and VPNs can stop a phone from joining. The phone and the TV both say so.
Pitch is worked out on the phone. While a song plays, the singing itself also goes to the TV's browser so everyone can hear it.
The replay is kept in that page's memory only and is dropped at the next song. Nothing is stored online.

## Develop

    npm install
    npm start          # http://localhost:3000 (this computer only)
    npm run stamp      # after changing scripts or styles: stops browsers mixing old and new files
    npm test           # rules, songs, pitch detection
    npm run test:e2e   # a real TV page and phones with simulated voices (needs Playwright)
