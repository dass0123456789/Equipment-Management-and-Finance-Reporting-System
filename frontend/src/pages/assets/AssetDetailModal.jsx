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
    { label: 'เลขครุภัณฑ์', value: asset.assetNumber, mono: true, bold: true },
    { label: 'ชื่อ/รายการ', value: asset.name, bold: true },
    { label: 'หมายเลขประจำเครื่อง (S/N)', value: asset.serialNumber || '-', mono: true },
    { label: 'สถานะ', custom: <StatusBadge status={asset.status} /> },
    { label: 'ประเภทครุภัณฑ์', value: asset.category?.name || asset.categoryName || '-' },
    { label: 'ชนิดครุภัณฑ์', value: asset.equipmentType?.name || asset.equipmentTypeName || '-' },
    { label: 'สถานที่จัดเก็บ', value: asset.location?.name || asset.locationName || '-' },
    { label: 'ราคาจัดซื้อ', value: formatCurrency(asset.price), bold: true },
    { label: 'วันที่ได้มา', value: formatThaiDate(asset.acquisitionDate, 'full') },
    { label: 'วิธีการได้มา', value: asset.acquisitionMethod || '-' },
    { label: 'หลักฐานเอกสาร', value: asset.documentReference || '-' },
    { label: 'วันที่บันทึกเข้าระบบ', value: formatThaiDate(asset.createdAt || asset.acquisitionDate) },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="รายละเอียดครุภัณฑ์"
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
                  หมายเหตุเพิ่มเติม
                </span>
                <p className="mt-1 text-sm text-slate-700 whitespace-pre-line bg-white p-3 rounded-lg border border-slate-200">
                  {asset.remarks}
                </p>
              </div>
            )}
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

              <div className="mt-3 font-mono font-bold text-xs text-slate-800">
                {asset.assetNumber}
              </div>
              <div className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                {asset.name}
              </div>
            </div>

            {/* Print & Download buttons */}
            <div className="mt-5 w-full flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
              >
                <IoPrintOutline className="w-4 h-4" />
                <span>พิมพ์ป้าย</span>
              </button>
              <a
                href={qrUrl}
                download={`QR_${asset.assetNumber}.png`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center p-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs transition-colors"
                title="ดาวน์โหลด QR Code"
              >
                <IoDownloadOutline className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            ปิดหน้าต่าง
          </button>

          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(asset);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-xs"
              >
                <IoPencilOutline className="w-4 h-4" />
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

