// Phones connect straight to the TV's browser (WebRTC). A free public PeerJS
// server only introduces them to each other; it never sees names or scores.
// To run your own introducer, put its details here:
// e.g. { host: 'my-server.example', port: 443, secure: true, path: '/' }
export const PEER_OPTIONS = globalThis.SOFA_PEER_OPTIONS || {};

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: they look like 1 and 0
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => LETTERS[n % LETTERS.length]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const peerId = (code) => `sofa-singoff-v1-${code}`;
export const makePeer = (id) => (id ? new Peer(id, { debug: 0, ...PEER_OPTIONS }) : new Peer({ debug: 0, ...PEER_OPTIONS }));
