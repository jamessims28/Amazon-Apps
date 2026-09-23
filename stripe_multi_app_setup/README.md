# LMH Stripe Setup - LandHaul, KidCost, FamJam

This package automates Stripe resource creation for three separate products under one Stripe account.

## LandHaul
- Marketplace webhook configuration
- Destination-charge model
- Platform fee percentage
- Payment, refund, dispute, account, capability, and payout events
- Real property owners still complete Stripe Connect onboarding/KYC

## KidCost
- KidCost Premium product
- Monthly web subscription price
- Annual web subscription price
- Subscription lifecycle webhook

## FamJam
- FamJam Premium product
- Monthly web subscription price
- Annual web subscription price
- Subscription lifecycle webhook

## Mobile billing boundary
KidCost and FamJam are digital apps. Use this Stripe configuration for web/direct billing. Mobile builds should keep digital-feature purchasing compatible with Apple In-App Purchase and Amazon IAP requirements.

LandHaul pays for a real-world parking service, so Stripe is appropriate for that transaction flow.

## Run
1. Install Node.js 20+.
2. Extract this ZIP and open Terminal/PowerShell in the folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env`.
5. Put your Stripe test secret key in `.env` locally. Do not paste it into chat.
6. Enter KidCost/FamJam monthly and annual prices in cents.
7. Run `npm run validate`.
8. Run `npm run setup:test`.
9. Verify products, prices, and webhook endpoints in Stripe Dashboard.

## Live mode
After Stripe activates live payments and test mode is verified:
- Replace the local test key with your live key.
- Confirm all webhook URLs are real public HTTPS endpoints.
- Run `npm run setup:live`.

The script refuses to run live mode with a test key and refuses test mode with a live key.

## Never expose
- Stripe secret keys
- Webhook signing secrets
- Connected-account credentials

Store secrets in AWS Secrets Manager or another secure deployment secret store.
