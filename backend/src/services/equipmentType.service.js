const prisma = require('../utils/prisma');

class EquipmentTypeService {
  async getAll() {
    return prisma.equipmentType.findMany({
      include: {
        _count: {
          select: { assets: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getById(id) {
    const equipmentType = await prisma.equipmentType.findUnique({
      where: { id },
      include: {
        _count: {
          select: { assets: true },
        },
      },
    });

    if (!equipmentType) {
      const error = new Error('Equipment type not found');
      error.statusCode = 404;
      throw error;
    }

    return equipmentType;
  }

  async create({ name }) {
    return prisma.equipmentType.create({
      data: {
        name: name.trim(),
      },
    });
  }

  async update(id, { name }) {
    await this.getById(id);

    return prisma.equipmentType.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });
  }

  async delete(id) {
    await this.getById(id);

    const assetCount = await prisma.asset.count({
      where: { equipmentTypeId: id },
    });

    if (assetCount > 0) {
      const error = new Error(
        `Cannot delete equipment type: ${assetCount} asset(s) are currently associated with it`
      );
      error.statusCode = 400;
      throw error;
    }

    await prisma.equipmentType.delete({
      where: { id },
    });

    return true;
  }
}

module.exports = new EquipmentTypeService();
