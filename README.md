# Aica Phone Normalizer

[![make.fun](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) [![rank](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/yudi04cod/aica-phone-normalizer/rank.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984) [![reward](https://make.fun/badge/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/yudi04cod/aica-phone-normalizer/reward.svg)](https://make.fun/c/u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-fastest-phone-normalizer-bf083984)

Normalizes messy international phone numbers to E.164, or INVALID, by the
competition's seven steps and table of 46 calling codes. One pass over the
input bytes: a byte-class table drives the scan, digits collect in a reused
typed array, the calling code resolves through a packed lookup table, and
answers write straight into a preallocated output buffer — no per-line
strings. The work lives in `phone.mjs`, imported by a one-line `main.ts`, so
Node's type stripping at start-up stays minimal.

Reads `/input/<id>.in`, writes `/output/<id>.out`. Extensions are dropped,
00/011 and trunk prefixes are resolved per the table, and any line the
seven steps cannot turn into a number is answered INVALID. For example, a
bare trunk number such as `0812 3456 7890` with no country code to anchor it
is INVALID rather than guessed.

Run: `node main.ts`

Referral code: 38m33ybw
