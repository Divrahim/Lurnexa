const express = require('express');
const { register, login, refresh, logout, me } = require('../controllers/auth.controller');
const { loginRateLimiter } = require('../middlewares/rateLimiters');

const router = express.Router();

router.post('/register', register);
router.post('/login', loginRateLimiter, login);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', me);

module.exports = router;
