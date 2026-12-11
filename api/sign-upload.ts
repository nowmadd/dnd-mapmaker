import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleSignUpload } from './_lib.js';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const result = handleSignUpload(req.body, process.env);
  res.status(result.status).json(result.json);
}
