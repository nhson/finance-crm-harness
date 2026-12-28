# An ambiguous Person match creates a new Person flagged for review

Incoming leads match an existing Person by normalised phone (+84), then national ID. When more than one Person matches, or phone and ID point to different People, we create a new Person marked needsReview instead of guessing. A wrong merge would show one customer's balances to another, which is worse than a duplicate a human can merge later.

## Update, Dec 3, 2026

`nationalId` stays unique, so the CRM never holds two People with one CCCD. When the national ID already belongs to another Person, the flagged new Person is created **without** it, and its reviewNote says which kind of match conflicted (never the ID itself) so the reviewer can find and merge the two.

A phone match whose Person already holds a different national ID from the request's is also ambiguous: two people sharing a phone (often family) must not be merged. The new Person keeps the request's national ID, which is free.

Email is not an identity: Twenty's default unique constraint on a Person's email is turned off by `make apply`, so family members can share an address. For the ETL, a matched Person who already holds a different customer ID is another customer, so that match is ambiguous too.
