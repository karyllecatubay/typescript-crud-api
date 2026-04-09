import { Router, Response, NextFunction } from 'express';
import Joi from 'joi';
import { db } from '../_helpers/db';
import { authenticate, AuthRequest, requireAdmin } from '../_middleware/authenticate';
import { validateRequest } from '../_middleware/validateRequest';

const router = Router();

// All employee routes require authentication and admin
router.use(authenticate);
router.use(requireAdmin);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const employees = await db.Employee.findAll({
      include: [
        { model: db.User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email'] },
        { model: db.Department, as: 'department', attributes: ['id', 'name'] }
      ]
    });
    res.json(employees);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const employee = await db.Employee.findByPk(req.params.id, {
      include: [
        { model: db.User, as: 'user' },
        { model: db.Department, as: 'department' }
      ]
    });
    if (!employee) {
      res.status(404).json({ message: 'Employee not found' });
      return;
    }
    res.json(employee);
  } catch (err) {
    next(err);
  }
});

router.post('/', createSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { employeeId, userEmail, position, departmentId, hireDate } = req.body;
    
    // Find user by email
    const user = await db.User.findOne({ where: { email: userEmail } });
    if (!user) {
      res.status(400).json({ message: 'User not found with that email' });
      return;
    }
    
    // Check if employee ID exists
    const existingEmployee = await db.Employee.findOne({ where: { employeeId } });
    if (existingEmployee) {
      res.status(400).json({ message: 'Employee ID already exists' });
      return;
    }
    
    const employee = await db.Employee.create({
      employeeId,
      userId: user.id,
      position,
      departmentId,
      hireDate
    });
    
    res.json({ message: 'Employee created', employee });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', updateSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const employee = await db.Employee.findByPk(req.params.id);
    if (!employee) {
      res.status(404).json({ message: 'Employee not found' });
      return;
    }
    
    const { employeeId, userEmail, position, departmentId, hireDate } = req.body;
    
    if (userEmail) {
      const user = await db.User.findOne({ where: { email: userEmail } });
      if (!user) {
        res.status(400).json({ message: 'User not found with that email' });
        return;
      }
      await employee.update({ userId: user.id });
    }
    
    if (employeeId) await employee.update({ employeeId });
    if (position) await employee.update({ position });
    if (departmentId) await employee.update({ departmentId });
    if (hireDate) await employee.update({ hireDate });
    
    res.json({ message: 'Employee updated' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const employee = await db.Employee.findByPk(req.params.id);
    if (!employee) {
      res.status(404).json({ message: 'Employee not found' });
      return;
    }
    
    await employee.destroy();
    res.json({ message: 'Employee deleted' });
  } catch (err) {
    next(err);
  }
});

function createSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    employeeId: Joi.string().required(),
    userEmail: Joi.string().email().required(),
    position: Joi.string().required(),
    departmentId: Joi.number().required(),
    hireDate: Joi.string().required()
  });
  validateRequest(req, next, schema);
}

function updateSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    employeeId: Joi.string().optional(),
    userEmail: Joi.string().email().optional(),
    position: Joi.string().optional(),
    departmentId: Joi.number().optional(),
    hireDate: Joi.string().optional()
  });
  validateRequest(req, next, schema);
}

export default router;