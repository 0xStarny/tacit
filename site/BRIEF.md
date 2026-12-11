# Tacit redesign: brief

Everything in `site/` is a design proposal for tacit.finance: a landing page with three switchable proposals per
section, an app, docs and a brand page. It is static HTML/CSS/JS, served from `site/` as the root
(`python -m http.server 4933 --directory site`). All paths are relative so it also works from any sub-folder.

## The idea

Tacit means *understood without being said*. The product hides amounts behind zero-knowledge proofs while
everyone can still check that the books balance. The brand borrows from the world that has always done this on
paper: **security printing**. The inside of a bank envelope is printed with a dense tint pattern so nobody can read
the cheque through the paper. The cheque is there, it is valid, you just cannot read it.

So the one memorable thing is **the seal**: wherever an amount is private, it is drawn as a patch of security tint
(`.seal`, fine crossing lines in envelope blue) the width of the digits it hides. Everyone sees that a value exists
and is proven; only the key holder reads it. Spend boldness there and keep everything else quiet.

## Tokens (assets/tokens.css)

| Name | Hex | Role |
| --- | --- | --- |
| `--paper` | `#F2F3F5` | page background, cool grey (never cream, never warm) |
| `--white` | `#FFFFFF` | raised surfaces: the app card, sheets, tables |
| `--ink` | `#0D1424` | text, blue-black like banknote ink |
| `--night` | `#0F1A33` | dark sections, envelope navy |
| `--night-2` | `#17244A` | raised surfaces on night |
| `--tint` | `#4A5D94` | the security tint lines |
| `--signal` | `#F7931A` | Bitcoin orange: the primary action and anything that is *yours* |

Greys: `--ink-2 #465066`, `--ink-3 #7A8296`, `--line #D9DCE3`. On night: `--n-ink #EEF1F7`, `--n-ink-2 #A9B2C7`, `--n-line #273459`.
Asset colours: BTC `#F7931A`, ETH `#627EEA`, USD `#1F9D6B`.

Type: **Switzer** (Fontshare) for everything, **Geist Mono** only for addresses, hashes, ids and code (never for labels).
Scale: 13 / 15 / 17 (body) / 21 / 28 / 36 / 48 / 64 / 88. Display 600 weight, tracking -0.035em; body 400.
Radii: boxes 10px, buttons 8px, small 6px. Surfaces are flat colours (aplats); contrast comes from clear steps
between paper, white and night, not from shadows or gradients.

Layout: a 1160px container (`.wrap`), ~140px of margin at 1440. Content mostly centred on the axis, but paragraphs
are left-aligned inside their block. Section headers are stacked (title full width, one line on desktop, then the
text). Section padding `var(--sec)`. Mobile down to 360px.

## Logo

The mark is a disc split in two along its equator, the halves slid apart: **one note, two chains**, and a seal that
is broken only by its owner. Top half ink, bottom half signal orange. Wordmark: `tacit` lowercase, Switzer 600,
tight. Private assets reuse the split disc in their own colour (TAC ink/orange, cBTC orange, tETH blue, cUSD green);
public assets (BTC, ETH, USDT) are whole discs. Files in `assets/logo/` and `assets/tokens/`.

## House rules (non-negotiable, from the client)

Never, anywhere, in visible text, markup decoration or meta:
1. arrows in buttons, links or CTAs (no →, ↗, chevrons, arrow icons). A "go" affordance is underline or colour.
2. dot grids, dotted patterns, dotted separators.
3. eyebrows: small uppercase labels above titles. No uppercase tracked labels at all.
4. cream, beige, warm off-white, paper or sand backgrounds.
5. one word in italic or serif inside a headline.
6. sparkles or star icons.
7. everything in rounded cards with border and shadow. Vary the layout: rows, splits, bands, tables.
8. the words "simple", "simply", "simplify".
9. decorative numbering (01 / 02 / 03). Numbers only for a true sequence, and even then prefer words.
10. little coloured status dots (green "live" dot, pulsing dot, round bullets). Status is text.
11. blurred gradient blobs, glows, halos, aurora.
12. Instrument Serif or any trendy serif.
13. coloured bars on the left edge of cards, quotes or alerts.
14. the row of three feature columns (icon + title + text). No reflex grids of three equal cards.
15. pills, badges, chips, rounded tags.
16. the words "real", "really", "truly", "authentic", "genuine" (French "vrai").
17. invented numbers: no fake stats, testimonials, user counts, TVL, logos or activity. Only the facts below.
18. two-word choppy slogans ("Fast. Private. Yours."). Write normal sentences.
19. fade-in or slide-up on scroll.
20. pixel effects, dithering, text that resolves in pixels, scrambling digits.

