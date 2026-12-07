import { z } from 'zod';

export function notFound(req, res) {
  res.status(404).json({ error: 'API endpoint not found' });
}

export function errorHandler(error, req, res, next) {
  if (error instanceof z.ZodError) {
    return res
      .status(400)
      .json({
        error: error.issues[0]?.message || 'Invalid information submitted',
      });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: 'This record already exists' });
  }
  if (error.status) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error('RapidRescue API error:', error.message);
  return res.status(500).json({ error: 'An unexpected server error occurred' });
}
