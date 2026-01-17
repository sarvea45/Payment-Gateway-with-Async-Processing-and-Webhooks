import { createPaymentWorker } from './workers/PaymentWorker';
import { createRefundWorker } from './workers/RefundWorker';
import { createWebhookWorker } from './workers/WebhookWorker';

console.log("Starting Background Workers...");

createPaymentWorker();
createRefundWorker();
createWebhookWorker();

console.log("Workers Started successfully.");