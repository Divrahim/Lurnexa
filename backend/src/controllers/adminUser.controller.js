const { asyncHandler } = require('../utils');
const { listUsersQuerySchema } = require('../validators/adminUser.validator');
const { listUsersForAdmin } = require('../services/adminUser.service');

const getAdminUsers = asyncHandler(async (req, res) => {
  const parsed = listUsersQuerySchema.safeParse(req.query || {});
  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Validation failed',
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const result = await listUsersForAdmin(parsed.data);

  return res.status(200).json({
    success: true,
    data: result,
    message: 'Users fetched successfully',
    errors: null,
  });
});

module.exports = {
  getAdminUsers,
};
