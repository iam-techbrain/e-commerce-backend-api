const express = require('express');
const AttributeController = require('../controllers/Attribute.controller');
const { verifyToken, requireAdmin } = require('../middleware/Auth.middleware');
const { validateBody } = require('../middleware/Validate.middleware');
const { attributeSchemas } = require('../validators/schemas');

const router = express.Router();

// 1. Get all attributes with their values (Public/Admin)
router.get('/', AttributeController.getAll);

// 2. Create a new master attribute (Protected Admin)
router.post('/', verifyToken, requireAdmin, validateBody(attributeSchemas.create), AttributeController.createAttribute);

// 3. Add a value to an attribute (Protected Admin)
router.post('/:id/values', verifyToken, requireAdmin, validateBody(attributeSchemas.addValue), AttributeController.addValue);

// 4. Delete an attribute value (Protected Admin)
router.delete('/values/:valueId', verifyToken, requireAdmin, AttributeController.deleteValue);

// 5. Delete an attribute (Protected Admin)
router.delete('/:id', verifyToken, requireAdmin, AttributeController.deleteAttribute);

module.exports = router;
