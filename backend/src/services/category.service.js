const prisma = require('../utils/prisma');

class CategoryService {
  async getAll() {
    return prisma.category.findMany({
      include: {
        _count: {
          select: { assets: true },
        },
      },
      orderBy: [{ code: 'asc' }, { name: 'asc' }],
    });
  }

  async getById(id) {
    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: { assets: true },
        },
      },
    });

    if (!category) {
      const error = new Error('Category not found');
      error.statusCode = 404;
      throw error;
    }

    return category;
  }

  async create({ code, name }) {
    return prisma.category.create({
      data: {
        code: code ? code.trim() : null,
        name: name.trim(),
      },
    });
  }

  async update(id, { code, name }) {
    await this.getById(id);

    const data = {};
    if (name !== undefined) data.name = name.trim();
    if (code !== undefined) data.code = code ? code.trim() : null;

    return prisma.category.update({
      where: { id },
      data,
    });
  }

  async delete(id) {
    await this.getById(id);

    const assetCount = await prisma.asset.count({
      where: { categoryId: id },
    });

    if (assetCount > 0) {
      const error = new Error(
        `Cannot delete category: ${assetCount} asset(s) are currently associated with it`
      );
      error.statusCode = 400;
      throw error;
    }

    await prisma.category.delete({
      where: { id },
    });

    return true;
  }
}

module.exports = new CategoryService();
