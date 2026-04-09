import { Router, Response, NextFunction } from 'express';
import Joi from 'joi';
import bcrypt from 'bcryptjs';
import { db } from '../_helpers/db';
import { Role } from '../_helpers/role';
import { authenticate, AuthRequest, requireAdmin } from '../_middleware/authenticate';
import { validateRequest } from '../_middleware/validateRequest';

const router = Router();

// All user routes require authentication and admin
router.use(authenticate);
router.use(requireAdmin);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const users = await db.User.findAll();
    res.json(users);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await db.User.findByPk(req.params.id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.json(user);
  } catch (err) {
    next(err);
  }
});

router.post('/', createSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { email, password, firstName, lastName, title, role } = req.body;
    
    const existingUser = await db.User.findOne({ where: { email } });
    if (existingUser) {
      res.status(400).json({ message: 'Email already registered' });
      return;
    }
    
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.User.create({
      email,
      passwordHash,
      firstName,
      lastName,
      title: title || '',
      role: role || Role.User,
      verified: true
    });
    
    res.json({ message: 'User created', userId: user.id });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', updateSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await db.User.findByPk(req.params.id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    
    const updateData: any = {};
    if (req.body.firstName) updateData.firstName = req.body.firstName;
    if (req.body.lastName) updateData.lastName = req.body.lastName;
    if (req.body.title) updateData.title = req.body.title;
    if (req.body.role) updateData.role = req.body.role;
    if (req.body.email) updateData.email = req.body.email;
    if (req.body.password) {
      updateData.passwordHash = await bcrypt.hash(req.body.password, 10);
    }
    
    await user.update(updateData);
    res.json({ message: 'User updated' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await db.User.findByPk(req.params.id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    
    // Don't allow deleting own account
    if (user.id === req.user.id) {
      res.status(400).json({ message: 'Cannot delete your own account' });
      return;
    }
    
    await user.destroy();
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
});

function createSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    title: Joi.string().optional(),
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    role: Joi.string().valid(Role.Admin, Role.User).default(Role.User),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required()
  });
  validateRequest(req, next, schema);
}

function updateSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    title: Joi.string().optional(),
    firstName: Joi.string().optional(),
    lastName: Joi.string().optional(),
    role: Joi.string().valid(Role.Admin, Role.User).optional(),
    email: Joi.string().email().optional(),
    password: Joi.string().min(6).optional()
  });
  validateRequest(req, next, schema);
}

export default router;