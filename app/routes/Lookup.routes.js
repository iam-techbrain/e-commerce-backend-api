const express = require('express');
const LookupController = require('../controllers/Lookup.controller');
const { verifyToken, requireAdmin } = require('../middleware/Auth.middleware');
const { validateBody } = require('../middleware/Validate.middleware');
const { lookupSchemas } = require('../validators/schemas');

const router = express.Router();

router.get('/', LookupController.getAll);
router.post('/', verifyToken, requireAdmin, validateBody(lookupSchemas.create), LookupController.create);
router.put('/:id', verifyToken, requireAdmin, validateBody(lookupSchemas.update, { allowAtLeastOne: true }), LookupController.update);
router.delete('/:id', verifyToken, requireAdmin, LookupController.delete);

module.exports = router;
