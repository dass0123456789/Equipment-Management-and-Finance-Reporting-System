/**
 * Register Layout Service — จัดการ "โครงเล่มทะเบียน" (กลุ่ม → แผ่นที่ → ตำแหน่งรายการ)
 *
 * กติกาสำคัญ (ดู PROGRESS_REGISTER_BOOK.md ข้อ 2):
 * - เลขแผ่นที่เป็นข้อมูลถาวร ห้าม renumber เงียบ ๆ
 * - การแทรกแผ่นกลาง = เลื่อนแผ่นที่ของรายการและกลุ่มที่อยู่ถัดไปทั้งหมด (ทั้งเล่มของ part)
 * - แผ่นที่ที่ไม่มีรายการเหลือจะไม่ถูก render (ข้าม) แต่ไม่ renumber
 */
const prisma = require('../utils/prisma');
const placementService = require('./placement.service');

const VALID_PARTS = [1, 2, 3];

function assertPart(part) {
  const value = Number(part);
  if (!VALID_PARTS.includes(value)) {
    const error = new Error('ส่วนของเล่มต้องเป็น 1, 2 หรือ 3 (ตัดโอน) เท่านั้น');
    error.statusCode = 400;
    throw error;
  }
  return value;
}

function assertGroup(group) {
  if (!group) {
    const error = new Error('ไม่พบกลุ่มหน้าในเล่มที่ระบุ');
    error.statusCode = 404;
    throw error;
  }
  return group;
}

class RegisterLayoutService {
  /** รายการกลุ่มของเล่ม พร้อมจำนวนรายการและช่วงแผ่นที่ที่มีข้อมูลจริง */
  async listGroups({ part }) {
    const partNumber = assertPart(part);
    const groups = await prisma.registerGroup.findMany({
      where: { part: partNumber },
      orderBy: [{ orderIndex: 'asc' }, { pageStart: 'asc' }],
      include: { placements: { select: { page: true } } },
    });

    return groups.map((group) => {
      const pageCounts = new Map();
      for (const placement of group.placements) {
        pageCounts.set(placement.page, (pageCounts.get(placement.page) || 0) + 1);
      }
      const usedPages = [...pageCounts.keys()].sort((a, b) => a - b);
      return {
        id: group.id,
        part: group.part,
        label: group.label,
        pageStart: group.pageStart,
        pageEnd: group.pageEnd,
        coverTitle: group.coverTitle,
        transferTo: group.transferTo || null,
        orderIndex: group.orderIndex,
        itemCount: group.placements.length,
        usedPages,
        pageCount: usedPages.length,
        emptyPages: Array.from(
          { length: Math.max(group.pageEnd - group.pageStart + 1, 0) },
          (_, index) => group.pageStart + index
        ).filter((page) => !pageCounts.has(page)),
      };
    });
  }

  /** หน้าและรายการทั้งหมดของกลุ่มเดียว */
  async getGroupPages(groupId) {
    const group = await prisma.registerGroup.findUnique({
      where: { id: groupId },
      include: {
        placements: {
          orderBy: [{ page: 'asc' }, { orderInPage: 'asc' }],
          include: {
            asset: {
              include: { category: true, equipmentType: true, location: true },
            },
          },
        },
      },
    });
    assertGroup(group);

    const pages = new Map();
    for (const placement of group.placements) {
      if (!pages.has(placement.page)) {
        pages.set(placement.page, { page: placement.page, placements: [] });
      }
      pages.get(placement.page).placements.push({
        id: placement.id,
        assetId: placement.assetId,
        orderInPage: placement.orderInPage,
        layoutLines: placement.layoutLines ? JSON.parse(placement.layoutLines) : null,
        asset: placement.asset,
      });
    }

    return {
      id: group.id,
      part: group.part,
      label: group.label,
      pageStart: group.pageStart,
      pageEnd: group.pageEnd,
      coverTitle: group.coverTitle,
      transferTo: group.transferTo || null,
      pages: [...pages.values()].sort((a, b) => a.page - b.page),
    };
  }

