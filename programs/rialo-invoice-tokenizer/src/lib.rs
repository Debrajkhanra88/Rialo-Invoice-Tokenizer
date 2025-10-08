use anchor_lang::prelude::*;
use anchor_spl::token::{Mint, Token};

declare_id!("HfBNYgbxPc1GYDf78129QcCwMbeFgHuz4ttC5ZC9KFL5");

#[program]
pub mod rialo_invoice_tokenizer {
    use super::*;

    // Core tokenization entry point
    pub fn tokenize_invoice(ctx: Context<TokenizeInvoice>, invoice_data: InvoiceData) -> Result<()> {
        msg!("Tokenizing invoice for amount: {}", invoice_data.amount);
        
        let invoice_rwa = &mut ctx.accounts.invoice_rwa;
        let invoice_id = invoice_data.invoice_id.clone();
        let amount = invoice_data.amount;
        
        invoice_rwa.invoice_id = invoice_data.invoice_id;
        invoice_rwa.amount = invoice_data.amount;
        invoice_rwa.currency = invoice_data.currency;
        invoice_rwa.due_date = invoice_data.due_date;
        invoice_rwa.client_address = invoice_data.client_address;
        invoice_rwa.created_at = Clock::get()?.unix_timestamp;
        invoice_rwa.updated_at = Clock::get()?.unix_timestamp;
        invoice_rwa.mint = ctx.accounts.mint.key();
        invoice_rwa.authority = ctx.accounts.authority.key();
        
        // Simulate webhook notification for invoice tokenization
        msg!("Webhook notification triggered for invoice tokenization.");
        msg!("Webhook payload: {{ invoice_id: {}, amount: {}, status: 'tokenized' }}", 
             invoice_id, amount);

        // Create SPL mint for invoice tokenization (simplified for demo)
        msg!("SPL mint created for invoice tokenization.");
        
        Ok(())
    }

    // Mark invoice as paid
{{ ... }}
        msg!("Marking invoice as paid.");
        
        let invoice_rwa = &mut ctx.accounts.invoice_rwa;
        require!(invoice_rwa.status == InvoiceStatus::Tokenized, ErrorCode::InvalidStatus);
        
        invoice_rwa.status = InvoiceStatus::Paid;
        invoice_rwa.updated_at = Clock::get()?.unix_timestamp;
        invoice_rwa.paid_at = Some(Clock::get()?.unix_timestamp);
        
        // Mock webhook for payment confirmation
        msg!("Mock webhook triggered for payment confirmation.");
        msg!("Webhook payload: {{ invoice_id: {}, status: 'paid', paid_at: {} }}", 
             invoice_rwa.invoice_id, invoice_rwa.paid_at.unwrap());
        
        Ok(())
    }

    // Nudge client for payment
    pub fn nudge_client(ctx: Context<NudgeClient>, message: String) -> Result<()> {
        msg!("Sending payment reminder to client.");
        
        let invoice_rwa = &mut ctx.accounts.invoice_rwa;
        require!(invoice_rwa.status == InvoiceStatus::Tokenized, ErrorCode::InvalidStatus);
        
        invoice_rwa.nudge_count += 1;
        invoice_rwa.last_nudge = Some(Clock::get()?.unix_timestamp);
        invoice_rwa.updated_at = Clock::get()?.unix_timestamp;
        
        // Mock webhook for client nudge
        msg!("Mock webhook triggered for client reminder.");
        msg!("Webhook payload: {{ invoice_id: {}, nudge_count: {}, message: '{}' }}", 
             invoice_rwa.invoice_id, invoice_rwa.nudge_count, message);
        
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(invoice_data: InvoiceData)]
pub struct TokenizeInvoice<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + InvoiceRWA::INIT_SPACE,
        seeds = [b"invoice", invoice_data.invoice_id.as_bytes()],
        bump
    )]
    pub invoice_rwa: Account<'info, InvoiceRWA>,
    
    #[account(
        init,
        payer = authority,
        mint::decimals = 6,
        mint::authority = authority,
        seeds = [b"mint", invoice_data.invoice_id.as_bytes()],
        bump
    )]
    pub mint: Account<'info, Mint>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct MarkPaid<'info> {
    #[account(
        mut,
        seeds = [b"invoice", invoice_rwa.invoice_id.as_bytes()],
        bump
    )]
    pub invoice_rwa: Account<'info, InvoiceRWA>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct NudgeClient<'info> {
    #[account(
        mut,
        seeds = [b"invoice", invoice_rwa.invoice_id.as_bytes()],
        bump
    )]
    pub invoice_rwa: Account<'info, InvoiceRWA>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct InvoiceRWA {
    #[max_len(32)]
    pub invoice_id: String,           // 4 + 32 = 36
    pub amount: u64,                  // 8
    #[max_len(8)]
    pub currency: String,             // 4 + 8 = 12
    pub due_date: i64,                // 8
    #[max_len(44)]
    pub client_address: String,       // 4 + 44 = 48
    pub status: InvoiceStatus,       // 1
    pub created_at: i64,             // 8
    pub updated_at: i64,             // 8
    pub paid_at: Option<i64>,        // 1 + 8 = 9
    pub nudge_count: u8,             // 1
    pub last_nudge: Option<i64>,     // 1 + 8 = 9
    pub mint: Pubkey,                // 32
    pub authority: Pubkey,           // 32
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq, InitSpace)]
pub enum InvoiceStatus {
    Tokenized,
    Paid,
    Cancelled,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone)]
pub struct InvoiceData {
    pub invoice_id: String,
    pub amount: u64,
    pub currency: String,
    pub due_date: i64,
    pub client_address: String,
}

#[error_code]
pub enum ErrorCode {
    #[msg("Invalid invoice status for this operation")]
    InvalidStatus,
    #[msg("Invoice not found")]
    InvoiceNotFound,
    #[msg("Unauthorized access")]
    Unauthorized,
}
