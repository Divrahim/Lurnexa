const { asyncHandler } = require('../utils');
const { registerSchema } = require('../validators/auth.validator');
const { registerUser } = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Validation failed',
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const user = await registerUser(parsed.data);

  return res.status(201).json({
    success: true,
    data: { user },
    message: 'Account registered successfully',
    errors: null,
  });
});

module.exports = {
  register,
};
