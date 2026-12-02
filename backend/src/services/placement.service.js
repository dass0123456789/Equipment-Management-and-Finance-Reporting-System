/**
 * Placement Service — กติกากลางของการ "จัดรายการเข้าเล่ม"
 *
 * ใช้ร่วมกันระหว่าง:
 * - Asset CRUD (สร้าง/แก้ไขครุภัณฑ์ → เลือกกลุ่ม + เลือกแผ่น)
 * - Register Layout (นำรายการที่ยังไม่ถูกจัดเข้าเล่มเข้าหลายรายการ)
 *
 * กติกา (ตกลงกับผู้ใช้):
 * - ผู้ใช้เลือกแผ่นที่จะต่อท้ายได้ หรือเลือก "สร้างแผ่นใหม่" (pageEnd + 1)
 * - ไม่ระบุแผ่น → ต่อท้าย "แผ่นสุดท้ายที่มีรายการจริง" (กลุ่มว่าง → pageStart)
 * - รายการเดียว (strict): แผ่นที่เลือกไม่พอ → 422 บอกพื้นที่ใช้ไป/เหลือ
 * - หลายรายการ (auto): เติมแผ่นที่เลือกให้เต็ม → ไล่แผ่นถัดไปในช่วงกลุ่ม → สร้างแผ่นใหม่ต่อท้าย
 * - เลขแผ่นเดิมไม่ถูกแก้ (ห้าม renumber); สร้างแผ่นใหม่ไม่ได้ถ้าเลขจะชนกลุ่มถัดไป
 */
const registerReportService = require('./register-report.service');

const DATA_ROWS_PER_PAGE = 22; // ต้องตรงกับ register-report.service.js (PAGE_BODY_PT)

/** จำนวนแถวของรายการ (ใช้ layoutLines ถ้ามี ไม่งั้นคำนวณจาก DB) */
function countLines(asset, layoutLines = null) {
  return registerReportService.countPlacementLines({ asset, layoutLines });
}

/** แปลงค่าจาก request เป็นเลขแผ่น (null = ไม่ระบุ) */
function normalizePage(value) {
  if (value === undefined || value === null || value === '') return null;
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : null;
}

/** โหลด placement ในกลุ่ม (ตัดรายการที่กำลังย้ายออกได้) พร้อมข้อมูลสำหรับนับบรรทัด */
async function loadGroupPlacements(client, group, excludePlacementIds = []) {
  const exclude = excludePlacementIds.filter(Boolean);
  return client.registerPlacement.findMany({
    where: {
      groupId: group.id,
      ...(exclude.length ? { id: { notIn: exclude } } : {}),
    },
    include: {
      asset: { include: { category: true, equipmentType: true, location: true } },
    },
    orderBy: [{ page: 'asc' }, { orderInPage: 'asc' }],
  });
}

/** สรุปพื้นที่ใช้ไปของแต่ละแผ่นในกลุ่ม */
function buildUsage(placements) {
  const usage = new Map();
  for (const placement of placements) {
    if (!usage.has(placement.page)) {
      usage.set(placement.page, { usedLines: 0, maxOrder: -1, itemCount: 0 });
    }
    const entry = usage.get(placement.page);
    entry.usedLines += countLines(placement.asset, placement.layoutLines);
    entry.maxOrder = Math.max(entry.maxOrder, placement.orderInPage ?? 0);
    entry.itemCount += 1;
  }
  return usage;
}

/** รายการแผ่นที่เลือกได้: ทุกแผ่นในช่วง pageStart–pageEnd (รวมแผ่นว่าง) + พื้นที่คงเหลือ */
function buildSlots(group, usage) {
  const slots = [];
  for (let page = group.pageStart; page <= group.pageEnd; page += 1) {
    const entry = usage.get(page) || { usedLines: 0, maxOrder: -1, itemCount: 0 };
    slots.push({
      page,
      usedLines: entry.usedLines,
      remaining: Math.max(0, DATA_ROWS_PER_PAGE - entry.usedLines),
      capacity: DATA_ROWS_PER_PAGE,
      itemCount: entry.itemCount,
      isFull: entry.usedLines >= DATA_ROWS_PER_PAGE,
    });
  }
  return slots;
}

