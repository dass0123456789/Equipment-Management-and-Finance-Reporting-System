import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import assetApi from '../../api/assetApi';
import qrcodeApi from '../../api/qrcodeApi';
import LoadingSpinner from '../../components/LoadingSpinner';
import { formatThaiDate } from '../../utils/thaiDate';
import toast from 'react-hot-toast';
import {
  IoQrCodeOutline,
  IoPrintOutline,
  IoDownloadOutline,
  IoSearchOutline,
  IoCheckmarkCircle,
} from 'react-icons/io5';

export const QRCodePage = () => {
  const location = useLocation();

  const [assetNumber, setAssetNumber] = useState(location.state?.assetNumber || '');
  const [assetList, setAssetList] = useState([]);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [loadingAssets, setLoadingAssets] = useState(false);

  // Load existing assets for quick selection
  useEffect(() => {
    const fetchAssets = async () => {
      setLoadingAssets(true);
      try {
        const res = await assetApi.getAssets({ limit: 100 });
        const items = Array.isArray(res) ? res : res.data || res.items || [];
        setAssetList(items);

        // If navigated with initial assetNumber, match it
        if (location.state?.assetNumber) {
          const match = items.find((a) => a.assetNumber === location.state.assetNumber);
          if (match) {
            setSelectedAsset(match);
          }
        }
      } catch (err) {
        console.error('Failed to load asset list for QR generator:', err);
      } finally {
        setLoadingAssets(false);
      }
    };

    fetchAssets();
  }, [location.state]);

  // Automatically generate if assetNumber was passed in route state
  useEffect(() => {
    if (location.state?.assetNumber) {
      handleGenerate(location.state.assetNumber);
    }
  }, [location.state]);

  const handleGenerate = async (targetNumber) => {
    const num = (targetNumber || assetNumber).trim();
    if (!num) {
      toast.error('กรุณาระบุเลขครุภัณฑ์');
      return;
    }

    setIsGenerating(true);
    try {
      // Find asset in current list if not selected
      const match = assetList.find((a) => a.assetNumber.toLowerCase() === num.toLowerCase());
      if (match) {
        setSelectedAsset(match);
      }

      const res = await qrcodeApi.generateQRCode(num);
      const url =
        res.qrCodeUrl ||
        res.dataUrl ||
        res.data?.qrCodeUrl ||
        `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(num)}`;

      setQrCodeUrl(url);
      toast.success('สร้าง QR Code สำเร็จ');
    } catch {
      // Fallback generator
      const url = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(num)}`;
      setQrCodeUrl(url);
      toast.success('สร้าง QR Code สำเร็จ');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAsset = (e) => {
    const selectedNum = e.target.value;
    setAssetNumber(selectedNum);
    const match = assetList.find((a) => a.assetNumber === selectedNum);
    setSelectedAsset(match || null);
    if (selectedNum) {
      handleGenerate(selectedNum);
    }
  };

  const handleDownload = async () => {
    if (!qrCodeUrl) return;
    try {
      const response = await fetch(qrCodeUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `QRCode_${assetNumber.replace(/[/\\?%*:|"<>]/g, '_')}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
      toast.success('ดาวน์โหลดรูปภาพ QR Code สำเร็จ');
    } catch {
      window.open(qrCodeUrl, '_blank');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <IoQrCodeOutline className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
              สร้าง QR Code ประจำครุภัณฑ์
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              พิมพ์หรือดาวน์โหลดป้าย QR Code เพื่อนำไปติดบนตัวครุภัณฑ์สำหรับใช้ในการสแกนตรวจสอบ
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left Form: Select & Input */}
        <div className="md:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-5">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            กำหนดเลขครุภัณฑ์
          </h3>

          {/* Quick Select Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              เลือกจากรายการครุภัณฑ์ที่มีในระบบ
            </label>
            <select
              value={assetNumber}
              onChange={handleSelectAsset}
              disabled={loadingAssets}
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-xs"
            >
              <option value="">-- หรือเลือกจากรายการในระบบ --</option>
              {assetList.map((a) => (
                <option key={a.id} value={a.assetNumber}>
                  {a.assetNumber} - {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-xs text-slate-400">หรือพิมพ์เลขเอง</span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* Manual Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              เลขครุภัณฑ์ (Asset Number) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={assetNumber}
                onChange={(e) => setAssetNumber(e.target.value)}
                placeholder="เช่น 7440-001-0001/67"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono"
              />
            </div>
          </div>

          {/* Generate Button */}
          <button
            type="button"
            onClick={() => handleGenerate(assetNumber)}
            disabled={isGenerating || !assetNumber.trim()}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm rounded-xl shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {isGenerating ? (
              <LoadingSpinner size="sm" message="" />
            ) : (
              <>
                <IoQrCodeOutline className="w-5 h-5" />
                <span>สร้าง QR Code</span>
              </>
            )}
          </button>

          {/* Selected Asset Info Box */}
          {selectedAsset && (
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-blue-900">
                <IoCheckmarkCircle className="w-4 h-4 text-blue-600" />
                <span>ข้อมูลครุภัณฑ์ที่พบ</span>
              </div>
              <p className="text-slate-700">
                <span className="font-semibold text-slate-500">ชื่อรายการ:</span> {selectedAsset.name}
              </p>
              {selectedAsset.serialNumber && (
                <p className="text-slate-700 font-mono">
                  <span className="font-semibold text-slate-500 font-sans">S/N:</span> {selectedAsset.serialNumber}
                </p>
              )}
              {selectedAsset.location?.name && (
                <p className="text-slate-700">
                  <span className="font-semibold text-slate-500">สถานที่:</span> {selectedAsset.location.name}
                </p>
              )}
              {selectedAsset.acquisitionDate && (
                <p className="text-slate-700">
                  <span className="font-semibold text-slate-500">วันที่ได้มา:</span> {formatThaiDate(selectedAsset.acquisitionDate)}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Preview Card */}
        <div className="md:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col items-center justify-center text-center">
          {qrCodeUrl ? (
            <div className="w-full max-w-sm flex flex-col items-center">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">
                ตัวอย่างป้าย QR Code ที่จะพิมพ์
              </span>

              {/* Printable Sticker Label Frame */}
              <div
                id="printable-qr"
                className="w-full bg-white border-2 border-blue-600 rounded-2xl p-6 shadow-md flex flex-col items-center text-center"
              >
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-sm mb-1">
                  E
                </div>
                <div className="text-sm font-bold text-blue-900 tracking-tight">
                  กรมประชาสัมพันธ์
                </div>
                <div className="text-[11px] text-slate-500 mb-3">
                  ระบบบริหารจัดการครุภัณฑ์ (EMFRS)
                </div>

                <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <img
                    src={qrCodeUrl}
                    alt={`QR Code ${assetNumber}`}
                    className="w-48 h-48 sm:w-56 sm:h-56 object-contain"
                  />
                </div>

                <div className="mt-4 font-mono font-bold text-base text-slate-900 tracking-wider">
                  {assetNumber}
                </div>

                <div className="text-xs text-slate-600 mt-1 font-medium line-clamp-2 max-w-xs">
                  {selectedAsset?.name || 'ครุภัณฑ์ภาครัฐ กรมประชาสัมพันธ์'}
                </div>
              </div>

              {/* Actions below sticker */}
              <div className="mt-6 flex items-center gap-3 w-full no-print">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-colors"
                >
                  <IoDownloadOutline className="w-5 h-5 text-slate-600" />
                  <span>ดาวน์โหลดรูปภาพ</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm rounded-xl shadow-md shadow-blue-600/20 transition-colors"
                >
                  <IoPrintOutline className="w-5 h-5" />
                  <span>สั่งพิมพ์ป้าย (Print)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-20 flex flex-col items-center">
              <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-300 mb-4">
                <IoQrCodeOutline className="w-10 h-10" />
              </div>
              <h4 className="text-base font-bold text-slate-700">ยังไม่มี QR Code ที่แสดง</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xs">
                ระบุหรือเลือกเลขครุภัณฑ์จากเมนูด้านซ้าย แล้วคลิก &quot;สร้าง QR Code&quot; เพื่อดูตัวอย่างป้าย
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QRCodePage;

