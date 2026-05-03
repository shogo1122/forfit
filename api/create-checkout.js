// api/create-checkout.js
// Vercel Serverless Function
// サブスク（¥500/月）と再入会費（¥1,000 一回）の両方を処理

import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { type } = req.body; // 'subscription' | 'rejoin'
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || `https://${req.headers.host}`;

  try {
    let session;

    if (type === 'subscription') {
      // ── 月額サブスクリプション ¥500 ──
      session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'jpy',
              product_data: {
                name: 'Forfit サブスクリプション',
                description: 'ジム継続コミットメントプラン（月額）',
              },
              unit_amount: 500,
              recurring: { interval: 'month' },
            },
            quantity: 1,
          },
        ],
        success_url: `${baseUrl}/?session_id={CHECKOUT_SESSION_ID}&result=subscribed`,
        cancel_url:  `${baseUrl}/?result=cancelled`,
        locale: 'ja',
      });

    } else if (type === 'rejoin') {
      // ── 再入会費 ¥1,000（一回払い）──
      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'jpy',
              product_data: {
                name: 'Forfit 再入会費',
                description: '強制退会後の再入会費（一回限り）',
              },
              unit_amount: 1000,
            },
            quantity: 1,
          },
        ],
        success_url: `${baseUrl}/?session_id={CHECKOUT_SESSION_ID}&result=rejoin_paid`,
        cancel_url:  `${baseUrl}/?result=cancelled`,
        locale: 'ja',
      });

    } else {
      return res.status(400).json({ error: 'Invalid type. Use "subscription" or "rejoin".' });
    }

    return res.status(200).json({ url: session.url });

  } catch (err) {
    console.error('Stripe error:', err.message);
    return res.status(500).json({ error: err.message });
  }
}
