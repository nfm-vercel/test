import Stripe from "stripe";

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
        module: payload.module,
        customer_name: payload.customer_name || ""
      }
    });

    // 2. Return confirmation to Zapier
    return res.status(200).json({
      success: true,
      message: "PaymentIntent created successfully",
      paymentIntentId: paymentIntent.id,
      amount: amount
    });

  } catch (error) {
    console.error("Middleware Error:", error);
    return res.status(500).json({ error: error.message });
  }
}
