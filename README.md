# Razorpay Payment Backend

A minimal backend project integrating the **Razorpay Payment Gateway** using Node.js, Express.js, Prisma ORM, and PostgreSQL.

This project demonstrates Razorpay order creation, payment processing, Checkout signature verification, and webhook signature verification.

## Tech Stack

- Node.js
- Express.js
- PostgreSQL
- Prisma ORM (v7)
- Razorpay Node.js SDK
- dotenv
- Node.js Crypto module

## Project Structure

```text
RazorPay_backend/
│
├── prisma/
│   ├── schema.prisma
│   └── migrations/
│
├── server.js
├── package.json
├── package-lock.json
├── .env
├── .env.example
└── .gitignore
```

The backend logic is maintained in a single `server.js` file to keep the project simple and minimal.

## Features

- Create Razorpay payment orders.
- Integrate Razorpay Checkout.
- Verify payment signatures using HMAC SHA256.
- Handle Razorpay webhooks.
- Verify webhook signatures using HMAC SHA256.
- Store order and payment information in PostgreSQL using Prisma ORM.
- Handle invalid signatures and payment failures.

## Installation and Setup

### 1. Clone the repository

```bash
git clone https://github.com/anveshap103-tomato/RazorPay_backend.git

cd RazorPay_backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory.

```env
PORT=

DATABASE_URL=""