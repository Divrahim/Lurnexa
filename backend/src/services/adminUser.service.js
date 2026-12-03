const { prisma } = require('../config/prisma');

function parseBooleanFlag(value) {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return undefined;
}

function formatAdminUser(userRecord) {
  return {
    id: userRecord.id,
    firstName: userRecord.firstName,
    lastName: userRecord.lastName,
    fullName: [userRecord.firstName, userRecord.lastName].filter(Boolean).join(' '),
    email: userRecord.email,
    role: userRecord.role ? userRecord.role.roleName : 'Customer',
    roleId: userRecord.roleId,
    isActive: userRecord.isActive,
    createdAt: userRecord.createdAt,
    lastLoginAt: userRecord.lastLoginAt,
  };
}

async function listUsersForAdmin(query) {
  const searchTerm = (query.search || query.q || '').trim();
  const roleFilter = (query.role || '').trim();
  const activeFlag = parseBooleanFlag(query.isActive !== undefined ? query.isActive : query.active);

  const page = Number(query.page) || 1;
  const limit = Number(query.pageSize || query.limit) || 10;
  const skip = (page - 1) * limit;

  const where = {};

  if (searchTerm) {
    where.OR = [
      { firstName: { contains: searchTerm } },
      { lastName: { contains: searchTerm } },
      { email: { contains: searchTerm } },
    ];
  }

  if (roleFilter) {
    where.role = {
      roleName: roleFilter,
    };
  }

  if (activeFlag !== undefined) {
    where.isActive = activeFlag;
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        roleId: true,
        firstName: true,
        lastName: true,
        email: true,
        isActive: true,
        createdAt: true,
        lastLoginAt: true,
        role: {
          select: {
            id: true,
            roleName: true,
          },
        },
      },
    }),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    users: users.map(formatAdminUser),
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

module.exports = {
  listUsersForAdmin,
};
