import { Router } from 'express';

const router = Router();

router.get('/', (req, res) => {
  res.send('beating...');
});

export default router;
