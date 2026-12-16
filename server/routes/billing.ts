import type { Express } from 'express';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import Stripe from 'stripe';
import { v4 as uuidv4 } from 'uuid';
import { db, runTx } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

function getRazorpayClient(): Razorpay | null {
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return null;
}

function getStripeClient(): Stripe | null {
  if (process.env.STRIPE_SECRET_KEY) {
    return new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return null;
}

export function registerBillingRoutes(app: Express): void {
  app.get('/api/billing/summary', requireAuth, (req: AuthedRequest, res) => {
    const account = db.prepare('SELECT * FROM ad_accounts WHERE id = ?').get(req.user!.adAccountId);
    const transactions = db
      .prepare('SELECT * FROM payment_transactions WHERE ad_account_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(req.user!.adAccountId);
    res.json({
      adAccount: account,
      transactions,
      gateways: {
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      },
    });
  });

  // Create Top-Up Order (Razorpay, Stripe, or Sandbox)
  app.post('/api/billing/topup/create', requireAuth, async (req: AuthedRequest, res) => {
    const { amountPaise, provider = 'razorpay', currency = 'INR' } = req.body ?? {};
    const amount = Number(amountPaise);
    if (!amount || amount < 10000) {
      res.status(400).json({ error: 'Minimum top-up is ₹100 / $1.00 (10000 minor units)' });
      return;
    }

    const txnId = `txn_${uuidv4().slice(0, 10)}`;

    if (provider === 'razorpay') {
      const rzp = getRazorpayClient();
      if (rzp) {
        const order = await rzp.orders.create({
          amount,
          currency: String(currency),
          receipt: txnId,
        });
        db.prepare(
          'INSERT INTO payment_transactions (id, ad_account_id, provider, provider_order_id, amount_paise, currency, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(txnId, req.user!.adAccountId, 'razorpay', order.id, amount, String(currency), 'PENDING');
        res.json({
          mode: 'live',
          provider: 'razorpay',
          txnId,
          orderId: order.id,
          keyId: process.env.RAZORPAY_KEY_ID,
          amount,
          currency,
        });
        return;
      }
    }

    if (provider === 'stripe') {
      const stripe = getStripeClient();
      if (stripe) {
        const session = await stripe.checkout.sessions.create({
          mode: 'payment',
          line_items: [
            {
              price_data: {
                currency: String(currency).toLowerCase(),
                product_data: { name: 'HackLab Ads Wallet Top-Up' },
                unit_amount: amount,
              },
              quantity: 1,
            },
          ],
          metadata: { txnId, adAccountId: req.user!.adAccountId },
          success_url: `${process.env.CLIENT_URL || 'http://localhost:5174'}/?payment=success&txn=${txnId}`,
          cancel_url: `${process.env.CLIENT_URL || 'http://localhost:5174'}/?payment=cancelled`,
        });
        db.prepare(
          'INSERT INTO payment_transactions (id, ad_account_id, provider, provider_order_id, amount_paise, currency, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(txnId, req.user!.adAccountId, 'stripe', session.id, amount, String(currency), 'PENDING');
        res.json({ mode: 'live', provider: 'stripe', txnId, checkoutUrl: session.url });
        return;
      }
    }

    // Sandbox / Dev Test Checkout when live keys aren't set
    const sandboxOrderId = `order_SANDBOX_${uuidv4().slice(0, 8)}`;
    db.prepare(
      'INSERT INTO payment_transactions (id, ad_account_id, provider, provider_order_id, amount_paise, currency, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(txnId, req.user!.adAccountId, String(provider), sandboxOrderId, amount, String(currency), 'PENDING');

    res.json({
      mode: 'sandbox',
      provider,
      txnId,
      orderId: sandboxOrderId,
      amount,
      currency,
    });
  });

  // Verify Payment & Credit Ad Wallet
  app.post('/api/billing/topup/verify', requireAuth, (req: AuthedRequest, res) => {
    const { txnId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body ?? {};
    const txn = db
      .prepare('SELECT * FROM payment_transactions WHERE id = ? AND ad_account_id = ?')
      .get(txnId, req.user!.adAccountId) as
      | { id: string; ad_account_id: string; amount_paise: number; status: string; provider: string }
      | undefined;

    if (!txn) {
      res.status(404).json({ error: 'Transaction not found' });
      return;
    }
    if (txn.status === 'PAID') {
      res.json({ ok: true, alreadyCredited: true });
      return;
    }

    if (txn.provider === 'razorpay' && process.env.RAZORPAY_KEY_SECRET && razorpaySignature) {
      const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');
      if (expected !== razorpaySignature) {
        res.status(400).json({ error: 'Invalid Razorpay signature' });
        return;
      }
    }

    runTx(() => {
      db.prepare('UPDATE payment_transactions SET status = ?, provider_payment_id = ? WHERE id = ?').run(
        'PAID',
        String(razorpayPaymentId || `pay_SANDBOX_${uuidv4().slice(0, 8)}`),
        txn.id
      );
      db.prepare('UPDATE ad_accounts SET wallet_balance_paise = wallet_balance_paise + ? WHERE id = ?').run(
        txn.amount_paise,
        txn.ad_account_id
      );
    });

    const updatedAccount = db.prepare('SELECT * FROM ad_accounts WHERE id = ?').get(txn.ad_account_id);
    res.json({ ok: true, adAccount: updatedAccount });
  });
}
