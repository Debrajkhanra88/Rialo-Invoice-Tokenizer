<p align="center">
  <img src="assets/rialo-logo.png/Rialo.jpeg" alt="Rialo logo" width="320" />
</p>

# Rialo Invoice Tokenizer 🚀

> **On-chain settlement rail for Rialo's invoice financing stack**

## Overview

`rialo-invoice-tokenizer` is the Solana Anchor program that powers Rialo's real-world asset (RWA) pipeline. Rialo's back office pushes approved invoices into this program, which mints SPL tokens that mirror the outstanding receivables and exposes webhook hooks Rialo uses for status syncing, nudging, and settlement reporting.

The goal is to keep Rialo's operational tooling unchanged while adding an auditable, composable ledger on Solana. Every instruction in the program is mapped to a Rialo workflow—invoice onboarding, client engagement, and payment confirmation—so the blockchain state is always in lockstep with the Rialo dashboard and API.

## How it plugs into Rialo

- **Invoice ingestion**: Rialo's approval engine calls `tokenize_invoice` with the same payload used in the Rialo dashboard, including canonical invoice IDs and client contact details.
- **Liquidity enablement**: The minted SPL tokens are referenced by Rialo's marketplace UI to present fractional ownership opportunities to Rialo investors.
- **Client nudges**: Back office teams trigger `nudge_client` through Rialo's admin panel; the resulting webhook event feeds Rialo's notification service and CRM.
- **Payment clearing**: When Rialo reconciles funds, the `mark_paid` instruction updates the on-chain record and fires a Rialo webhook so downstream systems (treasury, analytics) stay aligned.
- **Rialo observability**: Anchor events and the `InvoiceRWA` PDA are indexed by Rialo's data warehouse for reporting, SLA tracking, and compliance evidence.

## Feature highlights

- **Rialo-native invoice lifecycle**: Mirrors Rialo invoice schemas and status transitions on-chain.
- **Split-settlement ready**: SPL mints can be routed to Rialo liquidity pools or custodian wallets.
- **Bidirectional sync**: Webhook scaffolding matches Rialo's event bus contracts for tokenization and payment confirmations.
- **Client engagement support**: On-chain nudge counters feed Rialo's reminders and escalation playbooks.
- **Anchor + Solana primitives**: Implements Rialo logic with deterministic PDAs and access controls.

## System architecture

### Core components

1. **InvoiceRWA account**: The single source of truth for Rialo invoices and their SPL mint references.
2. **Tokenization instruction**: Mint orchestration that mirrors Rialo's receivables onboarding flow.
3. **Payment management**: Status transitions and timestamps used by Rialo settlement dashboards.
4. **Client engagement hooks**: `nudge_client` logging that fuels Rialo's notifications pipeline.
5. **Webhook emitters**: Event payloads designed for Rialo's webhook consumer service.

### Repository layout

```
rialo-invoice-tokenizer/
├── programs/
│   └── rialo-invoice-tokenizer/
│       ├── Cargo.toml
│       └── src/
│           └── lib.rs          # Main program logic
├── tests/
│   └── rialo-invoice-tokenizer.ts  # Comprehensive test suite
├── Anchor.toml                 # Anchor configuration
└── README.md                   # This file
```

## Installation

### Prerequisites

- Rust (latest stable)
- Solana CLI
- Anchor Framework
- Node.js and Yarn
- Git

### Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Debrajkhanra88/rialo-invoice-tokenizer.git
   cd rialo-invoice-tokenizer
   ```

2. **Install dependencies**
   ```bash
   yarn install
   ```

3. **Build the program**
   ```bash
   anchor build
   ```

4. **Run tests**
   ```bash
   anchor test
   ```

## Rialo workflows

### Tokenizing an invoice (Rialo approval flow)

```typescript
// Tokenizing an invoice
const invoiceData = {
  invoiceId: "INV-001-2024",
  amount: new anchor.BN(1000000), // 1 USDC (6 decimals)
  currency: "USDC",
  dueDate: new anchor.BN(Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60),
  clientAddress: "client@rialo.com"
};

await program.methods
  .tokenizeInvoice(invoiceData)
  .accounts({
    invoiceRwa: invoiceRwaPDA,
    mint: mintPDA,
    authority: authority.publicKey,
    systemProgram: SystemProgram.programId,
    tokenProgram: TOKEN_PROGRAM_ID,
    rent: anchor.web3.SYSVAR_RENT_PUBKEY,
  })
  .signers([authority])
  .rpc();
```

### Marking invoice as paid (Rialo reconciliation)

```typescript
// Marking invoice as paid
await program.methods
  .markPaid()
  .accounts({
    invoiceRwa: invoiceRwaPDA,
    authority: authority.publicKey,
  })
  .signers([authority])
  .rpc();
```

### Nudging client for payment (Rialo escalation)

```typescript
// Nudging client for payment
await program.methods
  .nudgeClient("Please pay your invoice ASAP!")
  .accounts({
    invoiceRwa: invoiceRwaPDA,
    authority: authority.publicKey,
  })
  .signers([authority])
  .rpc();