/** แผ่นสุดท้ายที่มีรายการจริง (กลุ่มว่าง → pageStart) */
function findLastPageWithItems(group, usage) {
  let last = null;
  for (const [page, entry] of usage) {
    if (entry.itemCount > 0 && page >= group.pageStart && page <= group.pageEnd) {
      last = last === null ? page : Math.max(last, page);
    }
  }
  return last ?? group.pageStart;
}

/** ตรวจว่าสร้างแผ่นใหม่ (pageEnd + 1) ได้หรือไม่ — ต้องไม่ชนกลุ่มอื่นในส่วนเดียวกัน */
async function inspectNewPage(client, group) {
  const page = group.pageEnd + 1;
  const conflict = await client.registerGroup.findFirst({
    where: {
      part: group.part,
      id: { not: group.id },
      pageStart: { lte: page },
      pageEnd: { gte: page },
    },
  });

  return {
    page,
    canCreate: !conflict,
    conflictLabel: conflict?.label ?? null,
    reason: conflict
      ? `สร้างแผ่นใหม่ (แผ่นที่ ${page}) ไม่ได้ เพราะเลขแผ่นชนกับกลุ่ม “${conflict.label}” — ใช้ “แทรกแผ่นกลาง” ที่หน้า /reports/layout แทน`
      : null,
  };
}

/**
 * ข้อมูลแผ่นของกลุ่ม (ใช้ทั้ง UI ฟอร์มครุภัณฑ์ และ modal unplaced)
 * @returns {Promise<{slots: Array, lastPageWithItems: number, newPage: object}>}
 */
async function getGroupPageInfo(client, group, { excludePlacementIds = [] } = {}) {
  const placements = await loadGroupPlacements(client, group, excludePlacementIds);
  const usage = buildUsage(placements);
  return {
    slots: buildSlots(group, usage),
    lastPageWithItems: findLastPageWithItems(group, usage),
    newPage: await inspectNewPage(client, group),
  };
}

/**
 * ต่อท้ายรายการเข้าเล่มในกลุ่ม พร้อมเลือกแผ่น/สร้างแผ่นใหม่
 * @param {object} client PrismaClient หรือ tx
 * @param {object} group RegisterGroup
 * @param {Array<{asset: object, layoutLines?: string|null}>} items
 * @param {object} [options]
 * @param {number|string|null} [options.page] แผ่นที่ต้องการต่อท้าย
 * @param {boolean} [options.newPage] true = สร้างแผ่นใหม่ (pageEnd + 1)
 * @param {'strict'|'auto'} [options.mode] strict = รายการเดียว (ไม่พอ → 422), auto = เติมต่อหลายแผ่น
 * @param {Array<string>} [options.excludePlacementIds] ตัด placement ที่กำลังย้ายออกจากการนับพื้นที่
 * @returns {Promise<{created: Array, group: object, pages: number[], startPage: number}>}
 */
