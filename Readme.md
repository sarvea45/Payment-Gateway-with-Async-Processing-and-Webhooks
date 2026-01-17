
# Async Payment Gateway

A production-ready payment gateway featuring asynchronous background processing, reliable webhook delivery with retries, and an embeddable JavaScript SDK.

## 🏗 Architecture

```mermaid
graph TD
    Client[Client / SDK] -->|POST /payments| API[Node.js API]
    API -->|Insert 'Pending'| DB[(PostgreSQL)]
    API -->|Enqueue Job| Redis[(Redis Queue)]
    API -- Return 201 Pending --> Client
    
    subgraph Background Workers
        PaymentWorker[Payment Processor]
        RefundWorker[Refund Processor]
        WebhookWorker[Webhook Sender]
    end
    
    Redis --> PaymentWorker
    Redis --> RefundWorker
    Redis --> WebhookWorker
    
    PaymentWorker -->|Update Status| DB
    PaymentWorker -->|Trigger Event| WebhookWorker
    WebhookWorker -->|POST + HMAC| Merchant[Merchant URL]

```

## 🚀 Setup & Run

1. **Prerequisites**: Docker and Docker Compose.
2. **Start Services**:
```bash
docker-compose up --build -d

```


3. **Access Interfaces**:
* **Dashboard**: http://localhost:3000 (Manage webhooks, view logs, create test payments)
* **API**: http://localhost:8000
* **Checkout SDK Demo**: http://localhost:3001/checkout.html



## 🧪 Testing the System

### Method 1: Dashboard (Recommended)

1. Go to **http://localhost:3000**.
2. Navigate to the **Transactions** tab.
3. Click the **"Create Test Payment (₹500)"** button.
4. Go to the **Webhooks** tab to see the delivery log (Status: Success).

### Method 2: CLI (curl)

```bash
curl -X POST http://localhost:8000/api/v1/payments \
  -H "Content-Type: application/json" \
  -H "X-Api-Key: key_test_abc123" \
  -d '{
    "amount": 5000,
    "currency": "INR",
    "order_id": "test_01",
    "method": "upi",
    "vpa": "user@upi"
  }'

```

## 📡 API Documentation

### Payments

* **Create Payment**: `POST /api/v1/payments` (Supports Idempotency-Key header)
* **Capture Payment**: `POST /api/v1/payments/:id/capture`

### Refunds

* **Create Refund**: `POST /api/v1/payments/:id/refunds`
* Validates that `refund_amount <= remaining_balance`.



### Webhooks & Observability

* **List Logs**: `GET /api/v1/webhooks`
* **Retry Webhook**: `POST /api/v1/webhooks/:id/retry`
* **Queue Status**: `GET /api/v1/test/jobs/status`

## 🔗 Webhook Integration

The gateway delivers events (e.g., `payment.success`) to the configured Merchant URL.

**Security Verification (HMAC SHA-256):**

```javascript
const crypto = require('crypto');
// Verify X-Webhook-Signature header
const expected = crypto
    .createHmac('sha256', process.env.WEBHOOK_SECRET)
    .update(JSON.stringify(request.body))
    .digest('hex');

```

**Retry Schedule:**
If delivery fails, retries occur at: Immediate -> 1m -> 5m -> 30m -> 2h.

## 💻 SDK Integration

Merchants can embed the checkout modal using:

```html
<script src="http://localhost:3001/checkout.js"></script>
<script>
  const checkout = new PaymentGateway({
    key: 'key_test_abc123',
    orderId: 'order_123',
    onSuccess: (data) => console.log('Success:', data),
    onFailure: (err) => console.error('Error:', err)
  });
  checkout.open();
</script>

```

## 🛡 Security Note (CORS)

**Educational Notice:** This project uses `window.parent.postMessage(..., '*')` in the SDK to allow seamless integration across localhost ports for demonstration purposes. In a production environment, strict origin validation (e.g., `event.origin === 'https://trusted-merchant.com'`) must be enforced to prevent Cross-Site Scripting (XSS).

```

