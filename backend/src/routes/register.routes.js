const express = require('express');
const registerController = require('../controllers/register.controller');
const authenticate = require('../middleware/auth');
const authorize = require('../middleware/authorize');

const router = express.Router();

router.use(authenticate);
router.use(authorize('ADMIN', 'ASSET_MANAGER'));

router.get('/groups', registerController.listGroups);
router.post('/groups', registerController.createGroup);
router.patch('/groups/:id', registerController.updateGroup);
router.delete('/groups/:id', registerController.deleteGroup);
router.get('/groups/:id/pages', registerController.getGroupPages);
router.get('/groups/:id/slots', registerController.getGroupSlots);
router.post('/groups/:id/pages', registerController.insertPage);
router.patch('/placements/:id', registerController.updatePlacement);
router.post('/placements', registerController.addAssetToGroup);
router.delete('/placements/:id', registerController.deletePlacement);
router.get('/unplaced', registerController.getUnplaced);
router.post('/assign-unplaced', registerController.assignUnplaced);

module.exports = router;