  async createGroup({ part, label, pageStart, pageEnd, coverTitle, transferTo, orderIndex }) {
    const partNumber = assertPart(part);
    if (!label || String(label).trim() === '') {
      const error = new Error('กรุณาระบุชื่อกลุ่มหน้า');
      error.statusCode = 400;
      throw error;
    }

    const hasRange =
      pageStart !== undefined && pageStart !== null && pageStart !== '' &&
      pageEnd !== undefined && pageEnd !== null && pageEnd !== '';

    let start;
    let end;
    if (hasRange) {
      start = Number(pageStart);
      end = Number(pageEnd);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) {
        const error = new Error('ช่วงแผ่นที่ต้องถูกต้อง (เริ่มต้น ≥ 1 และสิ้นสุด ≥ เริ่มต้น)');
        error.statusCode = 400;
        throw error;
      }
    } else {
      // สร้างกลุ่มใหม่ต่อท้ายส่วนนั้น: pageStart = pageEnd = เลขแผ่นสูงสุด + 1 (ยังไม่มีกลุ่ม → 1)
      const maxPage = await prisma.registerGroup.aggregate({
        where: { part: partNumber },
        _max: { pageEnd: true },
      });
      start = end = (maxPage._max.pageEnd ?? 0) + 1;
    }

    const maxOrder = await prisma.registerGroup.aggregate({
      where: { part: partNumber },
      _max: { orderIndex: true },
    });

