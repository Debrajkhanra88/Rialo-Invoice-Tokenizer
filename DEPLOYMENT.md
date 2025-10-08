# Rialo Invoice Tokenizer - Devnet Deployment

## Deployment Information

**Date:** 2025-10-07  
**Network:** Solana Devnet  
**Program ID:** `HfBNYgbxPc1GYDf78129QcCwMbeFgHuz4ttC5ZC9KFL5`

## Deployment Details

- **Cluster:** https://api.devnet.solana.com
- **Upgrade Authority:** 8QstDjgBqgdJWw1sPDLEaE5dX4hHb5ehUTgoKg9NJcEU
- **Deployment Signature:** 3ytNpu3xXfczGk5Nw2DAdH59awdPxHyc5CjNBzdUrFqcZudY8MiLbMqrKWppdwKs8j2baejppET3kCpErV3omqDP

## Program Features

The deployed program includes the following instructions:
- `tokenize_invoice` - Tokenize an invoice as an RWA
- `mark_paid` - Mark an invoice as paid
- `nudge_client` - Send payment reminder to client

## Verification

You can verify the deployment on Solana Explorer:
https://explorer.solana.com/address/HfBNYgbxPc1GYDf78129QcCwMbeFgHuz4ttC5ZC9KFL5?cluster=devnet

## Configuration

The program ID has been updated in:
- `Anchor.toml` (devnet section)
- `programs/rialo-invoice-tokenizer/src/lib.rs` (declare_id macro)
