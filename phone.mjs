// Fastest Phone Normalizer: one pass over the input bytes, no strings per line.
//
// Each line is read by the seven steps in the rules: an extension tail
// (x / ext / ext. / extension / #, then 1-6 digits) is dropped, noise
// (space, tab, - . / and brackets) is removed, one international prefix
// (+, 00 or 011) or the ten-digit North American reading is taken, the
// calling code is looked up in the table of 46 codes, one trunk 0 is
// dropped where the table has one, and the national number must have an
// allowed length and a legal first digit (0 only under +39, 2-9 under +1).
// Anything else is INVALID.
//
// The real work lives in this .mjs file, imported by a one-line main.ts:
// Node strips types from main.ts at every start, and keeping that file
// tiny keeps the start-up CPU down (the kit notes the same effect).
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Calling-code table, packed into one integer per code:
//   bits 3.. : bitmask of allowed national-number lengths (bit L set = L ok)
//   bit 2    : trunk prefix 0 is dropped after the code
//   bit 1    : national number may begin with 0 (Italy, +39)
//   bit 0    : national number must begin with 2-9 (North American plan, +1)
// Two-digit codes index T2 directly; the twelve three-digit codes are a
// switch below (no two-digit code is a prefix of a three-digit one, and
// +1 is handled on its own).
const T2 = new Int16Array(100);
T2[27] = T2[31] = T2[33] = T2[40] = T2[41] = T2[61] = T2[94] = 4100; // trunk, 9
T2[34] = T2[48] = T2[56] = 4096; // no trunk, 9
T2[30] = T2[52] = 8192; // no trunk, 10
T2[45] = T2[47] = T2[65] = 2048; // no trunk, 8
T2[32] = T2[51] = T2[66] = 6148; // trunk, 8 or 9
T2[44] = T2[81] = T2[84] = T2[92] = 12292; // trunk, 9 or 10
T2[20] = T2[60] = T2[64] = T2[82] = 14340; // trunk, 8, 9 or 10
T2[55] = T2[86] = 24580; // trunk, 10 or 11
T2[90] = T2[91] = 8196; // trunk, 10
T2[46] = 7172; // Sweden: trunk, 7, 8 or 9
T2[39] = 32258; // Italy: no trunk, 6-11, may begin with 0
T2[49] = 32260; // Germany: trunk, 6-11

// Byte classes: 1 digit, 2 noise, 3 plus, 4 letter or # (extension tail
// starts), 5 LF, 6 CR; 0 is anything else, which makes the line INVALID.
const CLS = new Uint8Array(128);
for (let b = 48; b <= 57; b++) CLS[b] = 1;
for (const ch of ' \t-./()') CLS[ch.charCodeAt(0)] = 2;
CLS[43] = 3;
for (let b = 65; b <= 90; b++) CLS[b] = CLS[b + 32] = 4;
CLS[35] = 4;
CLS[10] = 5;
CLS[13] = 6;

let inPath = process.argv[2];
let outPath = process.argv[3];
if (!inPath) {
  const name = readdirSync('/input')[0];
  inPath = '/input/' + name;
  outPath = '/output/' + name.slice(0, -3) + '.out';
}

const buf = readFileSync(inPath);
const n = buf.length;
let cap = n + 1024;
let out = Buffer.allocUnsafe(cap);
let o = 0;
const d = new Uint8Array(128); // digits of the current line, as values 0-9
let i = 0;

