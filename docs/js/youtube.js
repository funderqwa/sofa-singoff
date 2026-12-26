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

export async function lookUp(text) {
  const id = parseYouTube(String(text).slice(0, 500));
  if (!id) throw new Error("That isn't a link to a YouTube video. Copy it from YouTube's Share button.");
  let res;
  try { res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`); } catch { throw new Error("Couldn't reach YouTube. Check the internet connection."); }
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
