import Stripe from "stripe";
import fetch from "node-fetch";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const payload = req.body;

  // Only process In Store Credit Card payments
  if (!payload.payment_method || payload.payment_method !== "In Store Credit Card") {
    return res.status(200).json({ message: "Not a credit card payment, skipping." });
  }

  try {
    const amount = Math.round(payload.total * 100); // convert to cents

    // 1. Create PaymentIntent in Stripe
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amount,
      currency: "usd", // change to your currency
      payment_method_types: ["card_present"],
      metadata: {
        record_id: payload.record_id,
        module: payload.module || "retainer_invoices",
        customer_name: payload.customer_name || ""
      }
    });

    // 2. Push to Stripe Terminal (example, requires reader setup)
    // Normally, you would create a connection token and send PaymentIntent ID to POS
    // Middleware can listen to webhook from Stripe Terminal for confirmation

    // 3. Update Zoho Books record to Paid
    const moduleEndpoint = payload.module || "retainer_invoices"; // default to Retainer Invoice

    await fetch(`https://books.zoho.com/api/v3/${moduleEndpoint}/${payload.record_id}?organization_id=${process.env.ZOHO_ORG_ID}`, {
      method: "PUT",
      headers: {
        "Authorization": `Zoho-oauthtoken ${process.env.ZOHO_OAUTH_TOKEN}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        status: "paid",
        custom_fields: [
          {
            label: "Stripe Payment ID",
            value: paymentIntent.id
          }
        ]
      })
    });

    return res.status(200).json({ success: true, paymentIntentId: paymentIntent.id });
  } catch (error) {
    console.error("Middleware Error:", error);
    return res.status(500).json({ error: error.message });
  }
}
