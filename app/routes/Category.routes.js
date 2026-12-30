const express = require('express');
const CategoryController = require('../controllers/Category.controller');
const upload = require('../middleware/Upload.middleware');
const { verifyToken, requireAdmin } = require('../middleware/Auth.middleware');
const { validateBody } = require('../middleware/Validate.middleware');
const { categorySchemas } = require('../validators/schemas');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Category Management APIs (with Image Upload & Product Constraint Check)
 */

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: Fetch all categories
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: List of categories with product counts
 */
router.get('/', CategoryController.getAll);

/**
 * @swagger
 * /api/categories/{id}:
 *   get:
 *     summary: Fetch category by ID
 *     tags: [Categories]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Category details with associated products
 */
router.get('/:id', CategoryController.getById);

/**
 * @swagger
 * /api/categories:
 *   post:
 *     summary: Add a new category (Protected, Image Upload Supported)
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Category created successfully
 */
router.post('/', verifyToken, requireAdmin, upload.category.single('image'), validateBody(categorySchemas.create), CategoryController.create);

/**
 * @swagger
 * /api/categories/{id}:
 *   put:
 *     summary: Update an existing category (Protected, Image Upload Supported)
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Category updated successfully
 */
router.put('/:id', verifyToken, requireAdmin, upload.category.single('image'), validateBody(categorySchemas.update, { allowAtLeastOne: true }), CategoryController.update);

/**
 * @swagger
 * /api/categories/{id}:
 *   delete:
 *     summary: Delete a category (Protected - Fails if Products exist in this category)
 *     tags: [Categories]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Category deleted successfully
 *       400:
 *         description: Cannot delete category! Products exist in this category.
 */
router.delete('/:id', verifyToken, requireAdmin, CategoryController.delete);

module.exports = router;
