const express = require('express');
const router = express.Router();
const { verifyTx } = require('../controllers/verifyController');

// Public endpoint: POST /api/verify-tx
router.post('/verify-tx', verifyTx);

// Convenience: GET /api/verify-tx?signature=...&expectedWallet=...
router.get('/verify-tx', verifyTx);

module.exports = router;
