const { z } = require('zod');

const listUsersQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  q: z.string().trim().max(150).optional(),
  role: z.string().trim().max(100).optional(),
  isActive: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
  active: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

module.exports = {
  listUsersQuerySchema,
};
