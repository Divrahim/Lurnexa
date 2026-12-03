const { asyncHandler } = require('../utils');
const { setAuthCookies } = require('../utils/auth');
const { registerSchema, loginSchema } = require('../validators/auth.validator');
const { registerUser, loginUser } = require('../services/auth.service');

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

const login = asyncHandler(async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      data: null,
      message: 'Validation failed',
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { user, accessToken, refreshToken } = await loginUser(parsed.data);
  setAuthCookies(res, { accessToken, refreshToken });

  return res.status(200).json({
    success: true,
    data: { user },
    message: 'Login successful',
    errors: null,
  });
});

module.exports = {
  register,
  login,
};
