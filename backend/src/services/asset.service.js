const prisma = require('../utils/prisma');

class AssetService {
  /**
   * List assets with filtering, searching, and pagination
   */
  async getAll(queryParams = {}) {
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const { search, categoryId, locationId, equipmentTypeId, status } = queryParams;

    const where = {};

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (locationId) {
      where.locationId = locationId;
    }

    if (equipmentTypeId) {
      where.equipmentTypeId = equipmentTypeId;
    }

    if (status) {
      where.status = status;
    }

    if (search && search.trim() !== '') {
      const term = search.trim();
      where.OR = [
        { name: { contains: term } },
        { assetNumber: { contains: term } },
        { serialNumber: { contains: term } },
      ];
    }

    const [total, assets] = await prisma.$transaction([
      prisma.asset.count({ where }),
      prisma.asset.findMany({
        where,
        skip,
        take: limit,
        include: {
          category: true,
          equipmentType: true,
          location: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      assets,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Get single asset by ID
   */
  async getById(id) {
    const asset = await prisma.asset.findUnique({
      where: { id },
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });

    if (!asset) {
      const error = new Error('Asset not found');
      error.statusCode = 404;
      throw error;
    }

    return asset;
  }

  /**
   * Get single asset by assetNumber
   */
  async getByAssetNumber(assetNumber) {
    const asset = await prisma.asset.findUnique({
      where: { assetNumber },
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });

    if (!asset) {
      const error = new Error(`Asset with number "${assetNumber}" not found`);
      error.statusCode = 404;
      throw error;
    }

    return asset;
  }

  /**
   * Create a new asset
   */
  async create(data) {
    // Check if asset number already exists
    const existing = await prisma.asset.findUnique({
      where: { assetNumber: data.assetNumber },
    });

    if (existing) {
      const error = new Error(`Asset number "${data.assetNumber}" already exists`);
      error.statusCode = 409;
      throw error;
    }

    // Verify relations exist
    const [category, equipmentType, location] = await Promise.all([
      prisma.category.findUnique({ where: { id: data.categoryId } }),
      prisma.equipmentType.findUnique({ where: { id: data.equipmentTypeId } }),
      prisma.location.findUnique({ where: { id: data.locationId } }),
    ]);

    if (!category) {
      const error = new Error('Invalid categoryId: Category does not exist');
      error.statusCode = 400;
      throw error;
    }

    if (!equipmentType) {
      const error = new Error('Invalid equipmentTypeId: Equipment Type does not exist');
      error.statusCode = 400;
      throw error;
    }

    if (!location) {
      const error = new Error('Invalid locationId: Location does not exist');
      error.statusCode = 400;
      throw error;
    }

    return prisma.asset.create({
      data: {
        assetNumber: data.assetNumber.trim(),
        name: data.name.trim(),
        serialNumber: data.serialNumber ? data.serialNumber.trim() : null,
        price: data.price !== undefined && data.price !== null ? data.price : null,
        acquisitionDate: data.acquisitionDate ? new Date(data.acquisitionDate) : null,
        acquisitionMethod: data.acquisitionMethod ? data.acquisitionMethod.trim() : null,
        documentRef: data.documentRef ? data.documentRef.trim() : null,
        status: data.status || 'ACTIVE',
        remarks: data.remarks ? data.remarks.trim() : null,
        categoryId: data.categoryId,
        equipmentTypeId: data.equipmentTypeId,
        locationId: data.locationId,
      },
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });
  }

  /**
   * Update an existing asset
   */
  async update(id, data) {
    await this.getById(id);

    // If updating assetNumber, check uniqueness
    if (data.assetNumber) {
      const existing = await prisma.asset.findUnique({
        where: { assetNumber: data.assetNumber.trim() },
      });

      if (existing && existing.id !== id) {
        const error = new Error(`Asset number "${data.assetNumber}" is already in use by another asset`);
        error.statusCode = 409;
        throw error;
      }
    }

    // If updating relations, verify they exist
    if (data.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!category) {
        const error = new Error('Invalid categoryId: Category does not exist');
        error.statusCode = 400;
        throw error;
      }
    }

    if (data.equipmentTypeId) {
      const eqType = await prisma.equipmentType.findUnique({ where: { id: data.equipmentTypeId } });
      if (!eqType) {
        const error = new Error('Invalid equipmentTypeId: Equipment Type does not exist');
        error.statusCode = 400;
        throw error;
      }
    }

    if (data.locationId) {
      const location = await prisma.location.findUnique({ where: { id: data.locationId } });
      if (!location) {
        const error = new Error('Invalid locationId: Location does not exist');
        error.statusCode = 400;
        throw error;
      }
    }

    const updatePayload = {};
    if (data.assetNumber !== undefined) updatePayload.assetNumber = data.assetNumber.trim();
    if (data.name !== undefined) updatePayload.name = data.name.trim();
    if (data.serialNumber !== undefined) updatePayload.serialNumber = data.serialNumber ? data.serialNumber.trim() : null;
    if (data.price !== undefined) updatePayload.price = data.price !== null ? data.price : null;
    if (data.acquisitionDate !== undefined) updatePayload.acquisitionDate = data.acquisitionDate ? new Date(data.acquisitionDate) : null;
    if (data.acquisitionMethod !== undefined) updatePayload.acquisitionMethod = data.acquisitionMethod ? data.acquisitionMethod.trim() : null;
    if (data.documentRef !== undefined) updatePayload.documentRef = data.documentRef ? data.documentRef.trim() : null;
    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.remarks !== undefined) updatePayload.remarks = data.remarks ? data.remarks.trim() : null;
    if (data.categoryId !== undefined) updatePayload.categoryId = data.categoryId;
    if (data.equipmentTypeId !== undefined) updatePayload.equipmentTypeId = data.equipmentTypeId;
    if (data.locationId !== undefined) updatePayload.locationId = data.locationId;

    return prisma.asset.update({
      where: { id },
      data: updatePayload,
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });
  }

  /**
   * Delete an asset
   */
  async delete(id) {
    await this.getById(id);

    await prisma.asset.delete({
      where: { id },
    });

    return true;
  }
}

module.exports = new AssetService();
