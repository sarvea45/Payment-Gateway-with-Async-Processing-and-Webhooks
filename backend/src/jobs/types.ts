export interface PaymentJobData {
    paymentId: string;
}

export interface RefundJobData {
    refundId: string;
}

export interface WebhookJobData {
    logId: string;
    url: string;
    secret: string;
    payload: any;
}