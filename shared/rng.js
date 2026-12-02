// Seeded PRNG (mulberry32) so the sim and the AI never use Math.random().
// The server picks a seed at round start and sends it to both clients; the AI
// runs on the client only, but keeping it seeded keeps behavior reproducible.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}