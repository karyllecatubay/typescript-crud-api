import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../../config.json';
import { db } from '../_helpers/db';

export interface AuthRequest extends Request {
  user?: any;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'No token provided' });
    return;
  }
  
  const token = authHeader.substring(7);
  
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as { id: number };
    
    if (!db.User) {
      res.status(500).json({ message: 'Database not ready' });
      return;
    }
    
    db.User.findByPk(decoded.id)
      .then((user: any) => {
        if (!user) {
          res.status(401).json({ message: 'User not found' });
          return;
        }
        req.user = user;
        next();
      })
      .catch((err: Error) => {
        console.error('Database error:', err);
        res.status(500).json({ message: 'Database error' });
      });
  } catch (err) {
    console.error('JWT error:', err);
    res.status(401).json({ message: 'Invalid token' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ message: 'Not authenticated' });
    return;
  }
  
  if (req.user.role !== 'Admin') {
    res.status(403).json({ message: 'Admin access required' });
    return;
  }
  next();
}
