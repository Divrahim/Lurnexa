const { prisma } = require('../config/prisma');
const { hashPassword } = require('../utils/auth');

function splitFullName(input) {
  if (input.firstName && input.lastName) {
    return {
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
    };
  }
  const parts = String(input.name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    firstName: parts[0] || 'Customer',
    lastName: parts.slice(1).join(' ') || null,
  };
}

async function registerUser(payload) {
  const existingUser = await prisma.user.findFirst({
    where: { email: payload.email },
    select: { id: true },
  });

  if (existingUser) {
    const conflictError = new Error('Email is already registered');
    conflictError.statusCode = 409;
    throw conflictError;
  }

  let customerRole = await prisma.role.findFirst({
    where: { roleName: 'Customer' },
  });

  if (!customerRole) {
    customerRole = await prisma.role.create({
      data: { roleName: 'Customer' },
    });
  }

  const { firstName, lastName } = splitFullName(payload);
  const hashedPassword = await hashPassword(payload.password);

  const createdUser = await prisma.user.create({
    data: {
      roleId: customerRole.id,
      firstName,
      lastName,
      email: payload.email,
      password: hashedPassword,
      isActive: true,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      isActive: true,
      createdAt: true,
      role: {
        select: {
          id: true,
          roleName: true,
        },
      },
    },
  });

  return {
    ...createdUser,
    fullName: [createdUser.firstName, createdUser.lastName].filter(Boolean).join(' '),
    role: createdUser.role ? createdUser.role.roleName : 'Customer',
  };
}

module.exports = {
  registerUser,
};