Also: no em dashes or en dashes as punctuation (use commas, colons, full stops, parentheses). Never write "crypto",
"Web3" or "DeFi" in visible text or meta: say private finance, onchain finance, digital assets, stablecoins.
No text on an animated background: art and text live in separate zones. No highlighted/marker text, no box with a
coloured ring, no card inside a card. Headlines are short structural labels or one plain sentence, sentence case.
Copy is short and neutral: the fact, then what happens next. Tickers keep their names (TAC, tETH, cBTC, cUSD).

## Facts you may use (all from the repository)

- Tacit is a Bitcoin metaprotocol for tokenization and confidential finance on Bitcoin, with a zero-knowledge bridge
  to a confidential zone on Ethereum. Assets are issued and moved in Taproot envelopes.
- Amounts are hidden by Pedersen commitments and range proofs (Bulletproofs+). Conservation is proven by a kernel
  signature. Any indexer running the spec reaches the same state from the chain alone. Recipients recover credits
  from their key alone.
- Live on Ethereum mainnet since 2026-09-18 (deploy block 25998736). First Bitcoin-native AMM pool live
  2026-09-25. The Tacit chain, a zk-rollup for private TAC payments settled on Ethereum, is live on mainnet.
- One tacit1 ID for both chains, from an Ethereum wallet, a Bitcoin wallet, a passkey or an imported key. Every
  balance recovers from your key plus chain data.
- On Bitcoin: issue assets with hidden or fair-launch supply; transfer confidentially; atomic offers (sell an asset
  for BTC in one transaction); bids a watchtower fills while the buyer is offline; a native AMM with routes over up
  to four pools and batch clearing at a uniform price; LP farms; lock BTC at your own address for cBTC; Bitcoin-signed
  calls into Ethereum.
- In the confidential pool on Ethereum: wrap ETH or ERC-20s into notes, transfer privately, unwrap to any address;
  confidential AMM (swaps, routes, uniform-price batches, liquidity); pay by stealth (one-time key, sender can refund
  if unclaimed); borrow cUSD against cBTC; earn farm rewards in wTAC; any op relayed without gas, the relayer's fee
  bound inside the proof; anyone can prove and settle their own ops.
- The Tacit chain: hold and send TAC privately, each payment proved on the payer's device, each block one SP1 proof
  checked on Ethereum. Shield TAC from an Ethereum wallet with no ETH needed. A payment costs about a cent of TAC and
  lands in about a minute. Leaders lock 1,000 TAC for a seat and take turns. A forced queue on Ethereum takes any
  spend no leader takes.
- Between chains: a full proof-of-work Bitcoin header relay feeds an SP1 guest; roots accepted after 24
  confirmations. Bridge burn on Bitcoin paying only BTC. Fast lane spends a bound Bitcoin note directly on Ethereum.
  Ethereum to Bitcoin via an SP1 light-client proof verified recursively. One note, two chains: the same secp256k1
  Pedersen commitment on both sides. No multisig, federation or attestor set signs a bridge message.
- Three SP1 programs (settle guest, Bitcoin reflection guest, Ethereum reflection guest) plus the Tacit chain's block
  program. Each pinned by ELF hash to an immutable verifying key; each rebuilds byte for byte.
- The pool, router and guests are immutable: no proxy, no upgrade path, no pause switch, no admin key over escrow,
  exits or payouts. The periphery (CollateralEngine, FarmManager) is governed by a 2-of-5 ops multisig with a one-hour
  delay, within on-chain bounds. cBTC escrow ratio 1.5x (wstETH). cUSD: 150% mint, 130% liquidation.
