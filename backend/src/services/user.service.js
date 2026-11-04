const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');
const config = require('../config');

class UserService {
  /**
   * Register a new user
   */
  async register({ username, password, fullName, role = 'TECHNICIAN' }) {
    const existingUser = await prisma.user.findUnique({
      where: { username },
    });

    if (existingUser) {
      const error = new Error('Username is already taken');
      error.statusCode = 409;
      throw error;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await prisma.user.create({
      data: {
        username,
        password: hashedPassword,
        fullName,
        role,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return newUser;
  }

  /**
   * Login user with credentials and issue JWT
   */
  async login({ username, password }) {
    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user) {
      const error = new Error('Invalid username or password');
      error.statusCode = 401;
      throw error;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      const error = new Error('Invalid username or password');
      error.statusCode = 401;
      throw error;
    }

    const token = jwt.sign(
      {
        userId: user.id,
        username: user.username,
        role: user.role,
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return {
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      token,
    };
  }

  /**
   * Get user profile by ID
   */
  async getUserById(id) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    return user;
  }

  /**
   * List all users
   */
  async getAllUsers() {
    return prisma.user.findMany({
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Update user details
   */
  async updateUser(id, updateData) {
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    const data = {};
    if (updateData.fullName !== undefined) data.fullName = updateData.fullName;
    if (updateData.role !== undefined) data.role = updateData.role;
    if (updateData.password) {
      const salt = await bcrypt.genSalt(10);
      data.password = await bcrypt.hash(updateData.password, salt);
    }

    return prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  /**
   * Delete user
   */
  async deleteUser(id, currentUserId) {
    if (id === currentUserId) {
      const error = new Error('You cannot delete your own account');
      error.statusCode = 400;
      throw error;
    }

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      const error = new Error('User not found');
      error.statusCode = 404;
      throw error;
    }

    await prisma.user.delete({ where: { id } });
    return true;
  }
}

module.exports = new UserService();
