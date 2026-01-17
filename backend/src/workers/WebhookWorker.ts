import { Worker } from 'bullmq';
import { pool } from '../db';
import { webhookQueue } from '../queues';
import { WebhookJobData } from '../jobs/types';
import { generateSignature } from '../utils';
import axios from 'axios';
import IORedis from 'ioredis';

const redisConfig = { connection: new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null }) };
const isWebhookTestMode = process.env.WEBHOOK_RETRY_INTERVALS_TEST === 'true';

export const createWebhookWorker = () => new Worker<WebhookJobData>('deliver-webhook', async (job) => {
    const { logId, url, secret, payload } = job.data;
    const payloadString = JSON.stringify(payload);
    const signature = generateSignature(payloadString, secret || '');

    try {
        const res = await axios.post(url, payloadString, {
            headers: { 'Content-Type': 'application/json', 'X-Webhook-Signature': signature },
            timeout: 5000
        });
        await pool.query("UPDATE webhook_logs SET status='success', attempts=attempts+1, last_attempt_at=NOW(), response_code=$1 WHERE id=$2", [res.status, logId]);
    } catch (e: any) {
        const attempts = job.attemptsMade + 1;
        if (attempts >= 5) {
             await pool.query("UPDATE webhook_logs SET status='failed', attempts=$1, last_attempt_at=NOW() WHERE id=$2", [attempts, logId]);
             return; 
        }

        let delay = 0;
        if (isWebhookTestMode) {
            delay = attempts * 5000; 
        } else {
            const minutes = [1, 5, 30, 120];
            delay = minutes[attempts - 1] * 60 * 1000;
        }

        const nextRetry = new Date(Date.now() + delay);
        await pool.query("UPDATE webhook_logs SET status='pending', attempts=$1, last_attempt_at=NOW(), next_retry_at=$2, response_code=$3 WHERE id=$4", [attempts, nextRetry, e.response?.status || 0, logId]);
        
        await webhookQueue.add('deliver_webhook', job.data, { delay });
    }
}, redisConfig);