import { Router, Response, NextFunction } from 'express';
import Joi from 'joi';
import { db } from '../_helpers/db';
import { authenticate, AuthRequest } from '../_middleware/authenticate';
import { validateRequest } from '../_middleware/validateRequest';

const router = Router();

// All request routes require authentication
router.use(authenticate);

// Get current user's requests
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const requests = await db.Request.findAll({
      where: { userId: req.user.id },
      order: [['createdAt', 'DESC']]
    });
    res.json(requests);
  } catch (err) {
    next(err);
  }
});

// Get all requests (admin only)
router.get('/all', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user?.role !== 'Admin') {
      res.status(403).json({ message: 'Admin access required' });
      return;
    }
    const requests = await db.Request.findAll({
      include: [{ model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] }],
      order: [['createdAt', 'DESC']]
    });
    res.json(requests);
  } catch (err) {
    next(err);
  }
});

// Create a new request
router.post('/', createSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { type, items, status = 'Pending' } = req.body;
    
    const request = await db.Request.create({
      type,
      items,
      status,
      date: new Date(),
      userId: req.user.id
    });
    
    res.json({ message: 'Request created', request });
  } catch (err) {
    next(err);
  }
});

// Update request status (admin only)
router.put('/:id', updateSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user?.role !== 'Admin') {
      res.status(403).json({ message: 'Admin access required' });
      return;
    }
    
    const request = await db.Request.findByPk(req.params.id);
    if (!request) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    
    const { status } = req.body;
    await request.update({ status });
    
    res.json({ message: 'Request updated' });
  } catch (err) {
    next(err);
  }
});

// Delete request
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const request = await db.Request.findByPk(req.params.id);
    if (!request) {
      res.status(404).json({ message: 'Request not found' });
      return;
    }
    
    // Only admin or request owner can delete
    if (req.user?.role !== 'Admin' && request.userId !== req.user.id) {
      res.status(403).json({ message: 'Unauthorized' });
      return;
    }
    
    await request.destroy();
    res.json({ message: 'Request deleted' });
  } catch (err) {
    next(err);
  }
});

function createSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    type: Joi.string().required(),
    items: Joi.array().required(),
    status: Joi.string().optional()
  });
  validateRequest(req, next, schema);
}

function updateSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    status: Joi.string().valid('Pending', 'Approved', 'Rejected').required()
  });
  validateRequest(req, next, schema);
}

export default router;