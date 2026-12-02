import os from 'node:os';

// Return the best LAN IPv4 address to advertise for joining from another device.
export function getLanIp() {
  const ifs = os.networkInterfaces();
  for (const name of Object.keys(ifs)) {
    for (const it of ifs[name] || []) {
      if (it.family === 'IPv4' && !it.internal) {
        // prefer common private ranges
        if (/^(192\.168|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(it.address)) return it.address;
      }
    }
  }
  // fall back to any non-internal IPv4
  for (const name of Object.keys(ifs)) {
    for (const it of ifs[name] || []) {
      if (it.family === 'IPv4' && !it.internal) return it.address;
    }
  }
  return '127.0.0.1';
}