```

## API Reference

### Functions

#### `tokenize_invoice(invoice_data: InvoiceData)`

Tokenizes an invoice into an SPL token.

**Parameters:**
- `invoice_data`: Invoice information including ID, amount, currency, due date, and client address

**Accounts:**
- `invoice_rwa`: The invoice RWA account (PDA)
- `mint`: The SPL token mint account (PDA)
- `authority`: The authority signing the transaction
- `system_program`: Solana system program
- `token_program`: SPL token program
- `rent`: Rent sysvar

#### `mark_paid()`

Marks an invoice as paid.

**Accounts:**
- `invoice_rwa`: The invoice RWA account (PDA)
- `authority`: The authority signing the transaction

#### `nudge_client(message: String)`

Sends a nudge to the client for payment.

**Parameters:**
- `message`: The nudge message to send

**Accounts:**
- `invoice_rwa`: The invoice RWA account (PDA)
- `authority`: The authority signing the transaction

### Data Structures

#### `InvoiceRWA`

```rust
pub struct InvoiceRWA {
    pub invoice_id: String,           // Unique invoice identifier
    pub amount: u64,                  // Invoice amount in smallest unit
    pub currency: String,             // Currency code (e.g., "USDC")
    pub due_date: i64,                // Unix timestamp of due date
    pub client_address: String,       // Client contact information
    pub status: InvoiceStatus,        // Current status
    pub created_at: i64,              // Creation timestamp
    pub updated_at: i64,              // Last update timestamp
    pub paid_at: Option<i64>,         // Payment timestamp
    pub nudge_count: u8,              // Number of nudges sent
    pub last_nudge: Option<i64>,      // Last nudge timestamp
    pub mint: Pubkey,                 // Associated SPL mint
    pub authority: Pubkey,            // Authority public key
}
```

#### `InvoiceStatus`

```rust
pub enum InvoiceStatus {
    Tokenized,    // Invoice has been tokenized
    Paid,         // Invoice has been paid
    Cancelled,    // Invoice has been cancelled
}
```

## Testing

The project includes comprehensive tests with mock webhook integration:

```bash
# Run all tests
anchor test

# Run specific test
yarn test tests/rialo-invoice-tokenizer.ts
```

### Test Coverage

- ✅ Invoice tokenization
- ✅ Payment marking
- ✅ Client nudging
- ✅ Status validation
- ✅ Mock webhook integration
- ✅ SPL token integration
- ✅ Error handling

## Webhook integration

Rialo consumes webhook payloads from every state change. The examples below mirror the objects Rialo broadcasts on its internal event bus and can be extended to hit Rialo's staging or production webhook endpoints.

### Tokenization Webhook

```json
{
  "event": "invoice.tokenized",
  "data": {
    "invoiceId": "INV-001-2024",
    "amount": "1000000",
    "currency": "USDC",
    "status": "tokenized",
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

### Payment Confirmation Webhook

```json
{
  "event": "invoice.paid",
  "data": {
    "invoiceId": "INV-001-2024",
    "status": "paid",
    "paidAt": "2024-01-01T00:00:00Z",
    "timestamp": "2024-01-01T00:00:00Z"
  }
}
```

## Deployment

See `DEPLOYMENT.md` for the latest devnet program ID and verification proofs.

### Local development

```bash
# Start local validator
solana-test-validator

# Deploy to localnet
anchor deploy
```

### Devnet deployment

```bash
# Switch to devnet
solana config set --url devnet

# Deploy to devnet
anchor deploy --provider.cluster devnet
```

### Mainnet deployment

```bash
# Switch to mainnet
solana config set --url mainnet-beta

# Deploy to mainnet
anchor deploy --provider.cluster mainnet
```

## Front-end animation snippet

Rialo's product team uses the `GlareHover` micro-interaction from Reactbits to animate logo cards inside customer-facing dashboards. To scaffold the same effect in a React (shadcn/ui) workspace, run:

```bash
npx shadcn@latest add https://reactbits.dev/r/GlareHover-JS-CSS
```

Reference the generated component within your marketing or onboarding page and point the `img` source at `assets/rialo-logo.png/Rialo.jpeg` to mirror the README banner.

Example usage after running the command:

```tsx
import { GlareCard } from "@/components/glare-hover";

export function RialoGlareLogo() {
  return (
    <GlareCard className="max-w-xs">
      <img
        src="/assets/rialo-logo.png/Rialo.jpeg"
        alt="Rialo logo"
        className="w-full rounded-xl"
      />
    </GlareCard>
  );
}
```

## Security Considerations

- **Authority Management**: Only authorized accounts can perform operations
- **Status Validation**: Prevents invalid state transitions
- **PDA Security**: Uses Program Derived Addresses for account security
- **Input Validation**: Validates all input parameters
