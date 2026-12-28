# Wisconsin Sheepshead

[Play on GitHub Pages](https://kyleklingman.github.io/wisconsin-sheepshead/)

Five-handed solitaire against four local opponents. No account, payments, analytics or external runtime dependencies. A browser stores the regular and daily tables separately. Clearing site storage clears progress. Use one tab. Daily deals reset on UTC date change when opened. They are practice challenges without tamper protection.

## Table conventions

See [basic rules](https://www.sheepshead.org/rules/sheepshead-basic-rules/) and [house variations](https://www.sheepshead.org/rules/special-situations-house-rules/). Rules take effect next deal. New table abandons a regular hand and keeps cumulative scores.

- Left of dealer starts bidding and leads. Picked bury counts even if swept. Called partner must lead the called card when leading its suit, hold it and follow with it. Picker holds a matching fail until led. A ten can be called with all three fail aces. The under option depends on the original eight, stays hidden except to picker and trick winner until review, and cannot take a trick.
- In jack mode holding or burying J♦ makes the picker solo, without a public announcement. No jack promotion. A defender who never had a bid may crack. Optionally allow earlier passers. Picker, then partner if needed, may recrack. One of each, no blitzes.
- Leasters award the blind to last trick. A trick is required, low ties wash. Alternatively redeal with rotating dealer and cumulative doublers. 61 wins, 31 saves the picker from Schneider, 30 saves the defense. Sweep triples. Double on the bump is optional.
- Card numbers below the suit are points. A star marks trump. Highlighted table card is currently high. Advance manually after each trick.

## Decision model

The engine gives each seat a filtered view. Unknown cards are sampled subject to observed voids, seats, visible partnerships, call and bury constraints. The 96-attempt Expert search compares legal plays on shared samples through trick six, using game payouts plus a small card-point preference. Simulated players use the hypothetical teams. The sampling weights and rollout policy are approximations. This is neither exhaustive search nor a human expert rating. Club uses a single tactical policy. Casual chooses random legal plays. Bid, discard and raises use heuristics. Review estimates use a separate seed. Local state is accessible to the device owner.

## Reproduce checks

Run with Node 24. No build required.

    node test.cjs 100000
    node test.cjs 450 0 300000
    node test.cjs 450 1 300000

Stress used Casual and Club, covering 100,000 finished hands, 15,914 leasters, 16,661 solos, 4,000 unders and 10,215 additional doubler redeals. To cap stress runs, force leaster fallback on a second all-pass. Checks include ownership, follow suit, completion, uniqueness, 120 points and zero-sum settlement. Some checks share engine logic. Dedicated fixtures cover scoring thresholds, holds, under visibility, schmears, withholding and hidden-card swaps.

Benchmark uses the same 450 seeded deals in each matchup. Rotate Expert through all seats against four copies of the comparison policy. Each matchup was run in three 150-deal batches. Results include stakes and are correlated within deal.

| Opponents | Hands | Positive results | Expert net | Mean |
| --- | ---: | ---: | ---: | ---: |
| Casual | 2250 | 1269 | +1530 | +0.680 |
| Club | 2250 | 1090 | +967 | +0.430 |

Browser smoke test requires Python Playwright plus Chromium. Serve the repository with python -m http.server 8080 and run python browser.py in another shell. Set CHROME to a Chromium executable if needed. Tests use touch input and emulated viewports, not physical hardware.