async function appendToGroup(client, group, items, options = {}) {
  const {
    page: rawPage = null,
    newPage = false,
    mode = 'auto',
    excludePlacementIds = [],
  } = options;

  if (!items.length) {
    return { created: [], group, pages: [], startPage: rawPage ?? group.pageStart };
  }

  // ตรวจรายการที่ยาวเกิน 1 แผ่นก่อน (จะทำให้ export 422 เสมอ)
  for (const item of items) {
    const lineCount = countLines(item.asset, item.layoutLines ?? null);
    if (lineCount > DATA_ROWS_PER_PAGE) {
      const error = new Error(
        `รายการ "${item.asset.name || item.asset.assetNumber}" มีข้อความ ${lineCount} บรรทัด เกินพื้นที่ 1 แผ่น (${DATA_ROWS_PER_PAGE} บรรทัด)`
      );
      error.statusCode = 422;
      throw error;
    }
  }

  const placements = await loadGroupPlacements(client, group, excludePlacementIds);
  const usage = buildUsage(placements);
  const requestedPage = normalizePage(rawPage);

  if (rawPage !== null && rawPage !== undefined && rawPage !== '' && requestedPage === null) {
    const error = new Error('เลขแผ่นที่ต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป');
    error.statusCode = 400;
    throw error;
  }

  let page;
  let pageEnd = group.pageEnd;

  if (newPage) {
    const info = await inspectNewPage(client, group);
    if (!info.canCreate) {
      const error = new Error(info.reason);
      error.statusCode = 409;
      throw error;
    }
    page = info.page;
    pageEnd = page;
  } else if (requestedPage !== null) {
    if (requestedPage < group.pageStart || requestedPage > group.pageEnd) {
      const error = new Error(
        `แผ่นที่ ${requestedPage} อยู่นอกช่วงของกลุ่ม “${group.label}” (แผ่นที่ ${group.pageStart}–${group.pageEnd})`
      );
      error.statusCode = 400;
      throw error;
    }
    page = requestedPage;
  } else {
    page = findLastPageWithItems(group, usage);
  }

  const startPage = page;
  const explicitPage = newPage || requestedPage !== null;
  // strict = ผู้ใช้เลือกแผ่นเอง (ไม่พอ → 422); ถ้าไม่ระบุแผ่นให้ต่อท้าย/สร้างแผ่นใหม่ให้อัตโนมัติ
  const strict = mode === 'strict' && explicitPage;
  let entry = usage.get(page) || { usedLines: 0, maxOrder: -1, itemCount: 0 };
  let usedLines = entry.usedLines;
  let nextOrder = entry.maxOrder + 1;
  const pagesTouched = new Set([page]);
  const created = [];

  /** ขึ้นแผ่นถัดไป (ในช่วงกลุ่ม) หรือสร้างแผ่นใหม่ต่อท้าย (ตรวจการชนกลุ่มถัดไป) */
  const advancePage = async () => {
    if (strict) {
      const error = new Error(
        `แผ่นที่ ${page} ใช้ไป ${usedLines}/${DATA_ROWS_PER_PAGE} แถว เหลือ ${Math.max(
          0,
          DATA_ROWS_PER_PAGE - usedLines
        )} แถว ไม่เพียงพอ — กรุณาเลือกแผ่นอื่นหรือเลือก “สร้างแผ่นใหม่”`
      );
      error.statusCode = 422;
      throw error;
    }

    if (page < pageEnd) {
      page += 1;
    } else {
      const info = await inspectNewPage(client, { ...group, pageEnd });
      if (!info.canCreate) {
        const error = new Error(
          `รายการไม่พอในแผ่นที่เลือก และกลุ่ม “${group.label}” ไม่ใช่กลุ่มสุดท้าย (สร้างแผ่นใหม่ไม่ได้: ${info.reason}) — กรุณาเลือกกลุ่มสุดท้ายหรือแบ่งรายการ`
        );
        error.statusCode = 422;
        throw error;
      }
      page = info.page;
      pageEnd = page;
    }

    entry = usage.get(page) || { usedLines: 0, maxOrder: -1, itemCount: 0 };
    usedLines = entry.usedLines;
    nextOrder = entry.maxOrder + 1;
    pagesTouched.add(page);
  };

  for (const item of items) {
    const lineCount = countLines(item.asset, item.layoutLines ?? null);

    // แผ่นว่างใส่ได้เลย; ถ้ามีของอยู่แล้วและไม่พอ → ขึ้นแผ่นถัดไป/สร้างแผ่นใหม่
    while (usedLines > 0 && usedLines + lineCount > DATA_ROWS_PER_PAGE) {
      await advancePage();
    }

    const placement = await client.registerPlacement.create({
      data: {
        assetId: item.asset.id,
        groupId: group.id,
        page,
        orderInPage: nextOrder,
        layoutLines: item.layoutLines ?? null,
      },
    });

    created.push(placement);
    usedLines += lineCount;
    nextOrder += 1;
  }

  let updatedGroup = group;
  if (pageEnd > group.pageEnd) {
    updatedGroup = await client.registerGroup.update({
      where: { id: group.id },
      data: { pageEnd },
    });
  }

  return {
    created,
    group: updatedGroup,
    pages: [...pagesTouched].sort((a, b) => a - b),
    startPage,
  };
}

module.exports = {
  DATA_ROWS_PER_PAGE,
  countLines,
  normalizePage,
  buildUsage,
  buildSlots,
  findLastPageWithItems,
  inspectNewPage,
  getGroupPageInfo,
  appendToGroup,
};
