const express = require('express');
const BrandController = require('../controllers/Brand.controller');
const upload = require('../middleware/Upload.middleware');
const { verifyToken, requireAdmin } = require('../middleware/Auth.middleware');
const { validateBody } = require('../middleware/Validate.middleware');
const { brandSchemas } = require('../validators/schemas');

const router = express.Router();

router.get('/', BrandController.getAll);
router.get('/:id', BrandController.getById);
router.post('/', verifyToken, requireAdmin, upload.brand.single('logo'), validateBody(brandSchemas.create), BrandController.create);
router.put('/:id', verifyToken, requireAdmin, upload.brand.single('logo'), validateBody(brandSchemas.update, { allowAtLeastOne: true }), BrandController.update);
router.delete('/:id', verifyToken, requireAdmin, BrandController.delete);

module.exports = router;
