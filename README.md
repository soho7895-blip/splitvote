# Splitvote

How many exits would erase disagreement between two groups of traders? Splitvote uses Centaur’s calculated group totals to measure how much a split depends on a few open positions. It places no trades and predicts no returns.

## Try it in one minute

Download the repository, extract it and open [public/index.html](public/index.html) in your browser. All six sample cases are fictional. You can explore them offline without an account.

Select SOL and choose **Run to tie**. The crowd starts with 10 longs and 13 shorts. After three simulated short exits, it has 10 of each. The two groups stop pointing in opposite directions even though the gap is still 30 percentage points. Choose **Largest gap** and compare ETH. Switch between English and Korean or save a labeled PNG.

## Connect Centaur

Use Node.js 22 or later. No runtime packages are required. Run from this directory.

```sh
node --test test.mjs
node server.mjs
```

Open [the local app](http://127.0.0.1:43187). For live data, start the server with the process environment variable `CENTAUR_API_KEY` provided by your secret manager. On Windows, [start-live.ps1](start-live.ps1) can prompt for the key without echoing it and run the server. Enter a secret only in your private terminal. Keep it out of recordings, files, web inputs and chat.

Choose **Live data**. The displayed time is Centaur’s calculation time in UTC. Use **Refresh** to read a new snapshot. Each load makes at most two requests. No automatic polling, saved history, or silent fallback. The local server binds to loopback. Public deployment would require server-side credentials, quota controls and any necessary display permissions.

- [Account access](https://docs.centaur.io/guides/overview/authentication) requires email verification. Use a key with `stats.read` and `directory.read`.
- [Smart Money vs Crowd](https://docs.centaur.io/api-reference/v2/position-intelligence/smart-money-vs-crowd) returns at most 50 ranked pairs within the account’s visibility. This is a limited snapshot.
- [Assets](https://docs.centaur.io/api-reference/v2/discovery/list-assets) resolves IDs. Unknown names remain IDs. Raw posts, trader profiles and wallet addresses are not requested.
- [Position Intelligence](https://docs.centaur.io/guides/rest/signal-intelligence) describes the groups. One includes qualifying year-to-date leaders and same-asset specialists. The other consists of the remaining eligible traders.

## Check the numbers

Each group has L longs, S shorts and N eligible traders. Its signed percentage is `100 × (L − S) / N`. Non-holders stay in the denominator. The gap is the absolute difference in percentage points. The two horizontal bars use each group's original L + S. Hatching marks simulated exits.

When the signs oppose, `min(|L₁ − S₁|, |L₂ − S₂|)` is the smallest number of majority-side exits that can bring either group to neutral. Equal distances select the first group. Each step removes one majority count with no entries, flips or change in group membership. The asset list keeps the original values. The experiment measures sensitivity, with no inference about likelihood, timing, or position size.

The server validates counts, denominators, signs and rounded gaps. It counts and skips invalid rows. A wholly invalid response fails. Genuine empty results stay empty.

## Reproduce

- Run `node --test test.mjs` for offline math, API fixture and local server checks. These tests do not contact Centaur.
- Run `node portable.mjs` to build a single offline file named `Splitvote.html` from the public folder.
