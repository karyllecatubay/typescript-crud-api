import express, { Application } from 'express';
import cors from 'cors';
import { errorHandler } from './_middleware/errorHandler';
import { initialize } from './_helpers/db';
import authController from './auth/auth.controller';
import usersController from './users/users.controller';
import employeesController from './employees/employees.controller';
import departmentsController from './departments/department.controller';
import requestsController from './requests/requests.controller';

const app: Application = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

const PORT = process.env.PORT || 4000;

// Initialize database FIRST, then start server
initialize()
  .then(() => {
    console.log('Database initialized, setting up routes...');
    
    // API Routes - only after database is ready
    app.use('/api', authController);
    app.use('/api/users', usersController);
    app.use('/api/employees', employeesController);
    app.use('/api/departments', departmentsController);
    app.use('/api/requests', requestsController);
    
    app.use(errorHandler);
    
    app.listen(PORT, () => {
      console.log('Server running on http://localhost:' + PORT);
      console.log('API endpoints available at:');
      console.log('  POST   /api/register');
      console.log('  POST   /api/login');
      console.log('  GET    /api/profile');
      console.log('  GET    /api/admin/dashboard');
    });
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });