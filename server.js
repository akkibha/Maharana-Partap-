// server.ts
import "dotenv/config";
import express from "express";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var app = express();
app.use(express.json({ limit: "200kb" }));
var testSigningKey = crypto.randomBytes(32).toString("hex");
var RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || "";
var RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
var isLiveGateway = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
app.get("/api/payments/config", (_req, res) => {
  res.json({
    mode: isLiveGateway ? "live" : "test",
    keyId: isLiveGateway ? RAZORPAY_KEY_ID : null,
    currency: "INR",
    tokenAmount: 11e3,
    handlingFee: 2500
  });
});
app.post("/api/payments/create-order", async (req, res) => {
  try {
    const { amount, carId, paymentType } = req.body ?? {};
    const parsedAmount = Number(amount);
    if (typeof carId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(carId)) {
      res.status(400).json({ error: "Invalid car reference." });
      return;
    }
    if (paymentType !== "token" && paymentType !== "full") {
      res.status(400).json({ error: "Invalid payment type." });
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || parsedAmount > 6e8) {
      res.status(400).json({ error: "Invalid payment amount." });
      return;
    }
    const amountPaise = Math.round(parsedAmount * 100);
    const receipt = `RJW-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    if (isLiveGateway) {
      const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt,
          notes: { carId, paymentType, platform: "Rajwat" }
        })
      });
      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.error("Razorpay order creation failed:", rzpRes.status, errText);
        res.status(502).json({ error: "Unable to reach payment gateway." });
        return;
      }
      const order = await rzpRes.json();
      res.json({
        mode: "live",
        orderId: order.id,
        amount: parsedAmount,
        amountPaise: order.amount,
        currency: order.currency,
        receipt,
        keyId: RAZORPAY_KEY_ID
      });
      return;
    }
    const orderId = `order_test_${crypto.randomBytes(6).toString("hex")}`;
    const signature = crypto.createHmac("sha256", testSigningKey).update(`${orderId}|${amountPaise}|${carId}`).digest("hex");
    res.json({
      mode: "test",
      orderId,
      amount: parsedAmount,
      amountPaise,
      currency: "INR",
      receipt,
      testSignature: signature
    });
  } catch (err) {
    console.error("create-order error:", err);
    res.status(500).json({ error: "Failed to initialize payment order." });
  }
});
app.post("/api/payments/verify", (req, res) => {
  try {
    const { mode, orderId, paymentId, signature, amount, carId } = req.body ?? {};
    if (typeof orderId !== "string" || typeof carId !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(carId)) {
      res.status(400).json({ error: "Invalid verification payload." });
      return;
    }
    if (isLiveGateway && mode === "live") {
      if (typeof paymentId !== "string" || typeof signature !== "string") {
        res.status(400).json({ error: "Missing gateway signature details." });
        return;
      }
      const expected2 = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
      const expectedBuf2 = Buffer.from(expected2, "utf8");
      const actualBuf2 = Buffer.from(signature, "utf8");
      if (expectedBuf2.length !== actualBuf2.length || !crypto.timingSafeEqual(expectedBuf2, actualBuf2)) {
        res.status(400).json({ error: "Payment signature mismatch." });
        return;
      }
      res.json({ verified: true, mode: "live", gatewayOrderId: orderId, gatewayPaymentId: paymentId });
      return;
    }
    const amountPaise = Math.round(Number(amount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0 || typeof signature !== "string") {
      res.status(400).json({ error: "Invalid test verification details." });
      return;
    }
    const expected = crypto.createHmac("sha256", testSigningKey).update(`${orderId}|${amountPaise}|${carId}`).digest("hex");
    const expectedBuf = Buffer.from(expected, "utf8");
    const actualBuf = Buffer.from(signature, "utf8");
    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      res.status(400).json({ error: "Order verification failed." });
      return;
    }
    const generatedPaymentId = `pay_test_${crypto.randomBytes(6).toString("hex")}`;
    res.json({
      verified: true,
      mode: "test",
      gatewayOrderId: orderId,
      gatewayPaymentId: generatedPaymentId
    });
  } catch (err) {
    console.error("verify error:", err);
    res.status(500).json({ error: "Payment verification failed." });
  }
});
async function startServer() {
  const isProduction = process.env.NODE_ENV === "production" || fs.existsSync(path.join(__dirname, "dist", "index.html"));
  if (!isProduction) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found" });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT) || 3e3;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Rajwat server running on http://0.0.0.0:${PORT} (${isProduction ? "production" : "development"})`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
