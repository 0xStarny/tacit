# App structure

The live app has 8 sections, about 30 tabs and a menu of 11 more pages. Most of them are the same few actions seen
from different doors ($TAC > Bridge, Bridge > Bitcoin and Ethereum, Bridge > Fast TAC, $TAC > Fast bridge...).
Here every action lives once, in one box, and every page is one box (or one list).

## Menu

| Menu | Opens | Box tabs, and what sits beside the box |
|---|---|---|
| Trade | `#/trade` | Swap, Shield, Bridge |
| Portfolio | `#/portfolio` | Send, Request, Claim link; beside it, what you hold and one row of main buttons (Send, Request, Swap, Deposit, Bridge) |
| Earn | `#/earn` | one box per way; beside it, the four ways side by side with what goes in and what comes back: Stake TAC, Add liquidity, Run a provider, Claim rewards |
| Borrow | `#/borrow` | Against BTC, Against TAC; beside it, the loan now and after, room before liquidation, the market's terms |
| TAC | `#/tac` | Buy, Sell, Bridge, Shield; beside it, price and chart, governance (Proposals, Delegate, Propose), what TAC is for |
| More | Etch, Addresses, Build, Assets, Docs, Brand, Source |

## Where each live page went

| tacit.finance | Here |
|---|---|
| Portfolio | Portfolio |
| $TAC > Price | TAC |
| $TAC > Shield, Tacit chain | TAC > Shield, or Trade > Shield |
| $TAC > Stake, DeFi > Stake | Earn > Stake TAC |
| $TAC > Bridge, Bridge > Overview, Bridge > Bitcoin and Ethereum | TAC > Bridge, or Trade > Bridge |
| $TAC > Fast bridge, Bridge > Fast TAC | TAC > Bridge, speed Fast |
| $TAC > Manage, Bridge > Bitcoin notes | Trade > Bridge, "Your Bitcoin notes" |
| $TAC > Vote, Govern | TAC > Governance |
| DeFi > Swap | Trade > Swap |
| Bridge > BTC and ETH swap | Trade > Swap (BTC to ETH picks the provider route) |
| DeFi > Farm | Earn > Add liquidity |
| Bridge > Providers | Earn > Run a provider |
| Pay > Send, Pay pool | Portfolio > Send |
| Pay > Request | Portfolio > Request |
| Pay > Claim links | Portfolio > Claim link |
| Borrow > Against BTC / Against TAC | Borrow |
| Rewards | Earn > Claim rewards |
| Assets | More > Assets |
| Etch | More > Etch |
| Shop, FACE | More > Addresses |
| Prove, Tasks, Praxis, Crowd | More > Build |
| Q-Day | Account menu > Quantum-safe key |

Old addresses (`#/tac/price`, `#/defi/swap`, `#/pay/send`, `#/vote`, `#/chains/fast`...) redirect to their new place.

## Borrow, read as a CDP

Both markets are collateralised debt positions, laid out the way lending apps show them: the box sets collateral and
debt with a loan-to-value slider (its zones: safe, high risk or open to redemption, liquidation; a line at the
maximum); the panel beside it shows the loan now and after, the liquidation price, how far the price can fall before
it, and the market's fixed terms. Every figure comes from the deployed parameters (150% to mint and 130% to liquidate
for cUSD; 350%, 400% and 200% for TAC vaults, 1% fee once) and live public prices.

## Rules for every page

- One action box per page, 2 to 4 tabs in its head. What helps decide sits in boxes beside it, never inside it.
- Labels of one or two words. At most one short line under the main button.
- Every explanation goes in a `?` bubble next to the label it explains.
- No figure that is not live or fixed by the code. Prices come from public market data (CoinGecko, DexScreener,
  GeckoTerminal); what only tacit.finance can read (APYs, proposals, balances) shows "Live on tacit.finance".
