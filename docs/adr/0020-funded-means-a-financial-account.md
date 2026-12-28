# A deal is Funded only with its Financial Account

A deal moves to Funded when its new Financial Account arrives in the Daily Extract (SA-47). The match is the same Person and product type, on an open deal at Application or later that was created on or before the account's opening date. If exactly one deal and one account fit, they are linked and the deal moves. Otherwise a manager gets a Task to choose. Sales officers can no longer choose Funded; managers can, by picking the account.

## Considered Options

- **Match only deals at Approved.** Rejected: until the lending system sends application statuses, many deals will be behind when the account arrives.
- **Let officers mark Funded by hand.** Rejected: "won" would then not mean that money was lent.

## Consequences

- Won deals are known a day late, with the Daily Extract.
- The match runs as a scheduled scan of open deals, not on each account created, because an extract writes up to 500 accounts at once.
