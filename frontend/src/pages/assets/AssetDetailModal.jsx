import React from 'react';
import Modal from '../../components/Modal';
import StatusBadge from '../../components/StatusBadge';
import { formatThaiDate, formatCurrency } from '../../utils/thaiDate';
import { IoPrintOutline, IoPencilOutline, IoDownloadOutline } from 'react-icons/io5';

export const AssetDetailModal = ({ isOpen, onClose, asset, onEdit }) => {
  if (!asset) return null;

  const qrUrl = asset.qrCodeUrl || `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(asset.assetNumber || '')}`;

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Code - ${asset.assetNumber}</title>
          <style>
            body {
              font-family: 'Sarabun', -apple-system, sans-serif;
              text-align: center;
              padding: 20px;
            }
            .card {
              display: inline-block;
              border: 2px solid #2563eb;
              border-radius: 12px;
              padding: 16px;
              max-width: 300px;
            }
            .title {
              font-size: 14px;
              font-weight: bold;
              color: #1e3a8a;
              margin-bottom: 4px;
            }
            .subtitle {
              font-size: 11px;
              color: #64748b;
              margin-bottom: 12px;
            }
            img {
              width: 180px;
              height: 180px;
            }
            .asset-num {
              font-family: monospace;
              font-size: 14px;
              font-weight: bold;
              color: #0f172a;
              margin-top: 10px;
            }
            .asset-name {
              font-size: 12px;
              color: #334155;
              margin-top: 4px;
            }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="title">กรมประชาสัมพันธ์</div>
            <div class="subtitle">ระบบบริหารจัดการครุภัณฑ์ (EMFRS)</div>
            <img src="${qrUrl}" alt="${asset.assetNumber}" />
            <div class="asset-num">${asset.assetNumber}</div>
            <div class="asset-name">${asset.name}</div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(() => window.close(), 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const detailItems = [
    { label: 'วัน เดือน ปี ที่ได้มา (4)', value: formatThaiDate(asset.acquisitionDate, 'full') },
    { label: 'เลขที่หรือรหัสครุภัณฑ์ (4)', value: asset.assetNumber, mono: true, bold: true },
    { label: 'ชื่อ/รายการ ยี่ห้อ ชนิด แบบ ขนาด (4)', value: asset.name, bold: true },
    { label: 'หมายเลขและทะเบียน S/N (4)', value: asset.serialNumber || '-', mono: true },
    { label: 'ราคาต่อหน่วย (4)', value: formatCurrency(asset.price), bold: true },
    { label: 'วิธีการได้มา (4)', value: asset.acquisitionMethod || '-' },
    { label: 'เลขที่เอกสาร (4)', value: asset.documentRef || '-' },
    { label: 'ใช้ประจำที่ (5)', value: asset.location?.name || asset.locationName || '-' },
    { label: 'หลักฐานการจ่าย (6)', value: asset.disbursementProof || '-' },
    { label: 'รายการเปลี่ยนแปลง (7)', value: asset.changeDetails || '-' },
    { label: 'เลขที่เอกสารการเปลี่ยนแปลง (8)', value: asset.changeDocumentRef || '-' },
    { label: 'ผู้ใช้ครุภัณฑ์ / ผู้รับผิดชอบ (10)', value: asset.custodian || '-' },
    { label: 'ประเภทครุภัณฑ์ (2)', value: asset.category?.name || asset.categoryName || '-' },
    { label: 'ชนิดครุภัณฑ์ (3)', value: asset.equipmentType?.name || asset.equipmentTypeName || '-' },
    { label: 'สถานะ', custom: <StatusBadge status={asset.status} /> },
    { label: 'วันที่บันทึกเข้าระบบ', value: formatThaiDate(asset.createdAt || asset.acquisitionDate) },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="รายละเอียดทะเบียนครุภัณฑ์"
      subtitle={`รหัสครุภัณฑ์: ${asset.assetNumber}`}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-6">
        {/* Main Grid: Details + QR Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Details Table */}
          <div className="lg:col-span-2 bg-slate-50/70 rounded-xl p-5 border border-slate-100">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-sm">
              {detailItems.map((item, idx) => (
                <div key={idx} className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    {item.label}
                  </span>
                  <div className="mt-0.5">
                    {item.custom ? (
                      item.custom
                    ) : (
                      <span
                        className={`text-slate-800 ${item.bold ? 'font-semibold' : ''} ${
                          item.mono ? 'font-mono text-xs sm:text-sm' : ''
                        }`}
                      >
                        {item.value}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Remarks */}
            {asset.remarks && (
              <div className="mt-5 pt-4 border-t border-slate-200">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  หมายเหตุ (9)
                </span>
                <p className="mt-1 text-sm text-slate-700 whitespace-pre-line bg-white p-3 rounded-lg border border-slate-200">
                  {asset.remarks}
                </p>
              </div>
            )}

            {/* ตำแหน่งในเล่มทะเบียน */}
            <div className="mt-5 pt-4 border-t border-slate-200">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                ตำแหน่งในเล่มทะเบียน
              </span>
              {Array.isArray(asset.placements) && asset.placements.length > 0 ? (
                <ul className="mt-1.5 space-y-1 text-sm text-slate-700">
                  {asset.placements.map((placement) => (
                    <li key={placement.id} className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-[11px] font-semibold text-blue-700">
                        ส่วนที่ {placement.group?.part}
                      </span>
                      <span>{placement.group?.label}</span>
                      <span className="text-slate-400">·</span>
                      <span>แผ่นที่ {placement.page}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  ยังไม่ถูกจัดเข้าเล่ม
                </p>
              )}
            </div>
          </div>

          {/* QR Code Card */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 flex flex-col items-center justify-between text-center shadow-xs">
            <div>
              <div className="text-xs font-bold text-blue-700 tracking-tight uppercase">
                กรมประชาสัมพันธ์
              </div>
              <div className="text-[11px] text-slate-500 mb-3">รหัสระบุครุภัณฑ์</div>

              <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs inline-block">
                <img
                  src={qrUrl}
                  alt={`QR ${asset.assetNumber}`}
                  className="w-40 h-40 object-contain mx-auto"
                />
              </div>

              <div className="mt-3 font-mono text-sm font-bold text-slate-900 break-all">
                {asset.assetNumber}
              </div>
              <div className="mt-1 text-xs text-slate-600 line-clamp-2 px-2">
                {asset.name}
              </div>
            </div>

            <div className="w-full mt-5 space-y-2">
              <button
                type="button"
                onClick={handlePrint}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
              >
                <IoPrintOutline className="text-sm" />
                <span>พิมพ์ QR สติกเกอร์</span>
              </button>

              <a
                href={qrUrl}
                download={`QR-${asset.assetNumber}.png`}
                target="_blank"
                rel="noreferrer"
                className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors border border-blue-200"
              >
                <IoDownloadOutline className="text-sm" />
                <span>ดาวน์โหลดรูปภาพ</span>
              </a>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="text-xs text-slate-400">
            แก้ไขล่าสุด: {formatThaiDate(asset.updatedAt || asset.createdAt, 'full')}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-lg font-medium transition-colors"
            >
              ปิดหน้าต่าง
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(asset);
                }}
                className="px-4 py-2 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium shadow-xs transition-colors flex items-center gap-1.5"
              >
                <IoPencilOutline />
                <span>แก้ไขข้อมูล</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AssetDetailModal;
