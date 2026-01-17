import { Worker } from 'bullmq';
import { pool } from '../db';
import { webhookQueue } from '../queues';
import { RefundJobData } from '../jobs/types';
import IORedis from 'ioredis';

const redisConfig = { connection: new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null }) };
const isTestMode = process.env.TEST_MODE === 'true';

export const createRefundWorker = () => new Worker<RefundJobData>('process-refund', async (job) => {
    const { refundId } = job.data;

    // 1. Simulate Delay
    await new Promise(r => setTimeout(r, isTestMode ? 1000 : (Math.random() * 2000 + 3000)));
    
    // 2. Mark as Processed
    await pool.query("UPDATE refunds SET status = 'processed', processed_at = NOW() WHERE id = $1", [refundId]);
    
    // 3. Trigger Webhook
    const refund = await pool.query("SELECT * FROM refunds WHERE id = $1", [refundId]);
    if (!refund.rows[0]) return;

    const merchantId = refund.rows[0].merchant_id;
    const merchant = await pool.query("SELECT webhook_url, webhook_secret FROM merchants WHERE id = $1", [merchantId]);
    
    if (merchant.rows[0]?.webhook_url) {
        const payload = { event: 'refund.processed', timestamp: Math.floor(Date.now() / 1000), data: { refund: refund.rows[0] } };
        const log = await pool.query(
            "INSERT INTO webhook_logs (merchant_id, event, payload, status) VALUES ($1, $2, $3, 'pending') RETURNING id",
            [merchantId, 'refund.processed', payload]
        );
        await webhookQueue.add('deliver_webhook', {
            logId: log.rows[0].id,
            url: merchant.rows[0].webhook_url,
            secret: merchant.rows[0].webhook_secret,
            payload
        });
    }
}, redisConfig);