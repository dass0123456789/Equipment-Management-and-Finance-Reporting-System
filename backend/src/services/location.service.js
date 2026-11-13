const prisma = require('../utils/prisma');

class LocationService {
  async getAll() {
    return prisma.location.findMany({
      include: {
        _count: {
          select: { assets: true },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async getById(id) {
    const location = await prisma.location.findUnique({
      where: { id },
      include: {
        _count: {
          select: { assets: true },
        },
      },
    });

    if (!location) {
      const error = new Error('Location not found');
      error.statusCode = 404;
      throw error;
    }

    return location;
  }

  async create({ name, agency }) {
    return prisma.location.create({
      data: {
        name: name.trim(),
        agency: agency ? agency.trim() : null,
      },
    });
  }

  async update(id, { name, agency }) {
    await this.getById(id);

    const data = {};
    if (name !== undefined) data.name = name.trim();
    if (agency !== undefined) data.agency = agency ? agency.trim() : null;

    return prisma.location.update({
      where: { id },
      data,
    });
  }

  async delete(id) {
    await this.getById(id);

    const assetCount = await prisma.asset.count({
      where: { locationId: id },
    });

    if (assetCount > 0) {
      const error = new Error(
        `Cannot delete location: ${assetCount} asset(s) are currently associated with it`
      );
      error.statusCode = 400;
      throw error;
    }

    await prisma.location.delete({
      where: { id },
    });

    return true;
  }
}

module.exports = new LocationService();
