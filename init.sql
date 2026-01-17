CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Merchants Table
CREATE TABLE merchants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    api_key VARCHAR(255) UNIQUE NOT NULL,
    webhook_url VARCHAR(255),
    webhook_secret VARCHAR(64),
    created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO merchants (email, api_key, webhook_url, webhook_secret) 
VALUES ('test@example.com', 'key_test_abc123', 'http://host.docker.internal:4000/webhook', 'whsec_test_abc123')
ON CONFLICT (email) DO NOTHING;

-- 2. Payments Table
CREATE TABLE payments (
    id VARCHAR(64) PRIMARY KEY,
    merchant_id UUID REFERENCES merchants(id),
    order_id VARCHAR(64),
    amount INTEGER NOT NULL,
    currency VARCHAR(3) DEFAULT 'INR',
    method VARCHAR(20),
    vpa VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending',
    captured BOOLEAN DEFAULT FALSE,
    error_code VARCHAR(50),
    error_description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP
);

-- 3. Refunds Table
CREATE TABLE refunds (
    id VARCHAR(64) PRIMARY KEY,
    payment_id VARCHAR(64) REFERENCES payments(id),
    merchant_id UUID REFERENCES merchants(id),
    amount INTEGER NOT NULL,
    reason TEXT,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT NOW(),
    processed_at TIMESTAMP
);

-- 4. Webhook Logs Table
CREATE TABLE webhook_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    merchant_id UUID REFERENCES merchants(id),
    event VARCHAR(50),
    payload JSONB,
    status VARCHAR(20) DEFAULT 'pending',
    attempts INTEGER DEFAULT 0,
    last_attempt_at TIMESTAMP,
    next_retry_at TIMESTAMP,
    response_code INTEGER,
    response_body TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 5. Idempotency Keys Table
CREATE TABLE idempotency_keys (
    key VARCHAR(255),
    merchant_id UUID REFERENCES merchants(id),
    response JSONB,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (key, merchant_id)
);

CREATE INDEX idx_refunds_pay_id ON refunds(payment_id);
CREATE INDEX idx_webhooks_merchant ON webhook_logs(merchant_id);
CREATE INDEX idx_webhooks_retry ON webhook_logs(next_retry_at) WHERE status = 'pending';