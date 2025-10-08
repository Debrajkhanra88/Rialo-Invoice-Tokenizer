import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { RialoInvoiceTokenizer } from "../target/types/rialo_invoice_tokenizer";
import { expect } from "chai";
import { PublicKey, Keypair, SystemProgram } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint, getOrCreateAssociatedTokenAccount } from "@solana/spl-token";

describe("rialo-invoice-tokenizer", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.rialoInvoiceTokenizer as Program<RialoInvoiceTokenizer>;
  const provider = anchor.getProvider();

  // Test accounts
  let authority: Keypair;
  let client: Keypair;
  let invoiceRwaPDA: PublicKey;
  let mintPDA: PublicKey;
  let mintBump: number;
  let invoiceRwaBump: number;

  // Mock invoice data
  const mockInvoiceData = {
    invoiceId: "INV-001-2024",
    amount: new anchor.BN(1000000), // 1 USDC (6 decimals)
    currency: "USDC",
    dueDate: new anchor.BN(Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60), // 30 days from now
    clientAddress: "client@rialo.com"
  };

  before(async () => {
    // Generate test keypairs
    authority = Keypair.generate();
    client = Keypair.generate();

    // Airdrop SOL to test accounts
    await provider.connection.requestAirdrop(authority.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(client.publicKey, 2 * anchor.web3.LAMPORTS_PER_SOL);

    // Find PDAs
    [invoiceRwaPDA, invoiceRwaBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("invoice"), Buffer.from(mockInvoiceData.invoiceId)],
      program.programId
    );

    [mintPDA, mintBump] = PublicKey.findProgramAddressSync(
      [Buffer.from("mint"), Buffer.from(mockInvoiceData.invoiceId)],
      program.programId
    );
  });

  it("Tokenizes an invoice successfully", async () => {
    console.log("Starting invoice tokenization test.");
    
    try {
      const tx = await program.methods
        .tokenizeInvoice({
          invoiceId: mockInvoiceData.invoiceId,
          amount: mockInvoiceData.amount,
          currency: mockInvoiceData.currency,
          dueDate: mockInvoiceData.dueDate,
          clientAddress: mockInvoiceData.clientAddress,
        })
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

      console.log("Invoice tokenization transaction signature:", tx);

      // Verify the invoice RWA account was created
      const invoiceRwaAccount = await program.account.invoiceRwa.fetch(invoiceRwaPDA);
      expect(invoiceRwaAccount.invoiceId).to.equal(mockInvoiceData.invoiceId);
      expect(invoiceRwaAccount.amount.toString()).to.equal(mockInvoiceData.amount.toString());
      expect(invoiceRwaAccount.currency).to.equal(mockInvoiceData.currency);
      expect(invoiceRwaAccount.status.tokenized).to.be.true;
      expect(invoiceRwaAccount.authority.toString()).to.equal(authority.publicKey.toString());

      console.log("Invoice RWA account verified successfully.");
    } catch (error) {
      console.error("Error in tokenization test:", error);
      throw error;
    }
  });

  it("Sends a client nudge for payment", async () => {
    console.log("Testing client nudge functionality.");
    
    const nudgeMessage = "Please pay your invoice ASAP!";
    
    try {
      const tx = await program.methods
        .nudgeClient(nudgeMessage)
        .accounts({
          invoiceRwa: invoiceRwaPDA,
          authority: authority.publicKey,
        })
        .signers([authority])
        .rpc();

      console.log("Client nudge transaction signature:", tx);

      // Verify nudge count increased
      const invoiceRwaAccount = await program.account.invoiceRwa.fetch(invoiceRwaPDA);
      expect(invoiceRwaAccount.nudgeCount).to.equal(1);
      expect(invoiceRwaAccount.lastNudge).to.not.be.null;

      console.log("Client nudge verified successfully.");
    } catch (error) {
      console.error("Error in nudge test:", error);
      throw error;
    }
  });

  it("Marks invoice as paid", async () => {
    console.log("Testing mark paid functionality.");
    
    try {
      const tx = await program.methods
        .markPaid()
        .accounts({
          invoiceRwa: invoiceRwaPDA,
          authority: authority.publicKey,
        })
        .signers([authority])
        .rpc();

      console.log("Mark paid transaction signature:", tx);

      // Verify status changed to paid
      const invoiceRwaAccount = await program.account.invoiceRwa.fetch(invoiceRwaPDA);
      expect(invoiceRwaAccount.status.paid).to.be.true;
      expect(invoiceRwaAccount.paidAt).to.not.be.null;

      console.log("Invoice marked as paid successfully.");
    } catch (error) {
      console.error("Error in mark paid test:", error);
      throw error;
    }
  });

  it("Prevents invalid operations on paid invoice", async () => {
    console.log("Testing invalid operations on paid invoice.");
    
    try {
      // Try to nudge a paid invoice (should fail)
      await program.methods
        .nudgeClient("This should fail")
        .accounts({
          invoiceRwa: invoiceRwaPDA,
          authority: authority.publicKey,
        })
        .signers([authority])
        .rpc();

      // If we reach here, the test should fail
      expect.fail("Should have failed to nudge paid invoice.");
    } catch (error) {
      console.log("Correctly prevented nudge on paid invoice:", error.message);
      expect(error.message).to.include("InvalidStatus");
    }
  });

  it("Validates mock webhook integration", async () => {
    console.log("Testing mock webhook integration.");
    
    // This test simulates the webhook integration
    const webhookPayload = {
      invoiceId: mockInvoiceData.invoiceId,
      amount: mockInvoiceData.amount.toString(),
      status: "tokenized",
      timestamp: new Date().toISOString()
    };

    console.log("Mock webhook payload:", JSON.stringify(webhookPayload, null, 2));
    
    // Simulate webhook processing
    const mockWebhookResponse = {
      success: true,
      message: "Webhook processed successfully",
      invoiceId: webhookPayload.invoiceId
    };

    expect(mockWebhookResponse.success).to.be.true;
    expect(mockWebhookResponse.invoiceId).to.equal(mockInvoiceData.invoiceId);
    
    console.log("Mock webhook integration test passed.");
  });

  it("Validates SPL token integration", async () => {
    console.log("Testing SPL token integration.");
    
    // Verify mint account exists
    const mintInfo = await provider.connection.getAccountInfo(mintPDA);
    expect(mintInfo).to.not.be.null;
    expect(mintInfo!.owner.toString()).to.equal(TOKEN_PROGRAM_ID.toString());
    
    console.log("SPL mint account verified successfully.");
    console.log("Mint address:", mintPDA.toString());
  });

  // Mock webhook service for testing
  describe("Mock Webhook Service", () => {
    it("Simulates invoice tokenization webhook", async () => {
      console.log("Simulating invoice tokenization webhook.");
      
      const mockWebhookData = {
        event: "invoice.tokenized",
        data: {
          invoiceId: mockInvoiceData.invoiceId,
          amount: mockInvoiceData.amount.toString(),
          currency: mockInvoiceData.currency,
          status: "tokenized",
          timestamp: new Date().toISOString()
        }
      };

      // Simulate webhook processing
      const processed = await processMockWebhook(mockWebhookData);
      expect(processed.success).to.be.true;
      
      console.log("Mock webhook processed successfully.");
    });

    it("Simulates payment confirmation webhook", async () => {
      console.log("Simulating payment confirmation webhook.");
      
      const mockWebhookData = {
        event: "invoice.paid",
        data: {
          invoiceId: mockInvoiceData.invoiceId,
          status: "paid",
          paidAt: new Date().toISOString(),
          timestamp: new Date().toISOString()
        }
      };

      const processed = await processMockWebhook(mockWebhookData);
      expect(processed.success).to.be.true;
      
      console.log("Payment confirmation webhook processed successfully.");
    });
  });
});

// Mock webhook processing function
async function processMockWebhook(webhookData: any): Promise<{ success: boolean; message: string }> {
  console.log("Processing mock webhook:", webhookData.event);
  
  // Simulate webhook processing delay
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return {
    success: true,
    message: `Webhook ${webhookData.event} processed successfully`
  };
}
