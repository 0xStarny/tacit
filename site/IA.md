# App structure

The live app has 8 sections, about 30 tabs and a menu of 11 more pages. Most of them are the same few actions seen
from different doors ($TAC > Bridge, Bridge > Bitcoin and Ethereum, Bridge > Fast TAC, $TAC > Fast bridge...).
Here every action lives once, in one box, and every page is one box (or one list).

## Menu

| Menu | Opens | Box tabs |
|---|---|---|
| Trade | `#/trade` | Swap, Shield, Bridge |
| Pay | `#/pay` | Send, Request, Link |
| Earn | `#/earn` | Stake, Farm, Provide (and Rewards, its own page) |
| Borrow | `#/borrow` | Against BTC, Against TAC |
| TAC | `#/tac` | Buy, Sell (with the chart beside it) |
| More | Vote, Etch, Addresses, Build, Assets, Docs, Brand, Source |
| Portfolio (right) | `#/portfolio` | a list, not a box |

## Where each live page went

| tacit.finance | Here |
|---|---|
| Portfolio | Portfolio |
| $TAC > Price | TAC |
| $TAC > Shield, Tacit chain | Trade > Shield (TAC preset) |
| $TAC > Stake, DeFi > Stake | Earn > Stake |
| $TAC > Bridge, Bridge > Overview, Bridge > Bitcoin and Ethereum | Trade > Bridge (the route is picked in the box) |
| $TAC > Fast bridge, Bridge > Fast TAC | Trade > Bridge, speed Fast |
| $TAC > Manage, Bridge > Bitcoin notes | Trade > Bridge, "Your notes" |
| $TAC > Vote, Govern | Vote |
| DeFi > Swap | Trade > Swap |
| Bridge > BTC and ETH swap | Trade > Swap (BTC to ETH picks the provider route) |
| DeFi > Farm | Earn > Farm |
| Bridge > Providers | Earn > Provide |
| Pay > Send, Pay pool | Pay > Send |
| Pay > Request | Pay > Request |
| Pay > Claim links | Pay > Link |
| Borrow > Against BTC / Against TAC | Borrow |
| Rewards | Earn > Rewards |
| Assets | More > Assets |
| Etch | More > Etch |
| Shop, FACE | More > Addresses |
| Prove, Tasks, Praxis, Crowd | More > Build |
| Q-Day | Account menu > Quantum-safe key |

Old addresses (`#/tac/shield`, `#/defi/swap`, `#/chains/fast`...) redirect to their new place.

## Rules for every page

- One box per page, 2 to 4 tabs in its head. The box is the title (the page h1 is for screen readers).
- Labels of one or two words. At most one short line under the main button.
- Every explanation goes in a `?` bubble next to the label it explains.
- No figure that is not live or fixed by the code. Live figures show "Live on tacit.finance" in a bubble.
