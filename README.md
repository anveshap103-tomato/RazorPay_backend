# Razorpay Payment Backend

A minimal backend project integrating the **Razorpay Payment Gateway** using Node.js, Express.js, Prisma ORM, and PostgreSQL.

This project demonstrates Razorpay order creation, payment processing, Checkout signature verification, and webhook signature verification.

Also, I have used my own built npm package init to set up the prisma orm in this project.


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