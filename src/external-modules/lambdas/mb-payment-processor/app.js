// "use strict";

// /**
//  * A single-file Node.js Lambda for handling payments with Stripe or PayPal.
//  * Environment Variables (example):
//  *  - STRIPE_SECRET_KEY
//  *  - PAYPAL_CLIENT_ID
//  *  - PAYPAL_CLIENT_SECRET
//  *
//  * Example POST Body (JSON):
//  *  {
//  *    "provider": "stripe",      // or "paypal"
//  *    "amount": 50.0,            // e.g., $50.00
//  *    "currency": "USD",         // e.g., "USD", "EUR"
//  *    "description": "Memorial Product Purchase"
//  *  }
//  */

// const Stripe = require("stripe");
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
//   apiVersion: "2022-11-15", // Adjust as needed
// });

// // Official PayPal SDK
// const paypal = require("@paypal/checkout-server-sdk");

// // PayPal environment setup (Sandbox vs Production)
// const paypalEnv = new paypal.core.SandboxEnvironment(
//   process.env.PAYPAL_CLIENT_ID,
//   process.env.PAYPAL_CLIENT_SECRET
// );
// // For live environment, replace SandboxEnvironment with LiveEnvironment
// const paypalClient = new paypal.core.PayPalHttpClient(paypalEnv);

// module.exports.handler = async (event) => {
//   try {
//     // Parse incoming data
//     const body = JSON.parse(event.body || "{}");
//     const {
//       provider = "stripe",
//       amount = 0,
//       currency = "USD",
//       description = "Payment",
//     } = body;

//     // Basic validation
//     if (!amount || amount <= 0) {
//       throw new Error("Invalid or missing amount.");
//     }

//     // Call the appropriate payment method
//     let paymentResult;
//     switch (provider.toLowerCase()) {
//       case "stripe":
//         paymentResult = await createStripeSession(amount, currency, description);
//         break;
//       case "paypal":
//         paymentResult = await createPayPalOrder(amount, currency, description);
//         break;
//       default:
//         throw new Error(`Unsupported payment provider: ${provider}`);
//     }

//     // Return a JSON response with redirect info or session details
//     return {
//       statusCode: 200,
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify(paymentResult),
//     };
//   } catch (err) {
//     console.error("Payment error:", err);
//     return {
//       statusCode: 500,
//       headers: { "Content-Type": "application/json" },
//       body: JSON.stringify({ error: err.message }),
//     };
//   }
// };

// /**
//  * Create a Stripe Checkout Session
//  * @param {number} amount The total amount in decimal (e.g. 50.0)
//  * @param {string} currency The currency code (e.g. "USD")
//  * @param {string} description A brief description for the line item or purchase
//  */
// async function createStripeSession(amount, currency, description) {
//   // Convert decimal amount to integer (cents) if needed
//   const unitAmount = Math.round(amount * 100);

//   const session = await stripe.checkout.sessions.create({
//     payment_method_types: ["card"],
//     line_items: [
//       {
//         price_data: {
//           currency: currency,
//           product_data: {
//             name: description,
//           },
//           unit_amount: unitAmount,
//         },
//         quantity: 1,
//       },
//     ],
//     mode: "payment",
//     // Adjust these URLs to match your front-end
//     success_url: "https://yourdomain.com/success?session_id={CHECKOUT_SESSION_ID}",
//     cancel_url: "https://yourdomain.com/cancel",
//   });

//   return {
//     provider: "stripe",
//     redirectUrl: session.url,
//     sessionId: session.id,
//   };
// }

// /**
//  * Create a PayPal Order
//  * @param {number} amount The total amount in decimal (e.g. 50.0)
//  * @param {string} currency The currency code (e.g. "USD")
//  * @param {string} description A brief description for the item or purchase
//  */
// async function createPayPalOrder(amount, currency, description) {
//   // Build the order request
//   const request = new paypal.orders.OrdersCreateRequest();
//   request.prefer("return=representation");
//   request.requestBody({
//     intent: "CAPTURE",
//     purchase_units: [
//       {
//         amount: {
//           currency_code: currency,
//           value: amount.toString(),
//         },
//         description,
//       },
//     ],
//     application_context: {
//       // Where the user should be redirected after approving or canceling
//       return_url: "https://yourdomain.com/success",
//       cancel_url: "https://yourdomain.com/cancel",
//     },
//   });

//   // Execute PayPal Order creation
//   const order = await paypalClient.execute(request);

//   // The 'approve' link is where buyers go to authorize the payment
//   const approveLink = order.result.links?.find((link) => link.rel === "approve");

//   if (!approveLink) {
//     throw new Error("No approval link returned by PayPal.");
//   }

//   return {
//     provider: "paypal",
//     orderId: order.result.id,
//     redirectUrl: approveLink.href,
//   };
// }