import { Router, Response, NextFunction } from 'express';
import Joi from 'joi';
import { db } from '../_helpers/db';
import { authenticate, AuthRequest, requireAdmin } from '../_middleware/authenticate';
import { validateRequest } from '../_middleware/validateRequest';

const router = Router();

// All department routes require authentication and admin
router.use(authenticate);
router.use(requireAdmin);

router.get('/', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const departments = await db.Department.findAll();
    res.json(departments);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const department = await db.Department.findByPk(req.params.id);
    if (!department) {
      res.status(404).json({ message: 'Department not found' });
      return;
    }
    res.json(department);
  } catch (err) {
    next(err);
  }
});

router.post('/', createSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    
    const existingDept = await db.Department.findOne({ where: { name } });
    if (existingDept) {
      res.status(400).json({ message: 'Department name already exists' });
      return;
    }
    
    const department = await db.Department.create({ name, description });
    res.json({ message: 'Department created', department });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', updateSchema, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const department = await db.Department.findByPk(req.params.id);
    if (!department) {
      res.status(404).json({ message: 'Department not found' });
      return;
    }
    
    const { name, description } = req.body;
    if (name) await department.update({ name });
    if (description) await department.update({ description });
    
    res.json({ message: 'Department updated' });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const department = await db.Department.findByPk(req.params.id);
    if (!department) {
      res.status(404).json({ message: 'Department not found' });
      return;
    }
    
    // Check if department has employees
    const employeeCount = await db.Employee.count({ where: { departmentId: department.id } });
    if (employeeCount > 0) {
      res.status(400).json({ message: 'Cannot delete department with existing employees' });
      return;
    }
    
    await department.destroy();
    res.json({ message: 'Department deleted' });
  } catch (err) {
    next(err);
  }
});

function createSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    name: Joi.string().required(),
    description: Joi.string().required()
  });
  validateRequest(req, next, schema);
}

function updateSchema(req: AuthRequest, res: Response, next: NextFunction): void {
  const schema = Joi.object({
    name: Joi.string().optional(),
    description: Joi.string().optional()
  });
  validateRequest(req, next, schema);
}

export default router;