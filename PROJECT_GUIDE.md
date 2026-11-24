# ConnectSafe — Project Guide and Research Dictionary

> **Purpose.** This is the reference you (and the coding agent) look things up in. `MASTER_PROMPT.md` says *what to build and in what order*. This guide says *why*, *what every term means*, *how every number is computed*, *what every validation checks*, and *how to talk about the result* in a resume and an interview.
>
> **Reading order for a human:** §1 → §2 → §4 → §7 → §8 → §12 → §14. **Lookup order for the agent:** §5 (glossary), §6 (data dictionary), §7 (methods), §8 (validations).
>
> **Marking convention.** ⚠ means *not verified in research; check before relying on it*. ✔ means *seen in a source during research* (sources in §17). Anything else is the author's reasoning, which you should still check.

---

## 1. Overview

### 1.1 One-paragraph summary

ConnectSafe helps travellers who book **two separate flight tickets** decide how long a layover they need. A statistical model trained on US on-time data estimates the chance of making the second flight for any layover at a given airport, time of day and weekday, and calibrates that estimate so a "95% buffer" actually holds about 95% of the time on unseen days. A recommender picks the best onward flight. A retrieval system answers rules questions with checked citations. An LLM agent turns free text into a structured request, calls these as tools, remembers preferences, and explains the answer using only numbers the tools returned. Everything runs in Docker, is tested by automatic evaluations, and is deployed so real people can try it.

### 1.2 Who it helps

Travellers on self-transfer itineraries: students and budget travellers who combine cheaper separate tickets. They carry the entire risk of a missed connection, and the advice available to them is generic.

### 1.3 What success looks like

- A stranger can clone the repo, run one command, and get the same results.
- Every claim in the README is backed by a number produced by the code.
- The project covers the technical lines of the target internship description honestly (§3).
- You can explain every design choice (§14).

---

## 2. The problem and the gap

### 2.1 The problem, with evidence