    return prisma.registerGroup.create({
      data: {
        part: partNumber,
        label: String(label).trim(),
        pageStart: start,
        pageEnd: end,
        coverTitle: coverTitle || null,
        transferTo: partNumber === 3 ? transferTo || null : null,
        orderIndex: Number.isInteger(Number(orderIndex))
          ? Number(orderIndex)
          : (maxOrder._max.orderIndex ?? -1) + 1,
      },
    });
  }

  async updateGroup(groupId, data) {
    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);

    const patch = {};
    if (data.label !== undefined) {
      if (String(data.label).trim() === '') {
        const error = new Error('ชื่อกลุ่มหน้าห้ามว่าง');
        error.statusCode = 400;
        throw error;
      }
      patch.label = String(data.label).trim();
    }
    if (data.pageStart !== undefined) patch.pageStart = Number(data.pageStart);
    if (data.pageEnd !== undefined) patch.pageEnd = Number(data.pageEnd);
    if (data.coverTitle !== undefined) patch.coverTitle = data.coverTitle || null;
    if (data.transferTo !== undefined) patch.transferTo = data.transferTo || null;
    if (data.orderIndex !== undefined) patch.orderIndex = Number(data.orderIndex);

    if (
      (patch.pageStart !== undefined && !Number.isInteger(patch.pageStart)) ||
      (patch.pageEnd !== undefined && !Number.isInteger(patch.pageEnd))
    ) {
      const error = new Error('เลขแผ่นที่ต้องเป็นจำนวนเต็ม');
      error.statusCode = 400;
      throw error;
    }

    return prisma.registerGroup.update({ where: { id: groupId }, data: patch });
  }

  /** ลบกลุ่ม — รายการในกลุ่มจะถูกลบเฉพาะ placement ไม่ลบ Asset */
  async deleteGroup(groupId) {
    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);
    await prisma.registerGroup.delete({ where: { id: groupId } });
    return { id: groupId };
  }

  /** อัปเดตตำแหน่ง/บรรทัดของรายการในเล่ม */
  async updatePlacement(placementId, data) {
    const placement = await prisma.registerPlacement.findUnique({ where: { id: placementId } });
    if (!placement) {
      const error = new Error('ไม่พบรายการในเล่มที่ระบุ');
      error.statusCode = 404;
      throw error;
    }

    const patch = {};
    if (data.page !== undefined) {
      const page = Number(data.page);
      if (!Number.isInteger(page) || page < 1) {
        const error = new Error('เลขแผ่นที่ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป');
        error.statusCode = 400;
        throw error;
      }
      patch.page = page;
    }
    if (data.orderInPage !== undefined) {
      patch.orderInPage = Number(data.orderInPage) || 0;
    }
    if (data.layoutLines !== undefined) {
      // รับได้ทั้ง object และ JSON string
      patch.layoutLines =
        data.layoutLines === null
          ? null
          : typeof data.layoutLines === 'string'
            ? data.layoutLines
            : JSON.stringify(data.layoutLines);
    }

    const updated = await prisma.registerPlacement.update({
      where: { id: placementId },
      data: patch,
    });

    // ขยายขอบเขตกลุ่มให้ครอบแผ่นที่ใหม่ (ถ้าจำเป็น)
    if (patch.page !== undefined) {
      const group = await prisma.registerGroup.findUnique({ where: { id: placement.groupId } });
      if (group && (patch.page < group.pageStart || patch.page > group.pageEnd)) {
        await prisma.registerGroup.update({
          where: { id: group.id },
          data: {
            pageStart: Math.min(group.pageStart, patch.page),
            pageEnd: Math.max(group.pageEnd, patch.page),
          },
        });
      }
    }

    return updated;
  }

  /**
   * แทรกแผ่นที่ใหม่ก่อนแผ่นที่ที่ระบุ — เลื่อนแผ่นที่ของทั้งเล่ม (part) ที่ ≥ แผ่นที่เป้าหมายขึ้น 1
   * @returns {{ page: number, shiftedPlacements: number, shiftedGroups: number }}
   */
  async insertPage(groupId, { beforePage }) {
    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);

    const target = Number(beforePage);
    if (!Number.isInteger(target) || target < 1) {
      const error = new Error('ต้องระบุแผ่นที่ที่จะแทรกก่อน (beforePage) เป็นจำนวนเต็ม');
      error.statusCode = 400;
      throw error;
    }

    return prisma.$transaction(async (tx) => {
      const placements = await tx.registerPlacement.findMany({
        where: { group: { part: group.part }, page: { gte: target } },
        select: { id: true },
      });
      for (const item of placements) {
        await tx.registerPlacement.update({
          where: { id: item.id },
          data: { page: { increment: 1 } },
        });
      }

      const groups = await tx.registerGroup.findMany({
        where: { part: group.part, pageStart: { gte: target } },
        select: { id: true, pageStart: true, pageEnd: true },
      });
      for (const item of groups) {
        await tx.registerGroup.update({
          where: { id: item.id },
          data: { pageStart: { increment: 1 }, pageEnd: { increment: 1 } },
        });
      }

      // กลุ่มที่ครอบแผ่นเป้าหมายแต่เริ่มก่อน target (แทรกกลางกลุ่ม) → ขยาย pageEnd
      // (ถ้า target == pageStart กลุ่มนั้นถูกเลื่อนทั้งช่วงไปแล้วในลูปด้านบน จึงไม่ต้อง +1 ซ้ำ)
      const owning = await tx.registerGroup.findUnique({ where: { id: groupId } });
      const insertedInsideOwning =
        owning && target > owning.pageStart && target <= owning.pageEnd;
      if (insertedInsideOwning) {
        await tx.registerGroup.update({
          where: { id: groupId },
          data: { pageEnd: { increment: 1 } },
        });
      }

      return {
        page: target,
        shiftedPlacements: placements.length,
        shiftedGroups: groups.length + (insertedInsideOwning ? 1 : 0),
      };
    });
  }

  /**
   * รายการที่ยังไม่ถูกจัดเข้าเล่มเลย (ไม่มี placement ในทุกส่วน)
   * เรียงตาม createdAt เพื่อให้การต่อท้ายคงลำดับการเพิ่มข้อมูล
   */
  async getUnplacedAssets() {
    return prisma.asset.findMany({
      where: { placements: { none: {} } },
      orderBy: { createdAt: 'asc' },
      include: { category: true, equipmentType: true, location: true },
    });
  }

  /** ข้อมูลแผ่นของกลุ่ม: ทุกแผ่นในช่วง + พื้นที่ใช้ไป/เหลือ + ตัวเลือกสร้างแผ่นใหม่ */
  async getGroupPageSlots(groupId) {
    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);
    const info = await placementService.getGroupPageInfo(prisma, group);
    return {
      id: group.id,
      part: group.part,
      label: group.label,
      pageStart: group.pageStart,
      pageEnd: group.pageEnd,
      slots: info.slots,
      lastPageWithItems: info.lastPageWithItems,
      newPage: info.newPage,
      capacity: placementService.DATA_ROWS_PER_PAGE,
    };
  }

  /**
   * นำรายการที่ยังไม่ถูกจัดเข้าเล่มไปต่อท้าย "กลุ่มปลายทาง" ที่เลือก
   * - รับเฉพาะ Asset ที่ยังไม่มี placement ในทุกส่วน (กันการดูดข้ามส่วน)
   * - ต่อท้ายตามลำดับ createdAt; เริ่มที่แผ่นที่เลือก (หรือสร้างแผ่นใหม่) และไล่ต่อเมื่อเต็ม
   */
  async assignUnplaced({ part, groupId, assetIds, page, newPage }) {
    if (!groupId) {
      const error = new Error('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการจัดรายการเข้าเล่ม');
      error.statusCode = 400;
      throw error;
    }

    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);
    if (part !== undefined && Number(part) !== group.part) {
      const error = new Error('กลุ่มปลายทางไม่ได้อยู่ในส่วนของเล่มที่เลือก');
      error.statusCode = 400;
      throw error;
    }

    const where = { placements: { none: {} } };
    if (Array.isArray(assetIds) && assetIds.length > 0) {
      where.id = { in: assetIds };
    }
    const assets = await prisma.asset.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      include: { category: true, equipmentType: true, location: true },
    });

    if (assets.length === 0) {
      return { part: group.part, groupId: group.id, assigned: 0, pages: [], page: group.pageEnd };
    }

    const result = await prisma.$transaction((tx) =>
      placementService.appendToGroup(
        tx,
        group,
        assets.map((asset) => ({ asset, layoutLines: null })),
        { page, newPage: newPage === true, mode: 'auto' }
      )
    );

    return {
      part: group.part,
      groupId: group.id,
      assigned: result.created.length,
      pages: result.pages,
      page: result.startPage,
      pageEnd: result.group.pageEnd,
    };
  }

  /**
   * เพิ่มครุภัณฑ์ "ที่มีอยู่แล้ว" เข้าเล่ม (ใช้ได้ทุกส่วน รวมเล่มตัดโอน)
   * - รายการเดียว (strict): แผ่นที่เลือกไม่พอ → 422
   * - ครุภัณฑ์อยู่ในกลุ่มนี้แล้ว → 409 (unique assetId+groupId)
   */
  async addAssetToGroup({ part, groupId, assetId, page, newPage }) {
    if (!groupId) {
      const error = new Error('กรุณาเลือกกลุ่มหน้าในเล่มที่ต้องการเพิ่มรายการ');
      error.statusCode = 400;
      throw error;
    }
    if (!assetId) {
      const error = new Error('กรุณาเลือกครุภัณฑ์ที่ต้องการเพิ่มเข้าเล่ม');
      error.statusCode = 400;
      throw error;
    }

    const group = await prisma.registerGroup.findUnique({ where: { id: groupId } });
    assertGroup(group);
    if (part !== undefined && part !== null && part !== '' && Number(part) !== group.part) {
      const error = new Error('กลุ่มปลายทางไม่ได้อยู่ในส่วนของเล่มที่เลือก');
      error.statusCode = 400;
      throw error;
    }

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
      include: { category: true, equipmentType: true, location: true },
    });
    if (!asset) {
      const error = new Error('ไม่พบครุภัณฑ์ที่ระบุ');
      error.statusCode = 404;
      throw error;
    }

    const existing = await prisma.registerPlacement.findUnique({
      where: { assetId_groupId: { assetId, groupId } },
    });
    if (existing) {
      const error = new Error(
        `ครุภัณฑ์ "${asset.assetNumber}" อยู่ในกลุ่ม “${group.label}” แล้ว (แผ่นที่ ${existing.page})`
      );
      error.statusCode = 409;
      throw error;
    }

    const result = await prisma.$transaction((tx) =>
      placementService.appendToGroup(tx, group, [{ asset, layoutLines: null }], {
        page,
        newPage: newPage === true,
        mode: 'strict',
      })
    );

    return {
      part: group.part,
      groupId: group.id,
      placementId: result.created[0]?.id || null,
      page: result.startPage,
      pageEnd: result.group.pageEnd,
      assetNumber: asset.assetNumber,
      name: asset.name,
    };
  }

  /** นำรายการออกจากเล่ม (ลบเฉพาะ placement ไม่ลบ Asset) */
  async deletePlacement(placementId) {
    const placement = await prisma.registerPlacement.findUnique({
      where: { id: placementId },
    });
    if (!placement) {
      const error = new Error('ไม่พบรายการในเล่มที่ระบุ');
      error.statusCode = 404;
      throw error;
    }
    await prisma.registerPlacement.delete({ where: { id: placementId } });
    return { id: placementId };
  }
}

module.exports = new RegisterLayoutService();
