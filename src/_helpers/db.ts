import config from '../../config.json';
import mysql from 'mysql2/promise';
import { Sequelize } from 'sequelize';

export interface Database {
  User: any;
  Employee: any;
  Department: any;
  Request: any;
}

export const db: Database = {} as Database;

export async function initialize(): Promise<void> {
  try {
    const { host, port, user, password, database } = config.database;

    console.log('Connecting to MySQL...');
    const connection = await mysql.createConnection({ host, port, user, password });
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\`;`);
    await connection.end();
    console.log('Database ensured');

    const sequelize = new Sequelize(database, user, password, { 
      dialect: 'mysql',
      logging: false
    });

    console.log('Loading models...');
    // Import models
    const { default: userModel } = await import('../users/user.model');
    const { default: employeeModel } = await import('../employees/employee.model');
    const { default: departmentModel } = await import('../departments/department.model');
    const { default: requestModel } = await import('../requests/request.model');

    db.User = userModel(sequelize);
    db.Employee = employeeModel(sequelize);
    db.Department = departmentModel(sequelize);
    db.Request = requestModel(sequelize);

    console.log('Setting up associations...');
    // Set up associations
    db.Employee.belongsTo(db.User, { foreignKey: 'userId', as: 'user' });
    db.Employee.belongsTo(db.Department, { foreignKey: 'departmentId', as: 'department' });
    db.Request.belongsTo(db.User, { foreignKey: 'userId', as: 'user' });

    console.log('Syncing database...');
    await sequelize.sync({ alter: true });
    console.log('Database synchronized');

    // Seed admin user if not exists
    const adminExists = await db.User.findOne({ where: { email: 'admin@example.com' } });
    if (!adminExists) {
      const bcrypt = require('bcryptjs');
      await db.User.create({
        email: 'admin@example.com',
        passwordHash: await bcrypt.hash('Password123!', 10),
        title: 'Admin',
        firstName: 'Admin',
        lastName: 'User',
        role: 'Admin',
        verified: true
      });
      console.log('✅ Admin user created - Email: admin@example.com, Password: Password123!');
    }
    
    console.log('✅ Database initialization complete');
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}