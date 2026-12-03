const express = require('express');
const { requireAuth, requireRole } = require('../middlewares/auth.middleware');
const { getAdminUsers } = require('../controllers/adminUser.controller');

const router = express.Router();

router.get('/users', requireAuth, requireRole('StoreOwner'), getAdminUsers);

module.exports = router;
