# Reproduce the demo

Use synthetic classwork only. Build instructions are in [README](README.md).

## A student has thirty minutes

Set the study time to 30 minutes. Create a history quiz lasting 15 minutes with a deadline 22 minutes from now. Add a 20-minute review and a 30-minute worksheet that depends on it. Add a 45-minute chemistry report waiting on a lab partner. Use the start-time comparison to test a 15-minute delay.

| Decision | Expected result |
| --- | --- |
| Start now | Finish the quiz first. Spend 15 minutes of the remaining time on review. |
| Wait 15 minutes while keeping the same stop time | The quiz still needs 15 minutes and now has only seven. The comparison warns that it will miss its deadline. |
| Confirm the lab measurements arrived | The lab becomes eligible on the next replan. |
| Try a longer recovery session | Change the forecast in Progress. Today's time control stays unchanged. |

## Automated checks

- `npm test` covers prerequisites, deadline tradeoffs, partial work, breaks, late policies, text parsing, cycle rejection, the forecast and an encrypted relay. The generated schedule check uses 200 deterministic fixtures and checks budget, start times, prerequisite order, deadlines and remaining work. A separate test exercises every integer budget from 0 to 240.
- `npm run qa` loads the unpacked extension into a clean Chromium profile. It exercises image OCR, PDF text, MiniLM suggestions, timer restoration, manual edits, resolving a blocker, drafts, the forecast, export and import.
- `node tests/mobile.mjs` serves the Android bundle to an isolated mobile browser test context and checks five viewport widths. Run `npm run sync` first.
- `node tests/journey.mjs` runs the fixed-clock scenario in two clients, one using the packaged extension and one using Android's bundled UI. The test starts a fresh memory-only sync relay with a random key and captures sample screens.

The automated examples are functional checks. They do not establish that students save time, receive better grades or experience less stress. No student interviews or field trials are claimed.

## Scheduling benchmark

Run `npx tsx tests/benchmark.ts` after installing dependencies. The seed is 20261211. Each of 500 generated sessions has six independent tasks lasting 5–30 minutes, due in 8–60 minutes. The budget is 30–60 minutes with a 60-minute uninterrupted work limit. All tasks have deadlines within the exact search horizon.

The baseline sorts by earliest deadline, then by shortest duration, skipping work that cannot finish in time. The check enumerates every subset and asks whether all its tasks fit in earliest deadline order. For independent tasks available immediately, swapping two adjacent out-of-order deadlines preserves feasibility. This makes the subset check an independent reference for the maximum count in these examples.

| Outcome | Count |
| --- | ---: |
| Timely completions, baseline | 1,364 |
| Timely completions, Rebound | 1,415 |
| Sessions improved | 50 |
| Sessions tied | 450 |
| Sessions below exhaustive maximum | 0 |

The result does not generalize to arbitrary dependency graphs, workloads beyond the 12-task shortlist, inaccurate estimates or real student outcomes. See the separate property tests for blocked work and breaks.

## Before a public mobile release

Check the actual Android install, camera picker, rotation, offline relaunch, file sharing, timer resume and back navigation on a physical phone. Build and sign iOS on a Mac with Xcode and an Apple development team. Check safe areas, camera permissions, document sharing and device storage on iPhone. Desktop touch emulation does not cover these checks.
