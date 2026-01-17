import crypto from 'crypto';

// Generates IDs with specific prefixes (pay_, rfnd_, etc.)
export const generateId = (prefix: string, length: number = 16): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return prefix + result;
};

// Generates HMAC SHA-256 Signature for Webhooks
export const generateSignature = (payloadString: string, secret: string): string => {
    return crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
};