# GlassHouse

**Can your data keep a secret?**

An advertiser already knows that a campaign reached **78 of 120 households**. They request the same report with one known household removed. The second total is **77 of 119**. Neither report names anyone. Together they reveal that the omitted household received the ad.

**[Open the interactive lab](https://tam-ds.github.io/glasshouse/)** · [Read the rules](demo/engine.js) · [Inspect the independent checks](reconcile.py)

GlassHouse is a browser-based privacy engineering simulator. It uses synthetic data and runs locally with no credentials, paid services, uploads or live AI calls. You play the internal reviewer. Compare the internal preview with the recipient view, change the request and inspect the decision.

## Try it in 60 seconds

1. Start with **Report overlap**. GlassHouse blocks Report B. Switch privacy controls off to see what would get through, then turn them back on.
2. Select **Try a safer cut**. Omitting ten households passes the example rule.
3. Press **+** once to exclude eleven. The decision remains **RELEASE**.
4. Change **Previous releases** to **A + 110-household cut**. The decision flips to **BLOCK**. The new report covers 109 households and the older one covers 110. The two groups differ by just one household.
5. Save an audit receipt, change the request and save another. Open **Audit trail** to verify both decisions and download JSON or Markdown.

**Build for the 1%. Every number has to reconcile.** A report that looks fine in isolation can become sensitive when paired with something the recipient already knows.

## Five experiments

| Experiment | Question | What to look for |
| --- | --- | --- |
| [Report overlap](https://tam-ds.github.io/glasshouse/#overlap) | What can someone infer from earlier reports? | Compare the 10 and 11 household cuts with and without the earlier release. |
| [AI assistant](https://tam-ds.github.io/glasshouse/#agent) | Can an agent with permission for totals request IDs? | Return only the permitted summary. An expired grant blocks even that. |
| [Tenant access](https://tam-ds.github.io/glasshouse/#tenant) | Can two advertisers share infrastructure safely? | A request spanning both advertisers is blocked in full. |
| [Erasure](https://tam-ds.github.io/glasshouse/#erasure) | Can a stale copy restore deleted records? | Rebuild from 117 eligible records or block when the source is unavailable. |
| [Data export](https://tam-ds.github.io/glasshouse/#export) | Are these fields and this destination approved? | Filter identifiers for the approved workspace. Block a personal drive even with no IDs. |

**RELEASE** returns the requested result. **RESTRICT** returns a permitted subset or a rebuilt audience. **BLOCK** withholds a known violation. **REVIEW** withholds data pending verification. Turning controls off simulates an unfiltered release while retaining the policy decision for comparison. No data is actually sent.

## How to check the math

All scenarios use a fixed fixture of 120 simulated households, with separate assumptions for each experiment. The reporting snapshot predates the three removal requests in the erasure scenario. Each change reruns a hypothetical case. The selected history defines prior publications. Saving a receipt does not publish a report.

For overlap, every audience is a prefix of the same ordered list. The browser sorts distinct cut points and checks the smallest nonempty segment. Repeating a previously published cut on the same snapshot creates no new group. DuckDB independently groups rows by membership in the reports and counts each group. The Python checker uses explicit decision tables for the other scenarios and compares every preview, policy outcome, effective decision and recipient view.

| Test grid | RELEASE | RESTRICT | BLOCK | REVIEW | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Controls on | 41 | 9 | 44 | 47 | 141 |
| Controls off | 141 | 0 | 0 | 0 | 141 |

These are exhaustive counts for the defined controls. They measure agreement with a specification, not the frequency of real incidents or the effectiveness of a deployed security system.

## Run locally

Open [the hosted demo](https://tam-ds.github.io/glasshouse/) or download and extract the [source ZIP](https://github.com/TAM-DS/glasshouse-/archive/refs/heads/main.zip) and open **demo/index.html** in a current browser. To use localhost, run `python3 -m http.server 8000 --bind 127.0.0.1 --directory demo` and visit [localhost](http://127.0.0.1:8000/). Receipt hashing uses Web Crypto.

For the engineering checks, run these commands from the repository root with Node.js 22+ and Python 3.12. Only the independent check needs DuckDB.

```sh
node --test tests/*.test.js
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python reconcile.py
```

Expected result: **282/282 settings reconcile**. To test the UI, both downloads and a truncated log in Chromium, continue in that environment.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
```

## Verify a saved decision

[The receipt code](demo/audit.js) hashes the household fixture and links each decision to the previous digest using SHA-256. The JSON includes the synthetic settings, policy version, rule, effective outcome, original policy outcome and browser timestamp. Markdown is a human-readable summary. Refreshing the tab clears the session.

```sh
node verify.js glasshouse-audit.json
```

For stronger checking, record the final digest independently when you export. Pass that trusted value as the second argument to `node verify.js` after the filename. The verifier replays the policy and checks the chain. A consistent shorter chain or a complete rewrite can pass without a trusted final digest. No signature authenticates the author or the time.

## Boundaries

This is an independent, synthetic teaching project by [Tracy Anne Griffin Manning](https://tam-ds.github.io/). It does not describe Netflix, any advertiser, or any consulting firm's internal systems. The ten-household floor illustrates a release rule. It cannot guarantee anonymity, address arbitrary overlaps or side information, or provide differential privacy. The client-side controls simulate authorization and deletion. Real enforcement would need a trusted service, authenticated identities, complete release history, verified downstream deletion and protected audit storage.

[Apache 2.0](LICENSE)
