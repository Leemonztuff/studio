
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
        
        const baseUrl = process.env.NEXT_PUBLIC_APP_URL || '';
        const link = `${baseUrl}/inventory/${companyId}/${warehouseId}?token=${token}`;
        
        return { link };
    } catch (error) {
        console.error("Failed to generate warehouse count link:", error);
        throw new Error("Could not generate the link.");
    }
}

export async function verifyWarehouseCountToken(token: string): Promise<{ success: boolean; error?: string }> {
    try {
        jwt.verify(token, JWT_SECRET);
        return { success: true };
    } catch (error: any) {
        console.error("Token verification failed:", error);
        return { success: false, error: error.message };
    }
}
