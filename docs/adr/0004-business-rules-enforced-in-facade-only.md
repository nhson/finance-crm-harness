# Business rules are enforced in the API facade, not on Twenty's screens

The free edition of Twenty does not enforce validation rules (see the update below), so rules such as "Qualified needs a product and amount" (SA-42) or "closing needs a reason" (SA-43, CS-38) are enforced only for writes through our facade. Staff editing on screen are guided by training and "missing data" views. We rejected custom front-end work or forking Twenty as too costly for the MVP; revisit if missing-data views show the rules are routinely broken.

## Update, Dec 3, 2026 (spike S8)

Twenty does have validation rules (`defineValidationRule`, which can check transitions with `previous.stage`), but self-hosted v2.65.0 enforces them only with the enterprise `VALIDATION_RULES` entitlement. Without it, they are stored and ignored. The decision stands for the free edition. If the Organization plan is bought (see ADR 0006), SA-42, SA-43 and CS-38 can move onto the screen as validation rules.