while (i < n) {
  if (o + 40 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2 + 1024);
    out.copy(bigger, 0, 0, o);
    out = bigger;
    cap = bigger.length;
  }
  let nd = 0;
  let plus = 0;
  let bad = 0;

  scan: while (i < n) {
    const b = buf[i];
    const c = b < 128 ? CLS[b] : 0;
    if (c === 1) {
      if (nd < 128) d[nd] = b - 48;
      nd++;
      i++;
    } else if (c === 2) {
      i++;
    } else if (c === 3) {
      if (plus || nd) {
        bad = 1;
        const j = buf.indexOf(10, i);
        i = j < 0 ? n : j + 1;
        break scan;
      }
      plus = 1;
      i++;
    } else if (c === 5) {
      i++;
      break scan;
    } else if (c === 6 && buf[i + 1] === 10) {
      i += 2;
      break scan;
    } else if (c === 4) {
      // Step 1: the tail from here must be exactly an extension.
      let ok = 1;
      if (b === 35) {
        i++; // '#'
      } else if ((b | 32) === 120) {
        i++; // 'x'
      } else if ((b | 32) === 101) {
        // 'e': only ext, ext. and extension are markers.
        if ((buf[i + 1] | 32) === 120 && (buf[i + 2] | 32) === 116) {
          i += 3;
          if (buf[i] === 46) {
            i++; // 'ext.'
          } else if ((buf[i] | 32) === 101) {
            // 'extension': the rest must be 'nsion'.
            if (
              (buf[i + 1] | 32) === 110 &&
              (buf[i + 2] | 32) === 115 &&
              (buf[i + 3] | 32) === 105 &&
              (buf[i + 4] | 32) === 111 &&
              (buf[i + 5] | 32) === 110
            ) {
              i += 6;
            } else {
              ok = 0;
            }
          }
        } else {
          ok = 0;
        }
      } else {
        ok = 0;
      }
      if (ok) {
        while (buf[i] === 32 || buf[i] === 9) i++;
        let extDigits = 0;
        while (buf[i] >= 48 && buf[i] <= 57) {
          extDigits++;
          i++;
        }
        if (extDigits < 1 || extDigits > 6) {
          ok = 0;
        } else {
          while (buf[i] === 32 || buf[i] === 9) i++;
          if (i < n && buf[i] !== 10 && !(buf[i] === 13 && buf[i + 1] === 10)) ok = 0;
        }
      }
      if (!ok) bad = 1;
      const j = buf.indexOf(10, i);
      i = j < 0 ? n : j + 1;
      break scan;
    } else {
      bad = 1;
      const j = buf.indexOf(10, i);
      i = j < 0 ? n : j + 1;
      break scan;
    }
  }

  // Steps 3-6: prefix, calling code, trunk, national number.
  let s = 0; // index in d where the calling code starts
  let codeLen = 0;
  let info = 0;
  if (!bad && nd > 0) {
    if (plus) {
      s = 0;
    } else if (d[0] === 0) {
      if (nd > 1 && d[1] === 0) s = 2; // 00
      else if (nd > 2 && d[1] === 1 && d[2] === 1) s = 3; // 011
      else bad = 1; // trunk 0 with no country named
    } else if (nd === 10 && d[0] >= 2) {
      // Ten digits, first 2-9, no prefix: North American national number.
      out[o++] = 43;
      out[o++] = 49;
      for (let k = 0; k < 10; k++) out[o++] = d[k] + 48;
      out[o++] = 10;
      continue;
    } else {
      s = 0;
    }
  } else {
    bad = 1;
  }

  if (!bad) {
    const rem = nd - s;
    if (rem < 2) {
      bad = 1;
    } else if (d[s] === 1) {
      codeLen = 1;
      info = 8193; // +1: no trunk, 10 digits, first 2-9
    } else {
      info = T2[d[s] * 10 + d[s + 1]];
      if (info) {
        codeLen = 2;
      } else if (rem >= 3) {
        switch (d[s] * 100 + d[s + 1] * 10 + d[s + 2]) {
          case 212:
          case 254:
          case 380:
          case 966:
            info = 4100; // trunk, 9
            codeLen = 3;
            break;
          case 234:
            info = 10244; // Nigeria: trunk, 8 or 10
            codeLen = 3;
            break;
          case 351:
          case 420:
            info = 4096; // no trunk, 9
            codeLen = 3;
            break;
          case 353:
            info = 7172; // Ireland: trunk, 7, 8 or 9
            codeLen = 3;
            break;
          case 852:
            info = 2048; // Hong Kong: no trunk, 8
            codeLen = 3;
            break;
          case 886:
          case 971:
          case 972:
            info = 6148; // trunk, 8 or 9
            codeLen = 3;
            break;
          default:
            bad = 1;
        }
      } else {
        bad = 1;
      }
    }
  }

  let nat = s + codeLen;
  if (!bad) {
    if (info & 4 && nat < nd && d[nat] === 0) nat++; // drop one trunk 0
    const nl = nd - nat;
    if (nl > 11 || !((info >> 3) & (1 << nl))) {
      bad = 1;
    } else {
      const first = d[nat];
      if ((first === 0 && !(info & 2)) || (info & 1 && first < 2)) bad = 1;
    }
  }

  if (bad) {
    out[o++] = 73; // I
    out[o++] = 78; // N
    out[o++] = 86; // V
    out[o++] = 65; // A
    out[o++] = 76; // L
    out[o++] = 73; // I
    out[o++] = 68; // D
    out[o++] = 10;
  } else {
    out[o++] = 43; // '+'
    for (let k = s; k < s + codeLen; k++) out[o++] = d[k] + 48;
    for (let k = nat; k < nd; k++) out[o++] = d[k] + 48;
    out[o++] = 10;
  }
}

writeFileSync(outPath, out.subarray(0, o));
