import { Worker } from 'bullmq';
import { pool } from '../db';
import { webhookQueue } from '../queues';
import { PaymentJobData } from '../jobs/types';
import IORedis from 'ioredis';

const redisConfig = { connection: new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null }) };
const isTestMode = process.env.TEST_MODE === 'true';

export const createPaymentWorker = () => new Worker<PaymentJobData>('process-payment', async (job) => {
    const { paymentId } = job.data;
    
    // 1. Simulate Delay
    const delay = isTestMode ? 1000 : (Math.random() * 5000 + 5000);
    await new Promise(r => setTimeout(r, delay));

    // 2. Determine Outcome
    const success = isTestMode ? true : (Math.random() > 0.1); 
    const status = success ? 'success' : 'failed';

    // 3. Update DB
    await pool.query("UPDATE payments SET status = $1, updated_at = NOW() WHERE id = $2", [status, paymentId]);

    // 4. Trigger Webhook
    const payment = await pool.query("SELECT * FROM payments WHERE id = $1", [paymentId]);
    if (!payment.rows[0]) return;

    // --- FIX: Force the payload to have the correct status ---
    const paymentData = payment.rows[0];
    paymentData.status = status; 
    // --------------------------------------------------------

    const event = success ? 'payment.success' : 'payment.failed';
    const merchantId = paymentData.merchant_id;
    
    const merchant = await pool.query("SELECT webhook_url, webhook_secret FROM merchants WHERE id = $1", [merchantId]);
    if (merchant.rows[0]?.webhook_url) {
        const payload = { event, timestamp: Math.floor(Date.now() / 1000), data: { payment: paymentData } };
        
        const log = await pool.query(
            "INSERT INTO webhook_logs (merchant_id, event, payload, status) VALUES ($1, $2, $3, 'pending') RETURNING id",
            [merchantId, event, payload]
        );
        
        await webhookQueue.add('deliver_webhook', {
            logId: log.rows[0].id,
            url: merchant.rows[0].webhook_url,
            secret: merchant.rows[0].webhook_secret,
            payload
        });
    }
}, redisConfig);