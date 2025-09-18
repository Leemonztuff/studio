
'use server';

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.NEXT_PUBLIC_JWT_SECRET || 'your-default-secret';

interface GenerateLinkPayload {
    companyId: string;
    warehouseId: string;
}

export async function generateWarehouseCountLink(payload: GenerateLinkPayload) {
    try {
        const { companyId, warehouseId } = payload;
        const token = jwt.sign({ companyId, warehouseId }, JWT_SECRET, { expiresIn: '1h' });
        
        // This assumes the app is hosted at a URL available in an env variable.
        // For local dev, you might need to hardcode 'http://localhost:9002' or similar.
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || '';
        const link = `${baseUrl}/inventory/${companyId}/${warehouseId}?token=${token}`;
        
        return { link };
    } catch (error) {
        console.error("Failed to generate warehouse count link:", error);
        throw new Error("Could not generate the link.");
    }
}
