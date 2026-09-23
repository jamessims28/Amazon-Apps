# KidCost and FamJam Mobile Billing Boundary

Use Stripe for web/direct subscriptions.

For mobile store builds, normalize one backend entitlement such as `premium`, with providers such as:
- stripe
- apple
- amazon

Grant Premium only after server-side verification of the provider transaction/subscription.