- Hidden: amounts, which owned note a pool spend consumes, stealth recipients, trade sizes in prover-blind batches.
  Public: Bitcoin addresses and the transaction graph, asset ids on Bitcoin, the pool's deposit and withdrawal
  boundary, AMM reserves and their changes, CDP position amounts (owner unlinkable).
- You trust: Bitcoin and Ethereum consensus, SP1 and Groth16 soundness, the sp1-helios sync committee, the
  ceremonies (only for circuits that use them), price feeds for cUSD and cBTC escrow. You don't trust: relayers, the
  hosted API or IPFS gateways. Liveness only depends on someone proving; anyone can.
- Ceremony for the EVM pool key: 176 contributions from 120 keys on 26 and 27 September 2026, sealed with Bitcoin
  block 968,840. Private ETH (EVM pool) live on Ethereum, Base and Robinhood Chain at the same addresses; a private
  transfer costs about 340k gas.
- TAC: 21,000,000 fixed supply, issued once on Bitcoin (genesis block 948242, 2026-05-07) with zero mint authority.
  ERC-20 on Ethereum minted only by the pool. 14,000+ wallets airdropped across both chains. No sale or VC. Governs:
  holders vote, the ops multisig carries out. A tenth of the relay's fee income funds TacBuyback. Holding TAC lowers
  the private exit fee (0.30% down to 0.25 / 0.20 / 0.15% at 100 / 1,000 / 10,000 TAC).
- Assets: TAC (private money born on Bitcoin), tETH (ETH 1:1, earns privately on either chain), cBTC (your bitcoin
  private on Ethereum, 1:1 with BTC you lock, your key, no custodian), cUSD (a dollar backed by bitcoin; no bitcoin
  sold to borrow, nobody can tie the loan to you, repay any time).
- Addresses: ConfidentialPool `0x000000000Ed1eabD231Be41d93b719056F7febFC`, TAC ERC-20
  `0xA1313eb9f3A445606D9583bcAc3ebeB56a858279`, TAC asset id
  `0xf0bbe868af10c6c67652a99709bf32048d1aa7194efe3e9a1ef1bde43f94762b`, EVM pool `0x000000c2A20657CE25f2Ba99737933D031AFBEE9`.
- Integrations: zFi (extensions), WNS (a .wei name for your tacit1 ID), nani (agentic wallet). Press: Bankless,
  "Tacit: A New Take on Confidential Bitcoin DeFi" (keep the title as quoted, it is a proper noun).
- Links: app tacit.finance, whitepaper /tacit-v1, Secret Sats paper /secret-sats, source github.com/src-company/tacit,
  SPEC.md, SECURITY.md, audit/AUDITS.md, X @tacitfi, Discord, DefiLlama, ETHBeat, stats /weld/stats/, nodes /nodes/.

## How the landing is put together

- `src/page.html` is the shell (head, nav, `<!-- sections -->` marker). `build.py` writes `index.html` by inserting
  every `src/sections/<key>.html` in the order of `SECTIONS` in `build.py`, and concatenates `src/sections/*.css` into
  `assets/sections.css` and `src/sections/*.js` into `assets/sections.js`. Run `python site/build.py` after edits.
- A section file holds exactly one `<section class="sec" id="<key>" data-section="<key>" data-label="<Label>">` with
  three children `<div class="v" data-v="1" data-tone="paper|white|night">`, `data-v="2"`, `data-v="3"`.
  `data-tone` tells the nav which colour sits under it.
- CSS: scope everything under `#<key>` with native nesting, e.g. `#hero { [data-v="2"] { .title { ... } } }`. Use the
  tokens and base classes from `assets/tokens.css`; do not redefine them.
- JS: one IIFE per section file. `assets/switcher.js` shows one variant at a time and fires
  `document.dispatchEvent(new CustomEvent('tacit:show', {detail:{section, v, el}}))` whenever a variant becomes
  visible (also on load). Start canvases there and stop them when another variant is shown. Honour
  `prefers-reduced-motion`.
- The switcher adds a small control to each section (and a global panel, keys 1/2/3 switch the section in view, H hides
  the controls). Picks persist in localStorage and in the URL (`?hero=2&privacy=3`).
