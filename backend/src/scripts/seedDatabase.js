import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Role from '../models/Role.js';
import Position from '../models/Position.js';
import Wallet from '../models/Wallet.js';
import connectDB from '../config/database.js';

dotenv.config();

const seedData = async () => {
  try {
    console.log('🌱 Starting database seeding...\n');

    await connectDB();

    // Clear existing data
    console.log('🗑️  Clearing existing data...');
    await User.deleteMany({});
    await Role.deleteMany({});
    await Position.deleteMany({});
    await Wallet.deleteMany({});
    console.log('✅ Existing data cleared\n');

    // Seed Roles
    console.log('👥 Creating roles...');
    const roles = await Role.insertMany([
      {
        role_id: 1,
        role_name: 'Admin',
        description: 'System administrator with full access',
        permissions: ['all'],
        isActive: true,
      },
      {
        role_id: 2,
        role_name: 'Doer',
        description: 'Task executor who completes assigned tasks',
        permissions: ['task:create', 'task:update', 'task:submit'],
        isActive: true,
      },
      {
        role_id: 3,
        role_name: 'Checker',
        description: 'Quality checker who reviews and approves tasks',
        permissions: ['task:review', 'task:approve', 'task:reject'],
        isActive: true,
      },
      {
        role_id: 4,
        role_name: 'Trainer',
        description: 'User trainer and support specialist',
        permissions: ['user:train', 'task:view'],
        isActive: true,
      },
      {
        role_id: 5,
        role_name: 'Team Leader',
        description: 'Team leader with management permissions',
        permissions: ['task:review', 'task:approve', 'user:manage', 'report:view'],
        isActive: true,
      },
    ]);
    console.log(`✅ Created ${roles.length} roles\n`);

    // Seed Positions
    console.log('💼 Creating positions...');
    const positions = await Position.insertMany([
      {
        position_id: 1,
        position_name: 'Chief Executive Officer',
        description: 'Top executive position',
        level: 1,
        isActive: true,
      },
      {
        position_id: 2,
        position_name: 'Department Head',
        description: 'Department leadership position',
        level: 2,
        isActive: true,
      },
      {
        position_id: 3,
        position_name: 'Team Lead',
        description: 'Team leadership position',
        level: 3,
        isActive: true,
      },
      {
        position_id: 4,
        position_name: 'Senior Staff',
        description: 'Senior level position',
        level: 4,
        isActive: true,
      },
      {
        position_id: 5,
        position_name: 'Junior Staff',
        description: 'Junior level position',
        level: 5,
        isActive: true,
      },
      {
        position_id: 6,
        position_name: 'Intern',
        description: 'Internship position',
        level: 6,
        isActive: true,
      },
    ]);
    console.log(`✅ Created ${positions.length} positions\n`);

    // Create Admin User
    console.log('👤 Creating admin user...');
    const adminUser = new User({
      username: 'admin',
      password: 'admin123', // Will be hashed by pre-save hook
      name: 'System Administrator',
      email: 'admin@system.com',
      role_id: 1,
      role_name: 'Admin',
      position_id: 1,
      position_name: 'Chief Executive Officer',
      status: 'active',
      assigned_category_ids: ['all'],
      permissions: ['all'],
      created_by: 'system',
    });

    await adminUser.save();
    console.log('✅ Admin user created\n');

    // Create wallet for admin
    console.log('💰 Creating admin wallet...');
    await Wallet.create({
      userId: adminUser.userId,
      balance: 0,
      totalEarnings: 0,
      totalWithdrawals: 0,
    });
    console.log('✅ Admin wallet created\n');

    // Summary
    console.log('='.repeat(60));
    console.log('✅ DATABASE SEEDED SUCCESSFULLY!');
    console.log('='.repeat(60));
    console.log('\n📊 Summary:');
    console.log(`   • Roles created: ${roles.length}`);
    console.log(`   • Positions created: ${positions.length}`);
    console.log(`   • Users created: 1`);
    console.log(`   • Wallets created: 1`);

    console.log('\n🔑 Default Admin Credentials:');
    console.log('   Username: admin');
    console.log('   Password: admin123');
    console.log('   Email: admin@system.com');

    console.log('\n⚠️  IMPORTANT: Change the admin password after first login!');
    console.log('='.repeat(60));
    console.log('\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error seeding database:', error);
    process.exit(1);
  }
};

seedData();
