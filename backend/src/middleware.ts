import { Request, Response, NextFunction } from 'express';
import { pool } from './db';

declare global {
    namespace Express {
        interface Request {
            merchantId?: string;
            idempotencyKey?: string;
        }
    }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
    const apiKey = req.headers['x-api-key'] as string;
    if (!apiKey) return res.status(401).json({ error: "Missing API Key" });

    const result = await pool.query('SELECT id FROM merchants WHERE api_key = $1', [apiKey]);
    if (result.rows.length === 0) return res.status(401).json({ error: "Invalid API Key" });

    req.merchantId = result.rows[0].id;
    next();
};

export const idempotency = async (req: Request, res: Response, next: NextFunction) => {
    const key = req.headers['idempotency-key'] as string;
    if (!key) return next();

    req.idempotencyKey = key;
    
    // Check if key exists in DB
    const result = await pool.query(
        'SELECT response, expires_at FROM idempotency_keys WHERE key = $1 AND merchant_id = $2',
        [key, req.merchantId]
    );

    if (result.rows.length > 0) {
        // Check Expiry
        if (new Date() > new Date(result.rows[0].expires_at)) {
            // Expired: delete and allow processing as new
            await pool.query('DELETE FROM idempotency_keys WHERE key = $1 AND merchant_id = $2', [key, req.merchantId]);
            return next();
        }
        
        // Return cached response immediately (HIT)
        console.log(`Idempotency Hit: ${key}`);
        return res.status(201).json(result.rows[0].response);
    }
    
    // Key not found (MISS), proceed to controller
    next();
};