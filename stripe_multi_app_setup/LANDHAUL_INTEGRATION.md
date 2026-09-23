# LandHaul Stripe Integration

Use Stripe Connect destination charges for each parking reservation:

- Driver pays reservation amount.
- LandHaul collects an application/platform fee.
- Remaining funds are routed to the verified property-owner connected account.
- Confirm reservations from verified Stripe webhooks, not client-side success screens.
- Hold payouts/refunds appropriately during disputes.
