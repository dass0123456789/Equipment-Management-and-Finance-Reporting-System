import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import assetApi from '../../api/assetApi';
import categoryApi from '../../api/categoryApi';
import locationApi from '../../api/locationApi';
import useAuth from '../../hooks/useAuth';
import StatusBadge from '../../components/StatusBadge';
import SearchInput from '../../components/SearchInput';
import Pagination from '../../components/Pagination';
import LoadingSpinner from '../../components/LoadingSpinner';
import ConfirmDialog from '../../components/ConfirmDialog';
import AssetFormModal from './AssetFormModal';
import AssetDetailModal from './AssetDetailModal';
import { formatThaiDate, formatCurrency } from '../../utils/thaiDate';
import toast from 'react-hot-toast';
import {
  IoAddOutline,
  IoEyeOutline,
  IoPencilOutline,
  IoTrashOutline,
  IoQrCodeOutline,
  IoFilterOutline,
  IoRefreshOutline,
  IoCubeOutline,
} from 'react-icons/io5';

export const AssetListPage = () => {
  const { isAdmin } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Data states
  const [assets, setAssets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [locations, setLocations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Pagination states
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [onlyUnplaced, setOnlyUnplaced] = useState(false);

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [viewingAsset, setViewingAsset] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAsset, setDeletingAsset] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Check if routed from dashboard with openAddModal flag
  useEffect(() => {
    if (location.state?.openAddModal) {
      setEditingAsset(null);
      setFormModalOpen(true);
      // clear location state to avoid reopening on refresh
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Load dropdown categories and locations
  useEffect(() => {
    const fetchFiltersData = async () => {
      try {
        const [catRes, locRes] = await Promise.allSettled([
          categoryApi.getCategories({ limit: 100 }),
          locationApi.getLocations({ limit: 100 }),
        ]);

        if (catRes.status === 'fulfilled' && catRes.value) {
          const catList = Array.isArray(catRes.value)
            ? catRes.value
            : catRes.value.data || catRes.value.items || [];
          setCategories(catList);
        }

        if (locRes.status === 'fulfilled' && locRes.value) {
          const locList = Array.isArray(locRes.value)
            ? locRes.value
            : locRes.value.data || locRes.value.items || [];
          setLocations(locList);
        }
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    };

    fetchFiltersData();
  }, []);

  // Fetch asset list
  const fetchAssets = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
        search: search.trim() || undefined,
        categoryId: selectedCategory || undefined,
        locationId: selectedLocation || undefined,
        status: selectedStatus || undefined,
        unplaced: onlyUnplaced ? 'true' : undefined,
      };

      const res = await assetApi.getAssets(params);

      // Handle diverse response formats (array, { data, total }, { items, totalPages })
      // backend ส่ง { data: [...], pagination: { total, page, limit, totalPages } }
      if (Array.isArray(res)) {
        setAssets(res);
        setTotalItems(res.length);
        setTotalPages(Math.ceil(res.length / limit) || 1);
      } else if (res && typeof res === 'object') {
        const items = res.data || res.items || res.assets || [];
        setAssets(items);
        const pagination = res.pagination || {};
        const total = pagination.total ?? res.total ?? res.count ?? items.length;
        setTotalItems(total);
        const pages = pagination.totalPages ?? res.totalPages ?? Math.ceil(total / limit);
        setTotalPages(pages || 1);
      }
    } catch (error) {
      console.error('Failed to fetch assets:', error);
      toast.error('ไม่สามารถโหลดรายการครุภัณฑ์ได้');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, search, selectedCategory, selectedLocation, selectedStatus, onlyUnplaced]);

  useEffect(() => {
    fetchAssets();
  }, [fetchAssets]);

  // Handle Form Submission (Add / Edit)
  const handleFormSubmit = async (formData) => {
    setSubmitting(true);
    try {
      if (editingAsset) {
        await assetApi.updateAsset(editingAsset.id, formData);
        toast.success('อัปเดตข้อมูลครุภัณฑ์สำเร็จ');
      } else {
        await assetApi.createAsset(formData);
        toast.success('เพิ่มครุภัณฑ์ใหม่สำเร็จ');
      }
      setFormModalOpen(false);
      setEditingAsset(null);
      fetchAssets();
    } catch (error) {
      const msg = error.response?.data?.message || 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Confirmation
  const handleDeleteConfirm = async () => {
    if (!deletingAsset) return;
    setSubmitting(true);
    try {
      await assetApi.deleteAsset(deletingAsset.id);
      toast.success('ลบรายการครุภัณฑ์เรียบร้อยแล้ว');
      setDeleteDialogOpen(false);
      setDeletingAsset(null);
      fetchAssets();
    } catch (error) {
      const msg = error.response?.data?.message || 'ไม่สามารถลบรายการได้';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedCategory('');
    setSelectedLocation('');
    setSelectedStatus('');
    setOnlyUnplaced(false);
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            รายการครุภัณฑ์ทั้งหมด
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            ค้นหา ตรวจสอบ แก้ไขข้อมูล และสร้าง QR Code สำหรับติดป้ายครุภัณฑ์
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingAsset(null);
            setFormModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150"
        >
          <IoAddOutline className="w-5 h-5" />
          <span>เพิ่มครุภัณฑ์</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
          <IoFilterOutline className="w-4 h-4 text-blue-600" />
          <span>ตัวกรองการค้นหา</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="lg:col-span-1">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="ค้นหาเลขครุภัณฑ์, ชื่อรายการ..."
            />
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- ประเภททั้งหมด --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location Filter */}
          <div>
            <select
              value={selectedLocation}
              onChange={(e) => {
                setSelectedLocation(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- สถานที่ทั้งหมด --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="flex gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- ทุกสถานะ --</option>
              <option value="ACTIVE">ใช้งานปกติ</option>
              <option value="REPAIRING">ส่งซ่อม</option>
              <option value="DISPOSED">จำหน่าย/ชำรุด</option>
            </select>

            {(search || selectedCategory || selectedLocation || selectedStatus || onlyUnplaced) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="p-2 border border-slate-200 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-50 text-xs transition-colors"
                title="ล้างตัวกรอง"
              >
                <IoRefreshOutline className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 pt-1 text-xs font-medium text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyUnplaced}
            onChange={(e) => {
              setOnlyUnplaced(e.target.checked);
              setPage(1);
            }}
            className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>เฉพาะที่ยังไม่ถูกจัดเข้าเล่ม</span>
        </label>
      </div>

      {/* Assets Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-20">
            <LoadingSpinner message="กำลังโหลดข้อมูลครุภัณฑ์..." />
          </div>
        ) : assets.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoCubeOutline className="w-7 h-7" />
            </div>
            <p className="text-base font-semibold text-slate-700">ไม่พบข้อมูลครุภัณฑ์</p>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              {search || selectedCategory || selectedLocation || selectedStatus || onlyUnplaced
                ? 'ลองปรับเปลี่ยนคำค้นหาหรือตัวกรองเพื่อค้นหาข้อมูลอีกครั้ง'
                : 'เริ่มต้นสร้างรายการครุภัณฑ์แรกของระบบโดยคลิกปุ่มด้านล่าง'}
            </p>
            {search || selectedCategory || selectedLocation || selectedStatus || onlyUnplaced ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 px-4 py-2 border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                ล้างตัวกรองทั้งหมด
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditingAsset(null);
                  setFormModalOpen(true);
                }}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
              >
                <IoAddOutline className="w-4 h-4" />
                เพิ่มครุภัณฑ์ใหม่
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5 font-semibold text-center w-12">ลำดับ</th>
                    <th className="px-5 py-3.5 font-semibold">เลขครุภัณฑ์</th>
                    <th className="px-5 py-3.5 font-semibold">ชื่อ/รายการ</th>
                    <th className="px-4 py-3.5 font-semibold">ประเภท</th>
                    <th className="px-4 py-3.5 font-semibold">สถานที่</th>
                    <th className="px-4 py-3.5 font-semibold">ราคา</th>
                    <th className="px-4 py-3.5 font-semibold">วันที่ได้มา</th>
                    <th className="px-4 py-3.5 font-semibold text-center">สถานะ</th>
                    <th className="px-4 py-3.5 font-semibold text-center">การดำเนินการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assets.map((asset, index) => {
                    const rowNumber = (page - 1) * limit + index + 1;
                    return (
                      <tr
                        key={asset.id || asset.assetNumber}
                        className="hover:bg-slate-50/80 transition-colors group"
                      >
                        <td className="px-4 py-3.5 text-center text-xs text-slate-400 font-mono">
                          {rowNumber}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs font-medium text-blue-600 whitespace-nowrap">
                          <div>{asset.assetNumber}</div>
                          {Array.isArray(asset.placements) && asset.placements.length === 0 && (
                            <span className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold font-sans text-amber-700">
                              ยังไม่ถูกจัดเข้าเล่ม
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-medium text-slate-800 line-clamp-1">
                            {asset.name}
                          </div>
                          {asset.serialNumber && (
                            <div className="text-[11px] text-slate-400 font-mono">
                              S/N: {asset.serialNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 text-xs whitespace-nowrap">
                          {asset.category?.name || asset.categoryName || '-'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 text-xs whitespace-nowrap">
                          {asset.location?.name || asset.locationName || '-'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700 text-xs font-medium whitespace-nowrap">
                          {formatCurrency(asset.price)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 text-xs whitespace-nowrap">
                          {formatThaiDate(asset.acquisitionDate)}
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <StatusBadge status={asset.status} />
                        </td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            {/* View Detail */}
                            <button
                              type="button"
                              onClick={() => {
                                setViewingAsset(asset);
                                setDetailModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                              title="ดูรายละเอียด"
                            >
                              <IoEyeOutline className="w-4 h-4" />
                            </button>

                            {/* QR Code Page link */}
                            <button
                              type="button"
                              onClick={() => navigate('/qrcode', { state: { assetNumber: asset.assetNumber } })}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                              title="สร้าง QR Code"
                            >
                              <IoQrCodeOutline className="w-4 h-4" />
                            </button>

                            {/* Edit */}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAsset(asset);
                                setFormModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                              title="แก้ไขข้อมูล"
                            >
                              <IoPencilOutline className="w-4 h-4" />
                            </button>

                            {/* Delete (Admin role) */}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDeletingAsset(asset);
                                  setDeleteDialogOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="ลบครุภัณฑ์"
                              >
                                <IoTrashOutline className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalItems}
              pageSize={limit}
              onPageChange={(newPage) => setPage(newPage)}
            />
          </>
        )}
      </div>

      {/* Asset Form Modal (Add/Edit) */}
      <AssetFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingAsset(null);
        }}
        onSubmit={handleFormSubmit}
        initialData={editingAsset}
        isLoading={submitting}
      />

      {/* Asset Detail Modal */}
      <AssetDetailModal
        isOpen={detailModalOpen}
        onClose={() => {
          setDetailModalOpen(false);
          setViewingAsset(null);
        }}
        asset={viewingAsset}
        onEdit={(assetToEdit) => {
          setEditingAsset(assetToEdit);
          setFormModalOpen(true);
        }}
      />

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => {
          setDeleteDialogOpen(false);
          setDeletingAsset(null);
        }}
        onConfirm={handleDeleteConfirm}
        isLoading={submitting}
        title="ยืนยันการลบรายการครุภัณฑ์"
        message={`คุณต้องการลบครุภัณฑ์ "${deletingAsset?.name}" (เลขครุภัณฑ์: ${deletingAsset?.assetNumber}) ใช่หรือไม่? ข้อมูลที่ลบแล้วจะไม่สามารถกู้คืนได้`}
      />
    </div>
  );
};

export default AssetListPage;

