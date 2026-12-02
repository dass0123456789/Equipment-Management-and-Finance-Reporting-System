const prisma = require('../utils/prisma');
const { resolveFiscalYear, buildFiscalYearFilter } = require('../utils/fiscalYear');
const placementService = require('./placement.service');

/**
 * ฟิลด์ Asset → คอลัมน์ในเล่ม (ใช้ล้าง layoutLines เฉพาะคอลัมน์ที่แก้)
 * วันที่/ประเภท/ชนิด ไม่ได้เก็บใน layoutLines (render จาก DB/หัวตารางทุกครั้ง)
 */
const FIELD_COLUMNS = {
  assetNumber: ['2'],
  name: ['3'],
  serialNumber: ['4'],
  price: ['5'],
  acquisitionMethod: ['6'],
  documentRef: ['7'],
  locationId: ['8'],
  disbursementProof: ['9'],
  changeDetails: ['10'],
  changeDocumentRef: ['11'],
  remarks: ['12'],
  custodian: ['12'],
};

const PLACEMENT_SELECT = {
  id: true,
  page: true,
  orderInPage: true,
  group: { select: { id: true, part: true, label: true } },
};

const normalizeComparable = (field, value) => {
  if (value === undefined) return undefined;
  if (field === 'price') {
    if (value === null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  if (field === 'acquisitionDate') {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.getTime();
  }
  if (value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
};

class AssetService {
  /**
   * Build a Prisma where clause from query params (ใช้ร่วมกับ list / stats / recent)
   */
  buildWhere(queryParams = {}) {
    const { search, categoryId, locationId, equipmentTypeId, status, unplaced } = queryParams;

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

    if (unplaced === true || unplaced === 'true' || unplaced === '1') {
      where.placements = { none: {} };
    }

    const fiscalYear = resolveFiscalYear(queryParams.fiscalYear ?? queryParams.year);
    const acquisitionDate = buildFiscalYearFilter(fiscalYear);
    if (acquisitionDate) {
      where.acquisitionDate = acquisitionDate;
    }

    if (search && search.trim() !== '') {
      const term = search.trim();
      where.OR = [
        { name: { contains: term } },
        { assetNumber: { contains: term } },
        { serialNumber: { contains: term } },
        { documentRef: { contains: term } },
        { custodian: { contains: term } },
        { remarks: { contains: term } },
      ];
    }

    return where;
  }

  /**
   * List assets with filtering, searching, and pagination
   */
  async getAll(queryParams = {}) {
    const page = parseInt(queryParams.page, 10) || 1;
    const limit = parseInt(queryParams.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const where = this.buildWhere(queryParams);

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
          placements: { select: PLACEMENT_SELECT },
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
        placements: { select: PLACEMENT_SELECT },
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
   * Get summary statistics of assets (รองรับตัวกรองปีงบประมาณ/ประเภท/หน่วยงาน)
   */
  async getStats(queryParams = {}) {
    const where = this.buildWhere(queryParams);

    const [total, active, repairing, disposed, priceAggregate] = await Promise.all([
      prisma.asset.count({ where }),
      prisma.asset.count({ where: { ...where, status: 'ACTIVE' } }),
      prisma.asset.count({ where: { ...where, status: 'REPAIRING' } }),
      prisma.asset.count({ where: { ...where, status: 'DISPOSED' } }),
      prisma.asset.aggregate({ where, _sum: { price: true } }),
    ]);

    return {
      total,
      active,
      repairing,
      disposed,
      totalValue: Number(priceAggregate._sum.price || 0),
    };
  }

  /**
   * Get recent assets (รองรับตัวกรองปีงบประมาณ/ประเภท/หน่วยงาน)
   */
  async getRecent(limit = 10, queryParams = {}) {
    const take = parseInt(limit, 10) || 10;
    const where = this.buildWhere(queryParams);

    return prisma.asset.findMany({
      where,
      take,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        equipmentType: true,
        location: true,
      },
    });
  }

  /**
   * Create a new asset — บังคับเลือกกลุ่มหน้าในเล่ม แล้วต่อท้ายกลุ่มให้อัตโนมัติ
   */
  async create(data) {
    if (!data.groupId) {
      const error = new Error('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการจัดครุภัณฑ์เข้าเล่ม');
      error.statusCode = 400;
      throw error;
    }

    const group = await prisma.registerGroup.findUnique({ where: { id: data.groupId } });
    if (!group) {
      const error = new Error('ไม่พบกลุ่มหน้าที่เลือก');
      error.statusCode = 400;
      throw error;
    }

    // Check if asset number already exists
    const existing = await prisma.asset.findUnique({
      where: { assetNumber: data.assetNumber.trim() },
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

    const docRef = data.documentRef !== undefined ? data.documentRef : data.documentReference;

    return prisma.$transaction(async (tx) => {
      const created = await tx.asset.create({
        data: {
          assetNumber: data.assetNumber.trim(),
          name: data.name.trim(),
          serialNumber: data.serialNumber ? data.serialNumber.trim() : null,
          price: data.price !== undefined && data.price !== null && data.price !== '' ? data.price : null,
          acquisitionDate: data.acquisitionDate ? new Date(data.acquisitionDate) : null,
          acquisitionMethod: data.acquisitionMethod ? data.acquisitionMethod.trim() : null,
          documentRef: docRef ? docRef.trim() : null,
          disbursementProof: data.disbursementProof ? data.disbursementProof.trim() : null,
          changeDetails: data.changeDetails ? data.changeDetails.trim() : null,
          changeDocumentRef: data.changeDocumentRef ? data.changeDocumentRef.trim() : null,
          custodian: data.custodian ? data.custodian.trim() : null,
          status: data.status || 'ACTIVE',
          remarks: data.remarks ? data.remarks.trim() : null,
          categoryId: data.categoryId,
          equipmentTypeId: data.equipmentTypeId,
          locationId: data.locationId,
        },
      });

      // ต่อท้ายกลุ่มที่เลือก (สร้างแผ่นใหม่ให้เองถ้าแผ่นเต็ม)
      const forPlacement = await tx.asset.findUnique({
        where: { id: created.id },
        include: { category: true, equipmentType: true, location: true },
      });
      await placementService.appendToGroup(tx, group, [{ asset: forPlacement, layoutLines: null }], {
        page: data.page,
        newPage: data.newPage === true,
        mode: 'strict',
      });

      return tx.asset.findUnique({
        where: { id: created.id },
        include: {
          category: true,
          equipmentType: true,
          location: true,
          placements: { select: PLACEMENT_SELECT },
        },
      });
    });
  }

  /**
   * Update an existing asset
   * - ฟิลด์ที่แก้ → ล้าง layoutLines เฉพาะคอลัมน์นั้นในทุก placement (ให้ export render จาก DB)
   * - เปลี่ยนกลุ่ม → ย้าย placement เดิม (ลบอันเก่า ต่อท้ายกลุ่มใหม่) โดยคง layoutLines ไว้
   */
  async update(id, data) {
    const current = await prisma.asset.findUnique({
      where: { id },
      include: { placements: { include: { group: true } } },
    });
    if (!current) {
      const error = new Error('Asset not found');
      error.statusCode = 404;
      throw error;
    }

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
    if (data.price !== undefined) updatePayload.price = data.price !== null && data.price !== '' ? data.price : null;
    if (data.acquisitionDate !== undefined) updatePayload.acquisitionDate = data.acquisitionDate ? new Date(data.acquisitionDate) : null;
    if (data.acquisitionMethod !== undefined) updatePayload.acquisitionMethod = data.acquisitionMethod ? data.acquisitionMethod.trim() : null;

    const docRef = data.documentRef !== undefined ? data.documentRef : data.documentReference;
    if (docRef !== undefined) updatePayload.documentRef = docRef ? docRef.trim() : null;

    if (data.disbursementProof !== undefined) updatePayload.disbursementProof = data.disbursementProof ? data.disbursementProof.trim() : null;
    if (data.changeDetails !== undefined) updatePayload.changeDetails = data.changeDetails ? data.changeDetails.trim() : null;
    if (data.changeDocumentRef !== undefined) updatePayload.changeDocumentRef = data.changeDocumentRef ? data.changeDocumentRef.trim() : null;
    if (data.custodian !== undefined) updatePayload.custodian = data.custodian ? data.custodian.trim() : null;

    if (data.status !== undefined) updatePayload.status = data.status;
    if (data.remarks !== undefined) updatePayload.remarks = data.remarks ? data.remarks.trim() : null;
    if (data.categoryId !== undefined) updatePayload.categoryId = data.categoryId;
    if (data.equipmentTypeId !== undefined) updatePayload.equipmentTypeId = data.equipmentTypeId;
    if (data.locationId !== undefined) updatePayload.locationId = data.locationId;

    // คอลัมน์ในเล่มที่ต้องล้าง layoutLines (เฉพาะฟิลด์ที่ค่าเปลี่ยนจริง)
    const changedFields = [];
    for (const field of Object.keys(FIELD_COLUMNS)) {
      if (field === 'documentRef') {
        if (data.documentRef === undefined && data.documentReference === undefined) continue;
        const next = normalizeComparable(field, docRef);
        if (next !== normalizeComparable(field, current.documentRef)) changedFields.push(field);
        continue;
      }
      if (data[field] === undefined) continue;
      const next = normalizeComparable(field, data[field]);
      if (next !== normalizeComparable(field, current[field])) changedFields.push(field);
    }
    const clearedColumns = [...new Set(changedFields.flatMap((field) => FIELD_COLUMNS[field]))];

    const hasGroupIntent = data.groupId !== undefined && data.groupId !== null && data.groupId !== '';
    const hasPageIntent =
      (data.page !== undefined && data.page !== null && data.page !== '') || data.newPage === true;

    let targetGroup = null;
    if (hasGroupIntent) {
      targetGroup = await prisma.registerGroup.findUnique({ where: { id: data.groupId } });
      if (!targetGroup) {
        const error = new Error('ไม่พบกลุ่มหน้าที่เลือก');
        error.statusCode = 400;
        throw error;
      }
    }
    if (hasPageIntent && !hasGroupIntent && current.placements.length === 0) {
      const error = new Error('กรุณาเลือกกลุ่มหน้าในเล่มก่อนระบุแผ่นที่');
      error.statusCode = 400;
      throw error;
    }
    if ((hasGroupIntent || hasPageIntent) && current.placements.length > 1) {
      const error = new Error('ครุภัณฑ์นี้อยู่หลายกลุ่มในเล่ม กรุณาย้ายที่หน้า “จัดโครงเล่มทะเบียน”');
      error.statusCode = 400;
      throw error;
    }

    return prisma.$transaction(async (tx) => {
      if (Object.keys(updatePayload).length > 0) {
        await tx.asset.update({ where: { id }, data: updatePayload });
      }

      if (hasGroupIntent || hasPageIntent) {
        const [existingPlacement] = current.placements;
        const targetPage = data.newPage === true ? null : placementService.normalizePage(data.page);
        const pageChanged =
          data.newPage === true ||
          (targetPage !== null && existingPlacement && targetPage !== existingPlacement.page);

        if (!existingPlacement) {
          // รายการยังไม่ถูกจัดเข้าเล่ม → ต้องมีกลุ่มปลายทาง
          if (!targetGroup) {
            const error = new Error('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการจัดครุภัณฑ์เข้าเล่ม');
            error.statusCode = 400;
            throw error;
          }
          const freshAsset = await tx.asset.findUnique({
            where: { id },
            include: { category: true, equipmentType: true, location: true },
          });
          await placementService.appendToGroup(tx, targetGroup, [
            { asset: freshAsset, layoutLines: null },
          ], {
            page: targetPage,
            newPage: data.newPage === true,
            mode: 'strict',
          });
        } else {
          const moveGroup = targetGroup || existingPlacement.group;
          const groupChanged = Boolean(targetGroup && targetGroup.id !== existingPlacement.groupId);

          if (groupChanged || pageChanged) {
            await tx.registerPlacement.delete({ where: { id: existingPlacement.id } });
            const freshAsset = await tx.asset.findUnique({
              where: { id },
              include: { category: true, equipmentType: true, location: true },
            });
            await placementService.appendToGroup(tx, moveGroup, [
              { asset: freshAsset, layoutLines: existingPlacement.layoutLines ?? null },
            ], {
              page: targetPage,
              newPage: data.newPage === true,
              mode: 'strict',
            });
          }
        }
      }

      // ล้างเฉพาะคอลัมน์ที่เปลี่ยน (เก็บคีย์ไว้เป็น [] เพื่อให้ renderer fallback ไป DB)
      if (clearedColumns.length > 0) {
        const placements = await tx.registerPlacement.findMany({ where: { assetId: id } });
        for (const placement of placements) {
          if (!placement.layoutLines) continue;
          let parsed;
          try {
            parsed = JSON.parse(placement.layoutLines);
          } catch {
            continue;
          }
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;
          for (const column of clearedColumns) parsed[column] = [];
          await tx.registerPlacement.update({
            where: { id: placement.id },
            data: { layoutLines: JSON.stringify(parsed) },
          });
        }
      }

      return tx.asset.findUnique({
        where: { id },
        include: {
          category: true,
          equipmentType: true,
          location: true,
          placements: { select: PLACEMENT_SELECT },
        },
      });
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
