// YouTube karaoke videos, played in YouTube's own player. Links are kept in this browser.

export function parseYouTube(text) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = u.searchParams.get('v') || /^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(u.pathname)?.[1];
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

// The playlist a link belongs to. "RD" lists are mixes YouTube makes up for one viewer.
export function parsePlaylist(text) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(text.trim()) ? text.trim() : `https://${text.trim()}`); } catch { return null; }
  if (!/^((www|m|music)\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(u.hostname)) return null;
  const id = u.searchParams.get('list') || '';
  return /^[\w-]{2,64}$/.test(id) ? id : null;
}

async function oembed(url) {
  try { return await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`); } catch { throw new Error("Couldn't reach YouTube. Check the internet connection."); }
}

export async function lookUp(text) {
  const id = parseYouTube(String(text).slice(0, 500));
  if (!id) throw new Error("That isn't a link to a YouTube video or playlist. Copy it from YouTube's Share button.");
  const res = await oembed(`https://www.youtube.com/watch?v=${id}`);
  if (res.status === 401 || res.status === 403) throw new Error("This video's owner doesn't let it play on other sites. Try another version of the song.");
  if (!res.ok) throw new Error("YouTube can't find that video. It may be private or deleted.");
  const { title } = await res.json();
  return { id: `yt-${id}`, yt: id, title: String(title || 'YouTube song').slice(0, 90), artist: 'YouTube', builtin: false };
}

let api;
function loadApi() {
  return (api ||= new Promise((ok, no) => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    const fail = () => { api = null; s.remove(); no(new Error("Couldn't load the YouTube player. Check the internet connection, or turn off ad blocking for this page.")); };
    s.onerror = fail;
    setTimeout(() => { if (!window.YT?.Player) fail(); }, 12000);
    document.head.append(s);
  }));
}

// Every playable song in a playlist. YouTube's own player lists the videos (200 at most), so no key is needed.
export async function lookUpPlaylist(list, progress = () => {}) {
  if (/^(RD|WL$|LL$|LM$)/.test(list)) throw new Error(/^RD/.test(list) ? "That's a mix YouTube makes for you, not a playlist it can share. Save the songs to a playlist first." : 'That list is private to your YouTube account. Put the songs in a public or unlisted playlist.');
  const res = await oembed(`https://www.youtube.com/playlist?list=${list}`);
  if (!res.ok) throw new Error("YouTube can't find that playlist. If it's private, change it to Unlisted or Public on YouTube.");
  const name = String((await res.json()).title || 'YouTube playlist').slice(0, 60);
  const ids = [...new Set(await listVideos(list))].filter((id) => /^[\w-]{11}$/.test(id));
  const found = [], from = { id: list, title: name };
  let next = 0, done = 0;
  progress(0, ids.length);
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < ids.length) {
      const i = next++;
      try { found[i] = { ...(await lookUp(`https://youtu.be/${ids[i]}`)), from }; } catch { /* deleted, private or not allowed here */ }
      progress(++done, ids.length);
    }
  }));
  const songs = found.filter(Boolean);
  if (!songs.length) throw new Error(`None of the videos in ${name} can be played on other sites.`);
  return { name, songs, skipped: ids.length - songs.length };
}
async function listVideos(list) {
  const YT = await loadApi(), box = document.createElement('div'), slot = document.createElement('div');
  box.className = 'offstage';
  box.append(slot);
  document.body.append(box);
  let p, poll;
  try {
    return await new Promise((ok, no) => {
      const blocked = () => no(new Error("YouTube doesn't let other sites open this playlist. Try another one, or add its songs one at a time."));
      const t0 = performance.now();
      p = new YT.Player(slot, { width: 320, height: 200, playerVars: { listType: 'playlist', list, origin: location.origin }, events: { onError: () => { if (!p.getPlaylist?.()?.length) blocked(); } } });
      poll = setInterval(() => {
        const ids = p.getPlaylist?.();
        if (ids?.length) ok([...ids]); else if (performance.now() - t0 > 15000) blocked();
      }, 100);
    });
  } finally {
    clearInterval(poll);
    try { p?.destroy(); } catch { /* never finished loading */ }
    box.remove();
  }
}

export async function openPlayer(box, id, { volume, ended, failed }) {
  const YT = await loadApi(), slot = document.createElement('div');
  box.replaceChildren(slot);
  return new Promise((ok) => {
    const p = new YT.Player(slot, {
      videoId: id, width: '100%', height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => { p.setVolume(volume); p.playVideo(); ok(p); },
        onStateChange: (e) => { if (e.data === 0) ended(); },
        onError: (e) => {
          failed([101, 150].includes(e.data) ? "This video's owner doesn't let it play on other sites. Try another version of the song."
            : e.data === 100 ? 'This video is private or deleted.' : `YouTube couldn't play this video (error ${e.data}).`);
          ok(p);
        },
      },
    });
  });
}
