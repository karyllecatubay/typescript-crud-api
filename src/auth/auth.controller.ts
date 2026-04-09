import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Joi from 'joi';
import config from '../../config.json';
import { db } from '../_helpers/db';
import { validateRequest } from '../_middleware/validateRequest';
import { authenticate, AuthRequest } from '../_middleware/authenticate';

const router = Router();

router.post('/register', registerSchema, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password, firstName, lastName } = req.body;
    
    const existingUser = await db.User.findOne({ where: { email: username } });
    if (existingUser) {
      res.status(400).json({ error: 'Email already registered' });
      return;
    }
    
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.User.create({
      email: username,
      passwordHash,
      firstName,
      lastName,
      title: '',
      role: 'User',
      verified: true
    });
    
    res.json({ message: 'User created', userId: user.id });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginSchema, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { username, password } = req.body;
    
    const user = await db.User.scope('withHash').findOne({ where: { email: username } });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    
    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    
    const token = jwt.sign({ id: user.id }, config.jwtSecret, { expiresIn: '7d' });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });
  } catch (err) {
    next(err);
  }
});

router.get('/profile', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = req.user;
    res.json({
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role
    });
  } catch (err) {
    next(err);
  }
});

router.get('/admin/dashboard', authenticate, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    if (req.user?.role !== 'Admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    res.json({ message: 'Welcome to admin dashboard' });
  } catch (err) {
    next(err);
  }
});

function registerSchema(req: Request, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    username: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
    firstName: Joi.string().required(),
    lastName: Joi.string().required()
  });
  validateRequest(req, next, schema);
}

function loginSchema(req: Request, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    username: Joi.string().required(),
    password: Joi.string().required()
  });
  validateRequest(req, next, schema);
}

export default router;
