const express = require('express');
const SubCategoryController = require('../controllers/SubCategory.controller');
const upload = require('../middleware/Upload.middleware');
const { verifyToken, requireAdmin } = require('../middleware/Auth.middleware');
const { validateBody } = require('../middleware/Validate.middleware');
const { subCategorySchemas } = require('../validators/schemas');

const router = express.Router();

router.get('/', SubCategoryController.getAll);
router.get('/:id', SubCategoryController.getById);
router.post('/', verifyToken, requireAdmin, upload.single('image'), validateBody(subCategorySchemas.create), SubCategoryController.create);
router.put('/:id', verifyToken, requireAdmin, upload.single('image'), validateBody(subCategorySchemas.update, { allowAtLeastOne: true }), SubCategoryController.update);
router.delete('/:id', verifyToken, requireAdmin, SubCategoryController.delete);

module.exports = router;
