import { Queue } from 'bullmq';
import IORedis from 'ioredis';

// Reuse the Redis connection string from Docker
const connection = new IORedis(process.env.REDIS_URL!, {
    maxRetriesPerRequest: null // Required by BullMQ
});

export const paymentQueue = new Queue('process-payment', { connection });
export const refundQueue = new Queue('process-refund', { connection });
export const webhookQueue = new Queue('deliver-webhook', { connection });