When tickets are separate, each ticket is its own contract. If the first flight is late and you miss the second, the second airline usually has no obligation to rebook you, and EU-style compensation depends on a single booking ✔ ([AirHelp](https://www.airhelp.com/en-int/blog/what-are-your-rights-for-self-connecting-flights/), [Kayak](https://www.kayak.com/news/self-transfer-flights/)). The sources found were travel-company pages and help articles, not regulator texts, so check the current rules of any specific jurisdiction before relying on them ⚠.

Public guidance on how long a layover should be is a rule of thumb:

- Kiwi advises roughly 4–6 hours with checked bags (to collect luggage, clear immigration or customs, re-check and pass security) ✔ ([Kiwi guide](https://www.kiwi.com/stories/self-connecting-flights-a-fast-no-nonsense-survival-guide/)).
- Kayak suggests at least 3–6 hours for self-transfers ✔ ([Kayak](https://www.kayak.com/news/self-transfer-flights/)).
- A study cited by Kayak UK found that a 30-minute delay can cause about 40% of self-connecting passengers to miss their onward flight ✔ ([Kayak UK](https://www.kayak.co.uk/news/self-transfer-flights/)). The primary study was not seen, so treat the figure as indicative ⚠.

None of these give **per-airport, per-time-of-day, tested** numbers. The measured recovery data found was about passenger flows and operations, not consumer-facing buffers.

### 2.2 What already exists (so you do not overclaim)

| Area | What research found | Implication |
|---|---|---|
| Airline-side missed-connection prediction | Papers frame it as imbalanced classification using airline data such as passenger transit times; scheduled connection time is the dominant feature ✔ ([arXiv 2111.01915](https://arxiv.org/pdf/2111.01915)) | The idea of "predict missed connections" is not new; the data they use is not available to travellers |
| Airport transfer-time forecasting | Work with Heathrow on predicting how long passengers need to transfer ✔ ([Maryland Smith](https://www.rhsmith.umd.edu/research/how-shorten-long-airport-lines)) | Built for operators |
| Delay propagation | A late inbound aircraft delays its next flights; in Europe knock-on delays are over 40% of delayed flights ✔ ([Business Travel News Europe](https://www.businesstravelnewseurope.com/Air-Travel/Half-of-delays-in-Europe-reactionary)) | Explains why arrival and departure delays at one airport are related |
| Conformal intervals for flight delay | Recent papers apply conformal prediction to departure and arrival delay ✔ ([TRID record](https://trid.trb.org/View/2698649), [IEOM 2026 paper](https://ieomsociety.org/proceedings/barcelona2026/214.pdf)) | **Conformal calibration is not novel**; treat it as a safeguard, not the headline |
| Quantile regression for airport on-time performance | A preprint uses 5th and 95th quantile models for intervals ✔ ([arXiv 2601.00875](https://arxiv.org/pdf/2601.00875)) | Quantile modelling of delay is established |
| Airline holds for connecting passengers | Programmes such as United's ConnectionSaver and American's tests delay departures for connecting passengers; no quantitative study of the size of holds was found ✔ ([View from the Wing](https://viewfromthewing.com/missed-connections-why-some-airlines-hold-the-plane-for-you-but-others-wont/), [One Mile at a Time](https://onemileatatime.com/news/american-hold-flights-prevent-misconnects/)) | Explains why same-ticket connections are protected and separate-ticket ones are not |
| Consumer tools | Self-transfer sites give generic advice and some paid protection; their internal risk methods were not found ⚠ | Check Google Flights, Kiwi and similar before claiming "no tool exists" |

### 2.3 The gap this project targets

> A traveller on separate tickets needs a **calibrated, airport-and-time-specific buffer** and a recommendation of which onward flight to take, with sources for the rules that apply. Existing public guidance is generic; existing research is operator-side or does not produce a consumer-facing, tested buffer.

This is a **small, specific** gap. It is honest to say the statistical techniques are standard; the contribution is the *application*, the *calibration check on held-out days*, the *recommender evaluated on real outcomes*, and the *end-to-end, reproducible product*.

---

## 3. Alignment with the internship description

| Description line | Where it lives in the project | How it is made real (not a checkbox) |
|---|---|---|
| Hands-on LLM work: prompting, tool use, structured outputs | Agent: extraction schema, 4 tools, step limit, retry | Schema validation; fake-LLM tests; evaluation suites E4–E6 |
| Agents that use tools and remember context | `save_preference` tool; `preferences` table read on later turns | Persistence verified across separate requests (V-AG3) |
| Match people to options through retrieval, ranking, personalisation | Recommender ranking onward flights with saved preferences | Offline evaluation on real held-out outcomes vs baselines (E2) |
| Semantic search over a changing index | Hybrid retrieval over policy chunks (pgvector + full-text + RRF) | Hit@3 and citation validity (E3); idempotent re-ingestion |
| Evaluate and improve LLM output quality | Six evaluation suites; number grounding; citation checker | Deterministic checks first; counts reported with every rate |
| Ship backend features to production and keep them reliable | FastAPI, health checks, rate limits, usage logging, CI | Healthcheck, limits, tests, honest usage report |
| Picking up new tools quickly from their docs | `google-genai`, pgvector, LightGBM quantile objective | Each introduced via official docs; doc page and version recorded in commit bodies |
| Good to have: recommender or search built end to end | Buffer model → recommender → retrieval → agent → deployment | One working product, not separate notebooks |
| Good to have: RAG or LLM evals | Yes, both | See above |
| Good to have: live and used by real people | Deployed and shared; usage and thumbs logged | Reported only with real counts, zero if zero |
| Good to have: Docker or cloud deploys | Compose, multi-stage images, CI, free-host deploy | Fresh-clone test (V-F2) |
| Skills: LLMs and agents, Python backends, SQL and APIs, embeddings | All used | PostgreSQL + SQL for the heavy lifting |

**Honest limit.** "Live and used by real people" depends on people actually using it, and free-tier hosting limits may change ⚠. If either fails, say so plainly in the README rather than overstating.

---

## 4. Architecture and key decisions

### 4.1 Component diagram (text)

```
                 ┌──────────────── training side (local, heavy) ───────────────┐
 BTS CSVs ─► load ─► flights (PostgreSQL) ─► candidate connections (SQL) ─►     │
                                  sampled connections + date splits             │
                                                  │                             │
                                  LightGBM quantile models + conformal calib    │
                                                  │                             │
                                       model artifacts + metadata (files)       │
                 └─────────────────────────────────┼───────────────────────────┘
                                                   ▼
        ┌──────────────── serving side (small, cloud) ─────────────────┐
        │ API (FastAPI)                                                 │
        │   /buffer  ← model artifacts                                  │
        │   /rank    ← typical_schedule + model + preferences           │
        │   /policy/search ← policy_chunks (pgvector + tsvector)        │
        │   /chat   ← Agent (Gemini tools) ← the three above            │
        │   /feedback, /health                                          │
        │ Serving PostgreSQL: schedule, policy chunks, users, prefs, logs│
        └───────────────────────────────────────────────────────────────┘
```

### 4.2 Decisions and the options that were rejected

| # | Decision | Alternatives considered | Why this one | What it gives up |
|---|---|---|---|---|
| D1 | Model the **delay gap** `D = DepDelay(f2) − ArrDelay(f1)` with quantile models | (a) classifier per transfer time `T`; (b) mean regression; (c) independent probabilities of each flight's delay | One model serves every `T`; `D` is heavy-tailed so a mean is misleading; flights at one airport share conditions, so independent probabilities are wrong | Needs several quantile models and a monotone probability curve |
| D2 | **Gradient-boosted** quantile models | Neural network; linear quantile regression; quantile regression forest | Tabular mixed data of modest size; fast; no feature scaling; strong baseline. A neural net is not benchmarked here ⚠ | Quantiles trained separately can cross (fixed by sorting) |
| D3 | **Conformal calibration** on a later period | Trust raw quantiles | Gives a finite-sample coverage guarantee under exchangeability, and a direct test of whether "95%" holds | Guarantee is marginal and assumes the future resembles the calibration period |
| D4 | **Date-based** splits | Random split | Random splits let neighbouring days leak; real use is predicting the future | Fewer data per split |
| D5 | **Booking-time features only** | Add realised delays | The traveller decides before flights land; realised delays would leak the answer | Lower accuracy than a "day-of" model; a day-of mode is future work |
| D6 | **Sample** connections (about 30k departing flights × ≤20 inbound) | Use all pairs | All pairs would be tens of millions of rows | Sampling noise; documented |
| D7 | **Train big, serve small** | Put all training data in the cloud database | Free hosted databases have small storage limits ⚠; serving needs only the model files and small tables | Two environments to maintain |
| D8 | **Hybrid retrieval** (vector + full-text with RRF) | Vector only | Exact terms (airline names, "re-check") matter; fusion is robust without tuning weights | Slightly more code |
| D9 | **Verified citations** (quote must appear in cited chunk) | Trust LLM citations | LLMs can fabricate quotes | Some correct answers will be rejected |
| D10 | **Number grounding** | Free-form explanations | Stops the LLM from inventing probabilities | Occasional template fallback answers |
| D11 | **Synthetic fixtures for CI** | Commit a slice of real data | Avoids redistributing data and keeps CI small and fast | CI cannot prove real-data results |
| D12 | **Local embeddings** (`all-MiniLM-L6-v2`) | Hosted embedding API | Free, no rate limits, reproducible | Lower quality than larger models ⚠ |

### 4.3 Why two environments and what ships where

- **Local (training):** Postgres with all flights and connections, training code, evaluation, artifact creation.
- **Production:** image with the model files and the API; a **small** hosted Postgres with `typical_schedule`, `policy_chunks`, users, preferences and logs. Check the provider's current storage and extension support at deploy time ⚠.

---

## 5. Glossary (research dictionary)

### 5.1 Aviation and travel terms

| Term | Meaning in this project |
|---|---|
| **Layover** | Time between flight 1's arrival and flight 2's departure at the same airport. Scheduled layover `L` uses scheduled times. |
| **Self-transfer / separate tickets** | Two bookings, possibly different airlines, treated as independent contracts. |
| **Through ticket / protected connection** | One booking covering both flights; the airline typically rebooks you if the connection is missed. |
| **Minimum connection time (MCT)** | The shortest layover an airline allows on a through ticket at an airport. Not applicable to separate tickets; used only for context. |
| **Transfer allowance `T`** | The assumed minutes a traveller needs after landing to reach and board the next flight (walking, security, bag re-check). An **assumption**, not measured. |
| **Hold** | An airline delaying a departure to wait for connecting passengers on its own bookings. |
| **Scheduled (CRS) time** | The planned time from the airline's schedule. In BTS data, "CRS" prefixes scheduled fields. |
| **Block time** | Scheduled time from departure from gate to arrival at gate. |
| **Local clock** | The time shown on clocks at the airport. Both flights in a connection use the same airport's local clock. |
| **Rollover** | When a flight's scheduled arrival falls on the next calendar day. |
| **Knock-on (reactionary) delay** | A delay caused by a late previous flight of the same aircraft. |
| **Hub** | A large airport where an airline concentrates connections. |
| **IATA code** | Three-letter airport code (for example ORD). |
| **Cancelled / diverted** | Flags in BTS data. Excluded here, which makes results optimistic. |

### 5.2 Statistics and ML terms

| Term | Meaning |
|---|---|
| **Quantile (α-quantile)** | The value `q_α` such that a fraction α of outcomes fall at or below it. |
| **Quantile regression** | Model that predicts a chosen quantile of the target given features. |
| **Pinball loss** | Training/evaluation loss for quantile predictions: `ρ_α(y,q) = max(α(y−q), (α−1)(y−q))`. Lower is better. |
| **Quantile crossing** | When separately trained quantile models give a higher-α prediction below a lower-α one. Fixed by sorting per row. |
| **Coverage** | The fraction of outcomes that land on the stated side of a predicted bound. A 95% bound should have about 95% coverage. |
| **Calibration** | Agreement between predicted probabilities (or coverage) and observed frequencies. |
| **Conformal prediction** | A method that adjusts predictions using held-out errors so coverage holds in finite samples under exchangeability. |
| **Conformalised quantile regression (CQR)** | Conformal adjustment applied to quantile models (Romano, Patterson and Candès, 2019) ⚠ cite the paper before quoting details. |
| **Exchangeability** | The assumption that calibration and future cases are statistically alike. Date-split data approximates this and can fail under drift. |
| **Distribution drift** | The data-generating process changing over time (seasons, schedules). |
| **Leakage** | Using information at training time that would not be available at prediction time. |
| **Target leakage** | A feature derived from the target (for example realised delay). |
| **Temporal leakage** | Training on data later than what is being predicted. |
| **Calibration leakage** | Using the same rows to calibrate and to evaluate. |
| **Baseline** | A simple method you must beat to claim value. |
| **Bootstrap (by day)** | Resampling whole days with replacement to get honest intervals when cases within a day are correlated. |
| **Heavy tail** | A distribution with more extreme values than a normal curve. Delays are heavy-tailed. |
| **Monotone** | Never decreasing (or never increasing). Success probability must not fall as layover grows. |
| **Extrapolation** | Predicting outside the range of what the model has learned. Flagged, never silent. |

### 5.3 Retrieval and LLM terms

| Term | Meaning |
|---|---|
| **Embedding** | A list of numbers representing the meaning of text, so similar texts are close. |
| **Vector search** | Finding stored embeddings closest to a query embedding. |
| **pgvector** | PostgreSQL extension adding a vector type and similarity search. |
| **Full-text search** | Keyword search using PostgreSQL `tsvector` and `tsquery`. |
| **Hybrid retrieval** | Combining vector and full-text results. |
| **Reciprocal Rank Fusion (RRF)** | Merging ranked lists by summing `1/(k+rank)` across lists. |
| **Chunking** | Splitting documents into passages for retrieval. |
| **RAG** | Retrieval-augmented generation: retrieve text first, then answer using only it. |
| **Citation verification** | Checking mechanically that a quoted passage truly appears in the cited chunk. |
| **Abstention** | Declining to answer when evidence is missing. |
| **Structured output** | Making the LLM return JSON that matches a schema. |
| **Function calling / tool use** | The LLM requests that your code run a named function with arguments and then receives the result. |
| **Agent loop** | Repeating "LLM → tool → LLM" until done or a step limit is reached. |
| **Grounding** | Requiring that stated facts come from tool results or sources. |
| **Evaluation suite** | A set of labelled cases with automatic scoring. |
| **LLM-as-judge** | Using an LLM to score outputs; must be validated against human labels. |

### 5.4 Engineering terms

| Term | Meaning |
|---|---|
| **Slice** | The smallest change delivering one observable behaviour; one commit. |
| **Gate** | A set of validations that must pass before the next phase. |
| **Idempotent** | Running twice gives the same result as running once. |
| **Healthcheck** | A command Docker runs to judge whether a container is working. |
| **Multi-stage build** | A Dockerfile that builds in one stage and copies only the needed result into a small final image. |
| **One-shot service** | A Compose service that runs a task once and exits (loading, training). |
| **Artifact** | A saved output such as a trained model file with metadata. |
| **Fixture** | Small, fixed test data. Here, synthetic. |
| **ADR / decision record** | A short note on a choice, alternatives and consequences. |

---

## 6. Data dictionary

### 6.1 Source data (BTS Reporting Carrier On-Time Performance)

- Public US data on domestic flights. Each row is one flight on one date; fields include scheduled and actual departure and arrival times, delays, cancellation and diversion, and causes ✔ ([BTS TranStats](https://transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD)).
- The flight-level download is delivered **one month at a time** ✔ ([library FAQ](https://transportation.libanswers.com/faq/154783)). I could not confirm a bulk-download URL, so the plan uses manual download ⚠.
- Monthly volume is about 600,000 flights ✔ ([BTS release](https://www.bts.gov/newsroom/air-travel-consumer-report-december-2024-full-year-2024-numbers)), so a year is about 7 million rows (author's arithmetic) and a single month's CSV with all columns is a few hundred MB ⚠ (unverified).
- Recency: BTS newsroom pages show monthly releases through at least mid-to-late 2026, but cached TranStats pages disagreed on the latest month ✔/⚠ ([BTS July 2026](https://www.bts.gov/newsroom/airline-service-quality-performance-data-july-2026)). The loader prints the actual date range.

### 6.2 Raw fields used (names from memory ⚠ — the inspection step must confirm them)

| Concept | Likely field | Unit / format | Notes |
|---|---|---|---|
| Flight date | `FlightDate` | `YYYY-MM-DD` | Date of the scheduled departure |
| Carrier | `Reporting_Airline` | code | Operating vs marketing carrier may differ; document the one used |
| Flight number | `Flight_Number_Reporting_Airline` | integer/text | |
| Tail number | `Tail_Number` | text | Used only for diagnostics |
| Origin / Dest | `Origin`, `Dest` | IATA | |
| Scheduled departure | `CRSDepTime` | `hhmm` local | `2400` possible |
| Scheduled arrival | `CRSArrTime` | `hhmm` local | |
| Actual departure / arrival | `DepTime`, `ArrTime` | `hhmm` local | Not used as features |
| Delays | `DepDelay`, `ArrDelay` | minutes, negative = early | Used for the target only |
| Scheduled block | `CRSElapsedTime` | minutes | Used to validate date rollover |
| Flags | `Cancelled`, `Diverted` | 0/1 | Rows dropped |

### 6.3 Derived columns

| Column | Definition |
|---|---|
| `sched_dep_min`, `sched_arr_min` | `hhmm` → minutes since midnight (0–1439), `2400` → 0 |
| `arr_crosses_midnight` | Whether the flight's scheduled arrival is on the next local calendar day (§7.1) |
| `layover_min` (`L`) | Scheduled departure of flight 2 minus scheduled arrival of flight 1, minutes |
| `delay_gap_min` (`D`) | `DepDelay(f2) − ArrDelay(f1)` |
| `same_carrier`, `same_tail` | Booleans; `same_tail` for diagnostics only |
| `split` | `train` / `calibration` / `test` assigned by date of flight 2 |

### 6.4 Tables

See `MASTER_PROMPT.md` §9 for the DDL. Summary: `flights`, `connections` (training DB); `typical_schedule`, `policy_chunks`, `users`, `preferences`, `chat_log`, `feedback` (serving DB).

### 6.5 Policy corpus fields

Each Markdown file has front matter `doc_id`, `publisher`, `source_url`, `retrieved_on`, `licence_note`. Prefer US government pages (short excerpts with a link). Airline pages are protected by copyright; link to them and quote only briefly, respecting each site's terms ⚠.

---

## 7. Methods in detail

### 7.1 Time handling and the midnight problem

**Why it matters.** A layover computed with wrong dates can be off by 24 hours, silently ruining the data.

**Rule.** Both flights of a connection use the airport's local clock, so no time-zone conversion is needed between them. For flight 1, the scheduled arrival date is `FlightDate`, plus one day when `CRSArrTime < CRSDepTime` (the flight crossed local midnight).

**Why the rule can be wrong, and the check.** Time zones shift clocks. In most cases an arrival clock time earlier than the departure clock time does imply the next day, but not provably for every route. **Validation (V-D7 and the guide check below):** for each flight, compute the implied block time from the rule and the time-zone offset between the airports, compare it with `CRSElapsedTime`, report the share outside a tolerance (for example 10 minutes, a heuristic ⚠), and either explain or exclude those rows. The author did not test this rule on real data ⚠.

**Edge cases for unit tests (V-T2, V-T3):**

| Case | Input | Expected |
|---|---|---|
| Midnight value | `2400` | 0 minutes, next day |
| Just after midnight | `0005` | 5 minutes |
| Overnight arrival | dep `2300`, arr `0100` | arrival next day |
| Normal day | dep `0900`, arr `1130` | same day |
| Layover across midnight | arr `2330`, dep2 `0030` next day | `L = 60` |

### 7.2 Target and outcome

Let flight 1 land at the airport and flight 2 depart from it. Define:

- Scheduled layover `L = sched_dep(f2) − sched_arr(f1)`.
- Realised gap `D = DepDelay(f2) − ArrDelay(f1)`.
- Realised slack `L + D` (actual departure of flight 2 minus actual arrival of flight 1).
- The connection **succeeds** for allowance `T` when `L + D ≥ T`.

**Worked example.** `L = 90`, flight 1 arrives 40 minutes late (`ArrDelay = 40`), flight 2 departs 5 minutes late (`DepDelay = 5`). Then `D = 5 − 40 = −35`, slack is `55`. With `T = 60`, the connection **fails** (55 < 60). With `T = 45` it succeeds.

**Why model `D`, not each delay separately.** Weather and congestion at the airport affect both flights, so the two delays are correlated. Multiplying separate probabilities misstates risk. `D` captures the combined effect directly.

### 7.3 Features and leakage

**Allowed (known when booking):** airport, scheduled arrival hour of flight 1, scheduled departure hour of flight 2, weekday of flight 2, scheduled layover `L`, same-carrier flag, inbound carrier and outbound carrier (top 10 each, others as `OTHER`).

**Not allowed:** anything derived from the realised `DepDelay`, `ArrDelay`, or `D` of that connection; anything computed using calibration or test rows (for example a historic average delay that includes those days). If a historic aggregate is used, compute it on **train rows only** and say so.

**Month as a feature is excluded:** with only three months, a month feature cannot generalise across a date split. Season is a stated limitation.

**Four kinds of leakage to test:**

1. **Target leakage** — feature built from the outcome (V-L1).
2. **Temporal leakage** — training data later than test data (V-C5).
3. **Aggregate leakage** — statistics computed on all data (V-L2).
4. **Calibration leakage** — calibrating on rows used for evaluation (V-M6).

### 7.4 Quantile models and conformal calibration

**Quantile models.** For each level α in {0.01, 0.02, 0.05, 0.10, 0.20, 0.50}, train a gradient-boosted model with the quantile objective on the train split, so that its prediction `q̂_α(x)` estimates the α-quantile of `D` given features `x`. ⚠ Confirm the LightGBM parameter names (`objective="quantile"`, `alpha`) in the installed docs.

**Non-crossing.** After predicting all levels for a row, sort the values so they are non-decreasing in α. Do this again after calibration.

**Why lower quantiles matter.** To have a 95% chance of success we need the **5th percentile** of `D`: in 95% of cases `D` is at or above `q_0.05`. Required layover: `L* = T − q_0.05(D)`.

**One-sided conformal correction.** For each α:

1. On the calibration split, compute scores `s_i = q̂_α(x_i) − y_i` for each case, where `y_i = D_i`. A positive score means the outcome fell below the predicted bound.
2. Let `n` be the number of calibration cases. Set `c_α` = the `⌈(n+1)(1−α)⌉/n` empirical quantile of the scores `s_i` (if that index exceeds `n`, use the maximum and flag it).
3. The calibrated bound is `q̃_α(x) = q̂_α(x) − c_α`.

**Why this works.** A test case is covered when `y ≥ q̃_α`, equivalently `q̂_α − y ≤ c_α`, i.e. its score is at or below `c_α`. Choosing `c_α` as that empirical quantile makes this happen with probability at least `1−α` for a new case that is exchangeable with the calibration cases. A negative `c_α` means the raw model was over-covering, and the calibration moves the bound up (less cautious).

**What it does not guarantee.** The guarantee is **marginal** (an average over cases), not per airport or per hour. It also assumes the test period resembles the calibration period; seasonal change, schedule changes or unusual events weaken it. That is why V-M5 checks coverage on a **later** test period, and E1 reports per-airport and per-hour deviations.

**Pinball loss.** `ρ_α(y,q) = max(α(y−q), (α−1)(y−q))`. Report for the model and baseline B1 on the calibration and test periods.

### 7.5 From quantiles to probability and buffer

We have a grid of calibrated quantiles `{q̃_α(x)}`. For a transfer allowance `T` and a scheduled layover `L`, success means `D ≥ T − L`. Let `d = T − L`.

- **Probability of success.** `P(D ≥ d)`. Interpolate the grid: find α(d) with `q̃_α(d) = d` using monotone linear interpolation of α against `q̃_α`; then `P = 1 − α(d)`.
- **Range of validity.** The grid covers α from 0.01 to 0.50, so the function is defined for `P` between 0.50 and 0.99. If `d` is below `q̃_0.01`, report `P ≥ 0.99` and flag `extrapolated`. If `d` is above `q̃_0.50`, report `P < 0.50` and flag it. Never return a precise value outside the range.
- **Required buffer for target probability `p`.** Let `α = 1 − p`. Interpolate `q̃_α` (the same monotone interpolation) and compute `L* = T − q̃_α`. Round **up** to the next minute.
- **Monotonicity (V-P1).** `P` must not decrease as `L` increases. Since non-crossing quantiles are non-decreasing in α, the interpolation preserves this.
- **Inverse consistency (V-P2).** `P(L*)` should equal the target within a small tolerance.

**Interpretation sentence for users.** "On past US domestic data for this airport, weekday and arrival hour, a layover of `L*` minutes was long enough in about `p` of comparable cases, assuming `T` minutes are needed to reach the gate. This is an estimate, not a guarantee."

### 7.6 Hybrid retrieval and RRF

1. **Vector search:** embed the query with the same model as the chunks; take the 20 chunks with the smallest cosine distance (pgvector operator for cosine distance ⚠ check docs).
2. **Full-text search:** `plainto_tsquery` against `tsv`, ranked by a text-search rank function; top 20.
3. **Fusion:** for each chunk, `score = Σ over lists 1/(k + rank)`, with `k = 60` (a commonly used constant from the original RRF work ⚠ verify the reference before quoting it). Take the top 5.
4. **Why fuse.** Embeddings capture meaning, full text catches exact terms such as an airline name or "re-check". Fusion by rank avoids tuning weights on a tiny corpus.
5. **Abstention rule.** If the top fused scores and the vector distance are both weak (thresholds chosen on a small development set of questions, recorded in a decision file), answer "not found in sources".
6. **Index choice.** HNSW or IVFFlat ⚠ — for a few hundred chunks a plain exact scan is fine; record the choice.

### 7.7 Recommender policy and offline evaluation

**Policy.** For an arrival at airport `A` at time `t` on weekday `w`:

1. Candidates: scheduled departures in `typical_schedule` from `A` on weekday `w` that depart at least `T` minutes after `t` and within 6 hours.
2. For each candidate compute `P(success)` with §7.5 (layover = candidate departure − `t`).
3. Remove candidates violating preferences (`avoid_airline`, `max_wait_minutes`).
4. **Pick the earliest candidate with `P ≥ target`** (default 0.95). If none, return the highest-`P` candidate and mark `target_met = false`.
5. Return up to 4 alternatives and the reason fields.

**Why "earliest that meets the target".** It minimises waiting subject to a reliability constraint, and it is easy to state and to test.

**Offline evaluation (E2).** Use the **test split**. For each sampled inbound flight, build the real candidate set from that date's actual departures in the `flights` table. The ranker is given only scheduled information and the model (no realised delays). The outcome is observed from the realised delays of the chosen pair.

Compare:

| Policy | Rule |
|---|---|
| Model policy | Earliest candidate with `P ≥ 0.95` |
| Earliest feasible | Smallest `L ≥ T` |
| Fixed buffer | Smallest `L ≥ T + 60` |
| Longest wait | Largest `L` within 6 hours |

Report success rate and mean wait with **day-level bootstrap** intervals. A good result is a policy that reaches higher success than "earliest feasible" at lower wait than "longest wait". If the model policy does not beat the baselines, report that.

**Selection caveat.** Because the set of candidates depends on the real schedule of the day, the comparison is about relative policy quality in the observed data, not a prediction of future passengers' experience.

### 7.8 Agent grounding

**Number grounding.** After the LLM writes its reply, extract numbers (percentages, minutes, counts) and require each to appear in a tool result or in the user's message (with unit-aware matching: "95%" vs `0.95`). If any number fails: regenerate once with a stricter instruction; if it still fails, return a template answer built directly from tool output.

**Why not trust the prompt alone.** Prompts reduce but do not remove invented numbers. A mechanical check makes the guarantee testable.

**Clarifying questions.** If `missing_fields` is non-empty, the agent asks one short question. E5 measures whether it asks when it should and does not when it should not.

**Prompt-injection posture.** User text can try to override rules. Tool schemas and the system prompt are fixed; the agent never passes user text into SQL or file paths; policy chunks are treated as data, not instructions.

---

## 8. Validation catalogue

Each validation has an ID, a plain statement, how to check it, and the pass criterion.

### 8.1 General and scaffolding

| ID | Statement | How | Pass |
|---|---|---|---|
| V-G1 | Git identity is configured | `git config user.name`, `user.email` | Both non-empty |
| V-G2 | Secrets and raw data are ignored | `git check-ignore .env data/raw/x.csv` | Both ignored |
| V-G3 | Dependencies import | smoke test | No import error |
| V-G4 | Policy files have complete front matter | script over `policy/*.md` | All required fields present |

### 8.2 Docker

| ID | Statement | How | Pass |
|---|---|---|---|
| V-D1 | Database becomes healthy | `docker compose ps` | `healthy` |
| V-D2 | App image runs as non-root | `docker run … id -u` | Not 0 |
| V-D9 | Clean-state run works | fresh volumes → `make load train up` | Completes |
| V-D10 | API healthcheck passes | compose status | `healthy` |
| V-D11 | Image size is reported | `docker images` | Recorded |
| V-D12 | Container works with a read-only root filesystem where feasible | `--read-only` run | Starts, or limitation documented |

### 8.3 Data and time

| ID | Statement | How | Pass |
|---|---|---|---|
| V-D3 | Required fields exist in real files | inspection output | All concepts mapped, else halt |
| V-D4 | Date range and months are known | inspection | ≥ 2 distinct months |
| V-D5 | Loaded counts match source | row counts vs file minus drops | Equal |
| V-D6 | Required columns have no nulls after cleaning | SQL count | Zero nulls |
| V-D7 | Times are within range, and implied block times agree with `CRSElapsedTime` within tolerance | SQL and report | Range check passes; disagreement share reported and explained |
| V-D8 | Cancel/divert drops are reported | loader output | Printed per month |
| V-T1 | Synthetic generator is deterministic | run twice with the same seed | Identical output |
| V-T2 | Midnight rollover cases pass | unit tests (§7.1) | All pass |
| V-T3 | `2400` is handled | unit test | Pass |
| V-S1 | Migrations are idempotent | run twice | No error, no duplicate objects |
| V-S2 | Constraints reject invalid rows | test insert | Rejected |

### 8.4 Connections and splits

| ID | Statement | How | Pass |
|---|---|---|---|
| V-C1 | Pairs share the airport | SQL assertion | Zero violations |
| V-C2 | Layover within 30–240 | SQL assertion | Zero violations |
| V-C3 | Layover matches an independent recomputation | Python recompute for 20 random rows | All equal |
| V-C4 | Sample size matches target | counts | Within ±5% or explained |
| V-C5 | Splits are ordered in time | assertion | `max(train) < min(calib) ≤ max(calib) < min(test)` |
| V-C6 | Split sizes are reported | counts per split and airport | Printed |
| V-C7 | Target distribution summarised | min, quantiles, max of `D` | Printed |

### 8.5 Leakage and model

| ID | Statement | How | Pass |
|---|---|---|---|
| V-L1 | No target leakage in features | test over feature names and code paths | No forbidden columns |
| V-L2 | No aggregate leakage | test that aggregates use train rows only | Pass |
| V-M1 | Baseline B1 is correct | hand-computed on fixture | Equal |
| V-M2 | Quantiles never cross | assertion over all rows | Non-decreasing in α |
| V-M3 | Training is reproducible | two runs, same seed | Predictions equal within tolerance |
| V-M4 | Model improves pinball loss over B1 | calibration-period metric | Report result; if not better, investigate and record |
| V-M5 | Test-period coverage is reported vs `1−α` | E1 | Reported for all α; investigate if gap > 3 percentage points (heuristic trigger, not a success claim) |
| V-M6 | Calibration did not use test rows | assertion on split column | Pass |
| V-M7 | Artifact reload gives identical predictions | fixed sample | Equal |
| V-M8 | Artifact metadata complete | schema check | Hash, seed, data range, counts, versions present |

### 8.6 Probability and API

| ID | Statement | How | Pass |
|---|---|---|---|
| V-P1 | `P(L)` is non-decreasing in `L` | grid test | Pass |
| V-P2 | Inverse is consistent | `P(L*)≈target` | Within tolerance |
| V-P3 | Extrapolation is flagged | test with out-of-range `d` | Flag set |
| V-A1 | Invalid inputs return 400 | API tests | Pass |
| V-A2 | `/health` reports db status, data window, model version | API test | Pass |
| V-A3 | `/buffer` API test passes | `httpx` | Pass |
| V-A4 | Rate limit works | burst test | 429 returned |
| V-A5 | Daily LLM cap works | test with cap=1 | Clear message |
| V-SEC1 | No secrets in logs | log scan in test | None found |

### 8.7 Recommender

| ID | Statement | How | Pass |
|---|---|---|---|
| V-R1 | Schedule rows have minimum support | SQL | All ≥ minimum days |
| V-R2 | No flight listed for a weekday it never ran | SQL | Zero |
| V-R3 | Ranking is deterministic | same input twice | Same output |
| V-R4 | Preferences are respected | test | No excluded airline returned |
| V-R5 | No candidate before the transfer allowance | test | Pass |
| V-R6 | Ranker receives no realised delays | code-path test | Pass |
| V-R7 | E2 report produced with counts and intervals | file check | Present |

### 8.8 RAG

| ID | Statement | How | Pass |
|---|---|---|---|
| V-RG1 | Chunks are non-empty and ≤ 600 tokens | script | Pass |
| V-RG2 | Chunking is deterministic | two runs | Same chunk ids |
| V-RG3 | Embedding dimension matches the column | assert | Equal |
| V-RG4 | Re-ingestion is idempotent | run twice | No duplicates |
| V-RG5 | Known query finds the known chunk in top 3 (mini corpus) | test | Pass |
| V-RG6 | Results include id, source and date | schema check | Pass |
| V-RG7 | Citation checker rejects fabricated quotes | unit test | Rejected |
| V-RG8 | Out-of-scope query abstains | test | Abstains |

### 8.9 Agent

| ID | Statement | How | Pass |
|---|---|---|---|
| V-AG1 | Invalid itineraries are rejected | test | Clear error |
| V-AG2 | Tool declarations match schemas | test | Equal |
| V-AG3 | Preferences persist across requests | test | Present on 2nd request |
| V-AG4 | Unknown preference keys rejected | test | Rejected |
| V-AG5 | Step limit enforced | fake LLM that loops | Stops at 4 |
| V-AG6 | Invalid output triggers one retry | fake LLM | Exactly one retry |
| V-AG7 | Loop runs without network | fake client | Pass |
| V-AG8 | Unsupported numbers are caught | fake LLM adds a number | Caught |
| V-AG9 | Template fallback works | test | Valid answer built from tool output |

### 8.10 Evaluation, serving, CI, final

| ID | Statement | How | Pass |
|---|---|---|---|
| V-E1 | Runner is idempotent | run twice | Same results (cached) |
| V-E2 | Every report has sample counts | schema check | Present |
| V-E3 | Template label files give `SKIPPED` | test | Never fabricated |
| V-X1 | Export is idempotent | run twice | Same table contents |
| V-X2 | Serving database size recorded and within host limit | size query vs provider docs ⚠ | Within limit |
| V-X3 | API runs with only serving DB + model files | integration test | Pass |
| V-CI1 | CI green on a clean runner | Actions | Green |
| V-CI2 | CI uses no secrets | workflow review | None |
| V-F1 | Every README number appears in `results.json` | script | All found |
| V-F2 | Fresh clone works | temp clone, follow README | Works |
| V-F3 | One commit per slice | `git log` | Matches `docs/progress.md` |
| V-F4 | No secrets in history | scan | None |

---

## 9. Evaluation design and how to read the results

### 9.1 E1 buffer model

- **What the table should show.** Pinball loss for model vs baseline B1; empirical coverage vs `1−α` per α on the test period; deviation by airport and arrival hour; recommended buffer at 0.95 vs what fixed-rule buffers actually achieved.
- **Reading coverage.** If coverage at α=0.05 is 0.93 on test and the target is 0.95, the model is **slightly overconfident** on the later period; the likely cause is drift or too little calibration data. Report both the number and the cause you can support.
- **Sensitivity to `T`.** Repeat success analysis for `T ∈ {45, 60, 90}`; the ordering of policies should be stable. If it is not, say so.
- **Do not** tune thresholds on the test split.

### 9.2 E2 recommender

Report success rate and mean wait for four policies with day-level bootstrap intervals. If intervals overlap, say the difference is within noise.

### 9.3 E3 RAG

Hit@3 over answerable questions; citation validity over all produced answers; abstention accuracy over unanswerable questions. Report the numbers of questions in each group. A 20-question set is small; intervals are wide, so avoid strong claims.

### 9.4 E4–E6 agent

- **E4 tool sequence:** exact match of tool names and a subset of arguments.
- **E5 extraction:** per-field and full-record accuracy; clarification correctness.
- **E6 number grounding:** share of replies where every number is grounded.

### 9.5 Statistical honesty rules

1. Always show `n`.
2. Prefer intervals to point estimates when `n` is small.
3. Don't compare results across different data windows.
4. Call a difference "within noise" when intervals overlap.
5. Never write a number into the README unless it exists in `results.json`.

---

## 10. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Early warning |
|---|---|---|---|---|---|
| R-01 | BTS download or format differs from expectation | Medium | High | Manual download; inspection step; halt H1 | Inspection shows missing concept |
| R-02 | Midnight/time-zone errors corrupt layovers | Medium | High | Rule + block-time validation; edge-case tests | V-D7 disagreement share high |
| R-03 | Leakage inflates results | Medium | High | Booking-time features only; leakage tests; date splits | Results look too good |
| R-04 | Coverage miscalibrated on test | Medium | Medium | Report honestly; investigate drift | V-M5 gap > 3 points |
| R-05 | Sampled data too small or biased | Low–Med | Medium | Stratified sampling; record counts | Wide intervals |
| R-06 | Free-tier hosting limits block deployment | Medium | Medium | Train big/serve small; check limits first ⚠; local demo fallback | Export size near limit |
| R-07 | Gemini free-tier rate limits slow evaluation | High | Low–Med | Caching; smaller sets; daily cap | 429 errors |
| R-08 | LLM invents numbers or citations | Medium | High | Number grounding; citation verification; template fallback | E6/E3 failures |
| R-09 | Policy pages change or licence limits | Medium | Low–Med | Retrieval dates; short excerpts; links | Source 404 |
| R-10 | `make` unavailable on Windows | Medium | Low | PowerShell scripts | Command not found |
| R-11 | Time overrun | High | Medium | Cut order in master prompt §18 | Phase takes >150% of budget |
| R-12 | Secrets leaked | Low | High | `.gitignore`, history scan, no secrets in CI | Scan hit |
| R-13 | Real usage is tiny | High | Medium | Report real numbers; do not oversell | Usage report |
| R-14 | Existing tools already cover the gap | Medium | Medium | Check Google Flights and Kiwi before claiming novelty ⚠ | Feature found |

---

## 11. Deployment guide

### 11.1 Local run

1. Place BTS CSVs in `data/raw/`, policy pages in `policy/`, and create `.env` from `.env.example`.
2. `make up` (database), `make migrate`, `make load`, `make connections`, `make train`, `make rag-ingest`, `make eval`, then `make up` for the API. Windows without `make`: use the equivalent scripts in `scripts/`.
3. Open the API docs page and the simple chat page; try the sample questions in the README.

### 11.2 Free cloud deployment (verify everything in the provider docs first ⚠)

**App host (Hugging Face Docker Space).** The Space builds the Dockerfile in the repo. The README front matter needs `sdk: docker` and the port the app listens on (`app_port`); check the current docs for the exact fields and the default port. Secrets (Gemini key, database URL) go in the Space's secret settings, never in the repo.

**Serving database (hosted free PostgreSQL with pgvector).** Confirm the provider supports the `vector` extension, current storage limits and idle behaviour. Run `make export-serving` with `SERVING_DATABASE_URL` set. The export contains only small tables (schedule, policy chunks with embeddings, user tables).

**Image contents.** Model artifacts are included (they are small). Raw data and the training database never ship.

**Smoke test after deploy.** Call `/health`; call `/buffer` with a sample; ask the chat a policy question and a buffer question; confirm a feedback post is stored.

### 11.3 Getting real users

Share the link with classmates and friends travelling with separate tickets. Ask them to use the thumbs buttons. Run `make usage-report` after a few days. Report real counts only. If usage is zero, write zero.

### 11.4 Operational basics

Rate limiting per client, a global daily LLM cap, JSON logs with latency, no message storage by default, and an `/health` endpoint that exposes the data window so staleness is visible.

---

## 12. Resume and ATS guidance

### 12.1 Principles

- Keep **only what you actually built and measured**. Update the resume milestone by milestone (A after P4, B after P6, C after P10).
- Use the description's own terms where true: *LLM, agents, tool use, structured outputs, RAG, embeddings, semantic search, evals, PostgreSQL, SQL, FastAPI, Docker, CI, Python, quantile regression, calibration*.
- Write like a person: specific numbers, one real trade-off, one honest limit. Avoid inflated verbs and vague claims.
- One project, 4–5 bullets. Put the GitHub link and live link in the header.

### 12.2 Bullet templates (fill the brackets from `results.json`)

1. "Built **ConnectSafe**, a Dockerised assistant that estimates how long a layover is safe on separate flight tickets, using [N] US domestic flights across [2] airports in PostgreSQL."
2. "Trained and calibrated quantile models (LightGBM, conformal adjustment) on a date-based split; **test-period coverage [x]% against a [95]% target**, versus [y]% for an empirical-percentile baseline."
3. "Wrote the connection-building in SQL (self-join, window functions) and sampled [n] connections; added leakage and split tests so only booking-time features are used."
4. "Built a recommender that picks the earliest onward flight meeting a target reliability; on [n] held-out connections its picks succeeded [x]% of the time against [y]% for an earliest-feasible baseline (mean wait [a] vs [b] minutes)."
5. "Added an LLM agent (Gemini; tool use, structured outputs) that extracts itineraries and calls four tools; extraction accuracy [x]% on [n] cases, and [y]% of answers had every number traceable to a tool result."
6. "Hybrid retrieval (pgvector + full-text, rank fusion) over [n] policy chunks with mechanically verified citations; hit@3 [x]%, citation validity [y]%."
7. "Deployed with Docker Compose, CI on every push, and a free cloud host; [n] real users sent [m] queries." (Only if true.)

### 12.3 Profile line (adapt)

"Data science graduate who builds end-to-end ML and LLM systems: PostgreSQL/SQL pipelines, calibrated models, tool-using LLM agents with retrieval and automatic evaluations, shipped with Docker."

### 12.4 Skills line (only list what you built)

Python, SQL, PostgreSQL, pgvector, LightGBM, scikit-learn, FastAPI, Docker, GitHub Actions, LLM tool use, structured outputs, retrieval-augmented generation, embeddings, evaluation design, conformal calibration.

### 12.5 Applicant-tracking-system notes

- Plain headings and a single column; no images or text boxes.
- Use the description's wording where it is true, once or twice in context, not repeated lists.
- Spell out acronyms once (for example "retrieval-augmented generation (RAG)").
- Save as a text-based PDF and test copy-paste.

### 12.6 What not to claim

- "Real-time" or "live prices": the project uses typical schedules.
- "Production-grade": it is a tested prototype.
- "Guarantees": results are estimates.
- Usage numbers you do not have.

---

## 13. What each agent skill means here (fallback if the skill system is unavailable)

| Skill | Intent to follow |
|---|---|
| using-agent-skills | Pick the skills relevant to the phase; load only those |
| spec-driven-development | Write down the spec before coding; here the master prompt is the spec |
| git-workflow-and-versioning | Small atomic commits, clear messages, no destructive history changes |
| ci-cd-and-automation | Automated checks on every push; reproducible pipelines |
| database-engineering | Constraints, indexes, migrations, transaction boundaries |
| test-driven-development | Tests first for pure logic; red-green-refactor |
| incremental-implementation | Thin slices, each verified |
| source-driven-development | Check official docs before using a library; cite them |
| api-and-interface-design | Stable contracts, validation, versioning, error format |
| security-and-hardening | Input validation, secrets handling, least exposure |
| observability-and-instrumentation | Structured logs, metrics for latency and errors |
| shipping-and-launch | Pre-launch checks, rollback, health checks |
| debugging-and-error-recovery | Find the root cause before patching |
| documentation-and-adrs | Record decisions and keep docs in step with code |
| code-review-and-quality | Review for correctness, readability, security |

---

## 14. Interview preparation

### 14.1 Thirty-second pitch

"When you book two separate flights, nobody protects you if the first one is late, and the advice online is just 'leave a few hours'. I built a tool that uses US on-time data to estimate how long a layover you need at a given airport and time of day, checks that its '95%' really holds on later days it hasn't seen, recommends the best second flight, and answers rules questions with citations. It runs in Docker and has an LLM front end that calls those pieces as tools."

### 14.2 Likely questions and answer outlines

1. **Why model the gap `D` instead of each delay?** Both flights are affected by the same airport conditions, so they are correlated; modelling the gap directly avoids wrong independence assumptions, and one model serves every transfer allowance.
2. **Why quantiles instead of a classifier?** Delay gaps are heavy-tailed; the traveller wants a buffer in minutes; quantiles answer every `T` with one model.
3. **Why gradient boosting and not a neural net?** Tabular, mixed features, modest data, fast and strong baseline; I did not benchmark a neural net, so I would not claim it is better.
4. **What is conformal calibration and why use it?** It uses held-out errors to adjust the quantile so coverage holds in finite samples under exchangeability, and it gave me a direct, testable check of "95% means 95%".
5. **What does it not guarantee?** It is marginal, not per airport or hour, and it assumes the future resembles the calibration period, so drift can break it.
6. **How did you avoid leakage?** Booking-time features only, date-based splits, aggregates from train only, calibration separate from test, and automated tests for each.
7. **Why date-based splits?** Real use predicts the future; random splits leak neighbouring days.
8. **What are the biggest limitations?** US domestic only, assumed transfer time, cancellations excluded (optimistic), three months only, observational data.
9. **How do you know the recommender works?** Offline evaluation on held-out real outcomes against three baselines with day-level bootstrap intervals; if intervals overlap I call it noise.
10. **How does retrieval work?** Vector search and full-text search fused with reciprocal rank fusion; exact terms and meaning both matter.
11. **How do you stop the LLM inventing facts?** Tools are the only source of numbers; a checker compares every number in the answer with tool outputs; citations are verified by checking the quote exists in the cited chunk; otherwise template fallback or abstention.
12. **What would you do with more time?** A day-of mode using live delays, more airports and seasons, an LLM-judge evaluation validated against human labels, and per-airport calibration.
13. **What went wrong?** (Prepare one real story: for example a leakage test caught, or coverage off on the test period.)
14. **How did you learn new tools?** Read the official docs for `google-genai`, pgvector and LightGBM's quantile objective, recorded the doc version in commits, and wrote tests against the behaviour.
15. **Why two databases?** Training data is large, serving data is small; free hosted databases have small limits; shipping the model files and small tables keeps production light and cheap.
16. **How would you scale it?** Move candidate generation to precomputed tables, add more airports and months, cache buffer lookups, and use a dedicated vector store if the corpus grows large.
17. **How would you monitor drift?** Track rolling coverage against realised outcomes after each new BTS month; recalibrate when it leaves a tolerance band.
18. **How does it relate to the company's product?** It follows the same pattern: understand what a person wants, retrieve and rank options, give reasons, remember preferences, and evaluate quality. The domain differs.

### 14.3 Honest answers to hard challenges

- *"Isn't this common?"* The techniques are standard; the specific application and the held-out calibration and recommender evaluation are the contribution, and I checked what exists before choosing it.
- *"Where is your real user feedback?"* State the true number of users and what you learned from them.

---

## 15. Commit and progress checklist

Before each commit: slice tests written and passing, practice check run, `make check` green, validation IDs named in the body, `docs/progress.md` updated, no secrets or data staged (`git status`). At each milestone: tag, run the validations of that phase again, and skim `git log` for one-commit-per-slice.

Example log shape (names will differ):

```
chore(repo): scaffold project structure and tooling
build(deps): pin dependencies and add import smoke test
build(docker): add compose skeleton with healthy postgres
ci: add lint and unit test workflow
test(fixtures): add deterministic synthetic flight generator
feat(data): inspect raw BTS files and record schema findings
feat(data): add time conversion utilities with edge-case tests
feat(db): add schema, indexes and migration runner
feat(data): load cleaned flights into postgres idempotently
feat(sql): build candidate connections with set-based join
feat(data): sample connections and assign date-based splits
...
```

---

## 16. Troubleshooting

| Symptom | Likely cause | What to do |
|---|---|---|
| Loader slow | Row-by-row inserts | Use `COPY`; drop and rebuild indexes after load |
| Out of memory in training | Too many rows or workers | Lower sample size; set `mem_limit` realistically; reduce threads |
| Layovers of ±24h | Midnight rollover bug | Re-run V-T2 and V-D7; check the rule on the offending rows |
| Test coverage far from target | Drift, small calibration set, leakage | Check for leakage first; then drift; never tune on test |
| Quantiles cross | Separate models | Sort per row; test V-M2 |
| API 500 after deploy | Missing env var or extension | Check logs; verify `vector` extension on the serving DB |
| Citation checker rejects good answers | Whitespace or case differences | Normalise both sides; keep exact-substring rule |
| LLM returns invalid JSON | Schema too loose | Tighten schema; use structured output; one retry |
| 429 from the LLM | Free-tier limits | Cache, reduce evaluation size, wait |
| `make` not found | Windows | Use the PowerShell scripts |
| Image too big | Unneeded files | Multi-stage build; `.dockerignore`; check dependency set |
| CI fails only in CI | Hidden dependency on local files | Run the pipeline from a clean clone locally |

---

## 17. What is verified and what is not

### 17.1 Seen in sources during research (✔)

- Separate tickets leave a protection gap; self-transfer advice is generic ([AirHelp](https://www.airhelp.com/en-int/blog/what-are-your-rights-for-self-connecting-flights/), [Kayak](https://www.kayak.com/news/self-transfer-flights/), [Kiwi](https://www.kiwi.com/stories/self-connecting-flights-a-fast-no-nonsense-survival-guide/)).
- A cited study says a 30-minute delay can cause 40% of self-connecting passengers to miss the onward flight ([Kayak UK](https://www.kayak.co.uk/news/self-transfer-flights/)).
- Airline-side missed-connection prediction exists ([arXiv 2111.01915](https://arxiv.org/pdf/2111.01915)); Heathrow transfer-time work exists ([Maryland Smith](https://www.rhsmith.umd.edu/research/how-shorten-long-airport-lines)).
- Conformal and quantile approaches for delay exist ([TRID](https://trid.trb.org/View/2698649), [IEOM 2026](https://ieomsociety.org/proceedings/barcelona2026/214.pdf), [arXiv 2601.00875](https://arxiv.org/pdf/2601.00875)).
- Knock-on delays are a large share of delays in Europe ([Business Travel News Europe](https://www.businesstravelnewseurope.com/Air-Travel/Half-of-delays-in-Europe-reactionary)).
- Airlines hold flights for connections in some programmes ([View from the Wing](https://viewfromthewing.com/missed-connections-why-some-airlines-hold-the-plane-for-you-but-others-wont/), [One Mile at a Time](https://onemileatatime.com/news/american-hold-flights-prevent-misconnects/)).
- BTS data: monthly releases, one-month flight-level download, about 600,000 flights per month ([BTS TranStats](https://transtats.bts.gov/DatabaseInfo.asp?QO_VQ=EFD), [library FAQ](https://transportation.libanswers.com/faq/154783), [BTS release](https://www.bts.gov/newsroom/air-travel-consumer-report-december-2024-full-year-2024-numbers)).

### 17.2 Not verified (⚠) — check before relying

- Exact BTS column names and the direct download URL; the latest posted month; file sizes.
- Whether Google Flights, Kiwi or others already provide calibrated per-airport buffers.
- The primary source of the "40% of passengers" figure.
- Current free-tier limits and extension support of the hosting providers; Hugging Face Space front-matter fields.
- Google Gemini free-tier model names, structured-output and function-calling syntax and limits.
- The exact LightGBM parameter names for quantile training in the installed version; pgvector operators and index options.
- The details of Romano et al.'s CQR paper and the RRF constant's source (the formulas above are the author's summary).
- The correct tolerance for block-time validation (10 minutes is a heuristic).
- Any statement that a neural network would not beat gradient boosting here (not benchmarked).

---

## 18. Reading list

- Conformalised quantile regression (Romano, Patterson, Candès, 2019) and the "gentle introduction to conformal prediction" by Angelopoulos and Bates — for §7.4.
- Reciprocal Rank Fusion (Cormack, Clarke, Büttcher, 2009) — for §7.6.
- LightGBM documentation: objectives and parameters (quantile).
- pgvector README: distance operators and index types.
- PostgreSQL documentation: full-text search, window functions, `COPY`.
- Google `google-genai` documentation: structured output and function calling.
- FastAPI documentation: dependencies, validation, testing with `httpx`.
- Docker documentation: multi-stage builds, healthchecks, Compose `depends_on` conditions.
- BTS TranStats documentation and technical reporting directives for the on-time data.
- The papers linked in §2.2.
