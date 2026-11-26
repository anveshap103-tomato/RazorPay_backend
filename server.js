
require("dotenv").config();

const express = require("express");
const Razorpay = require("razorpay");
const crypto = require("crypto");

const {prisma} = require('./config/config')
const app = express();

app.use(express.static("public"));

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

function compareSignatures(expected, received) {
  if (
    typeof received !== "string" ||
    !/^[a-f0-9]{64}$/i.test(received)
  ) {
    return false;
  }

  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(received, "hex");

  return (
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}


app.get("/", (req, res) => {
  res.send("Razorpay Payment Backend is running!");
});



app.post("/api/payment/create-order", async (req, res) => {
  try {
    const amount = 50000;

    const razorpayOrder = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `receipt_${Date.now()}`,
    });

    const order = await prisma.order.create({
      data: {
        razorpayOrderId: razorpayOrder.id,
        amount,
        currency: "INR",
      },
    });

    res.status(201).json({
      message: "Order created successfully",
      orderId: order.razorpayOrderId,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Create order error:", error);

    res.status(500).json({
      message: "Unable to create order",
    });
  }
});


app.use(express.json());



app.post("/api/payment/verify", async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Missing payment verification details",
      });
    }

    // Find the original order stored by our backend
    const order = await prisma.order.findUnique({
      where: {
        razorpayOrderId: razorpay_order_id,
      },
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${order.razorpayOrderId}|${razorpay_payment_id}`)
      .digest("hex");

    const isValid = compareSignatures(
      expectedSignature,
      razorpay_signature
    );

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (payment.order_id !== order.razorpayOrderId) {
      return res.status(400).json({
        success: false,
        message: "Payment does not belong to this order",
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.upsert({
        where: {
          razorpayPaymentId: razorpay_payment_id,
        },
        update: {
          status: payment.status.toUpperCase(),
        },
        create: {
          razorpayPaymentId: razorpay_payment_id,
          orderId: order.id,
          status: payment.status.toUpperCase(),
        },
      });

      await tx.order.update({
        where: {
          id: order.id,
        },
        data: {
          status: payment.status.toUpperCase(),
        },
      });
    });

    res.status(200).json({
      success: true,
      message: "Payment signature verified successfully",
      paymentStatus: payment.status,
    });
  } catch (error) {
    console.error("Payment verification error:", error);

    res.status(500).json({
      message: "Payment verification failed",
    });
  }
});

app.post(
  "/api/payment/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    try {
      const webhookSignature = req.headers["x-razorpay-signature"];

      if (!Buffer.isBuffer(req.body) || !webhookSignature) {
        return res.status(400).json({
          message: "Missing webhook body or signature",
        });
      }

      const expectedSignature = crypto
        .createHmac(
          "sha256",
          process.env.RAZORPAY_WEBHOOK_SECRET
        )
        .update(req.body)
        .digest("hex");

      const isValid = compareSignatures(
        expectedSignature,
        webhookSignature
      );

      if (!isValid) {
        return res.status(400).json({
          message: "Invalid webhook signature",
        });
      }

      const webhookData = JSON.parse(req.body.toString());

      const event = webhookData.event;

      if (
        event !== "payment.captured" &&
        event !== "payment.failed"
      ) {
        return res.status(200).json({
          message: "Webhook received; event not processed",
        });
      }

      const payment = webhookData.payload?.payment?.entity;

      if (!payment || !payment.order_id || !payment.id) {
        return res.status(400).json({
          message: "Invalid payment webhook payload",
        });
      }

      const order = await prisma.order.findUnique({
        where: {
          razorpayOrderId: payment.order_id,
        },
      });

      if (!order) {
        return res.status(200).json({
          message: "Webhook received; order not found",
        });
      }

      const paymentStatus =
        event === "payment.captured" ? "CAPTURED" : "FAILED";

      await prisma.$transaction(async (tx) => {
        await tx.payment.upsert({
          where: {
            razorpayPaymentId: payment.id,
          },
          update: {
            status: paymentStatus,
          },
          create: {
            razorpayPaymentId: payment.id,
            orderId: order.id,
            status: paymentStatus,
          },
        });

        await tx.order.update({
          where: {
            id: order.id,
          },
          data: {
            status: paymentStatus,
          },
        });
      });

      res.status(200).json({
        success: true,
        message: "Webhook processed successfully",
      });
    } catch (error) {
      console.error("Webhook error:", error);

      res.status(500).json({
        message: "Webhook processing failed",
      });
    }
  }
);



let PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
