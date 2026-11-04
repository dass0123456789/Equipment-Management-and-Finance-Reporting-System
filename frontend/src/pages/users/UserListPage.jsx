import React, { useState, useEffect, useCallback } from 'react';
import userApi from '../../api/userApi';
import useAuth from '../../hooks/useAuth';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import LoadingSpinner from '../../components/LoadingSpinner';
import SearchInput from '../../components/SearchInput';
import { formatThaiDate } from '../../utils/thaiDate';
import toast from 'react-hot-toast';
import {
  IoAddOutline,
  IoPencilOutline,
  IoTrashOutline,
  IoPeopleOutline,
  IoShieldCheckmarkOutline,
  IoPersonOutline,
} from 'react-icons/io5';

export const UserListPage = () => {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    fullName: '',
    email: '',
    role: 'USER',
  });
  const [submitting, setSubmitting] = useState(false);

  // Delete dialog states
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await userApi.getUsers();
      const list = Array.isArray(res) ? res : res.data || res.items || [];
      setUsers(list);
    } catch (error) {
      console.error('Failed to load users:', error);
      toast.error('ไม่สามารถโหลดข้อมูลผู้ใช้งานได้');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      password: '',
      fullName: '',
      email: '',
      role: 'USER',
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (userToEdit) => {
    setEditingUser(userToEdit);
    setFormData({
      username: userToEdit.username || '',
      password: '', // Leave blank unless changing
      fullName: userToEdit.fullName || '',
      email: userToEdit.email || '',
      role: userToEdit.role || 'USER',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username.trim()) {
      toast.error('กรุณาระบุชื่อผู้ใช้งาน');
      return;
    }
    if (!editingUser && !formData.password) {
      toast.error('กรุณาระบุรหัสผ่านสำหรับผู้ใช้งานใหม่');
      return;
    }

    setSubmitting(true);
    try {
      const payload = { ...formData };
      if (editingUser && !payload.password) {
        delete payload.password; // Do not overwrite if left empty
      }

      if (editingUser) {
        await userApi.updateUser(editingUser.id, payload);
        toast.success('อัปเดตข้อมูลผู้ใช้งานสำเร็จ');
      } else {
        await userApi.createUser(payload);
        toast.success('สร้างผู้ใช้งานใหม่สำเร็จ');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (error) {
      const msg = error.response?.data?.message || 'บันทึกข้อมูลไม่สำเร็จ';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingUser) return;
    if (deletingUser.id === currentUser?.id || deletingUser.username === currentUser?.username) {
      toast.error('ไม่สามารถลบบัญชีผู้ใช้งานที่กำลังล็อกอินอยู่ได้');
      setDeleteDialogOpen(false);
      return;
    }

    setSubmitting(true);
    try {
      await userApi.deleteUser(deletingUser.id);
      toast.success('ลบผู้ใช้งานสำเร็จ');
      setDeleteDialogOpen(false);
      setDeletingUser(null);
      fetchUsers();
    } catch (error) {
      const msg = error.response?.data?.message || 'ไม่สามารถลบผู้ใช้งานได้';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Filter users by search
  const filteredUsers = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      (u.username && u.username.toLowerCase().includes(q)) ||
      (u.fullName && u.fullName.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.role && u.role.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            จัดการผู้ใช้งานระบบ (User Management)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            กำหนดสิทธิ์การเข้าถึง บัญชีผู้ใช้งาน และบทบาท (Admin / User)
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all duration-150"
        >
          <IoAddOutline className="w-5 h-5" />
          <span>เพิ่มผู้ใช้งาน</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs max-w-md">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="ค้นหาชื่อผู้ใช้, ชื่อ-สกุล หรืออีเมล..."
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16">
            <LoadingSpinner message="กำลังโหลดรายชื่อผู้ใช้งาน..." />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
              <IoPeopleOutline className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">ไม่พบรายชื่อผู้ใช้งาน</p>
            <p className="text-xs text-slate-400 mt-1">
              {search ? 'ลองค้นหาด้วยคำใหม่อีกครั้ง' : 'ยังไม่มีผู้ใช้งานอื่นในระบบ'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-semibold text-center w-16">ลำดับ</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อผู้ใช้ (Username)</th>
                  <th className="px-6 py-3.5 font-semibold">ชื่อ - นามสกุล</th>
                  <th className="px-6 py-3.5 font-semibold">อีเมล</th>
                  <th className="px-6 py-3.5 font-semibold text-center">บทบาท (Role)</th>
                  <th className="px-6 py-3.5 font-semibold">วันที่สร้าง</th>
                  <th className="px-6 py-3.5 font-semibold text-center w-28">การดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u, idx) => {
                  const isCurrent = u.id === currentUser?.id || u.username === currentUser?.username;
                  const isAdminRole = u.role === 'ADMIN' || u.role === 'admin';

                  return (
                    <tr key={u.id || idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-4 text-center text-xs text-slate-400 font-mono">
                        {idx + 1}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-800">
                        {u.username}
                        {isCurrent && (
                          <span className="ml-2 text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-sans">
                            คุณ
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-800">
                        {u.fullName || '-'}
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-xs">
                        {u.email || '-'}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                            isAdminRole
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-blue-100 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {isAdminRole ? (
                            <IoShieldCheckmarkOutline className="w-3.5 h-3.5" />
                          ) : (
                            <IoPersonOutline className="w-3.5 h-3.5" />
                          )}
                          <span>{isAdminRole ? 'ผู้ดูแลระบบ (ADMIN)' : 'เจ้าหน้าที่ (USER)'}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500 text-xs whitespace-nowrap">
                        {formatThaiDate(u.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(u)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                            title="แก้ไข"
                          >
                            <IoPencilOutline className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => {
                              setDeletingUser(u);
                              setDeleteDialogOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
                            title={isCurrent ? 'ไม่สามารถลบบัญชีของตนเองได้' : 'ลบผู้ใช้'}
                          >
                            <IoTrashOutline className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? 'แก้ไขข้อมูลผู้ใช้งาน' : 'เพิ่มผู้ใช้งานใหม่'}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อผู้ใช้งาน (Username) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              disabled={Boolean(editingUser)}
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              placeholder="เช่น admin, officer_01"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {editingUser ? 'รหัสผ่านใหม่ (เว้นว่างไว้หากไม่ต้องการเปลี่ยน)' : 'รหัสผ่าน (Password) *'}
            </label>
            <input
              type="password"
              required={!editingUser}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              placeholder={editingUser ? '••••••••' : 'กำหนดรหัสผ่าน'}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              ชื่อ - สกุล
            </label>
            <input
              type="text"
              value={formData.fullName}
              onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              placeholder="เช่น สมชาย ใจดี"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              อีเมล
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@prd.go.th"
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              บทบาทและสิทธิ์ (Role) <span className="text-rose-500">*</span>
            </label>
            <select
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="USER">เจ้าหน้าที่ทั่วไป (USER)</option>
              <option value="ADMIN">ผู้ดูแลระบบ (ADMIN)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 border border-slate-200 text-slate-600 rounded-lg text-sm hover:bg-slate-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium shadow-xs disabled:opacity-50"
            >
              {submitting ? 'กำลังบันทึก...' : 'บันทึกข้อมูล'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleDeleteConfirm}
        isLoading={submitting}
        title="ยืนยันการลบผู้ใช้งาน"
        message={`คุณต้องการลบผู้ใช้งาน "${deletingUser?.fullName || deletingUser?.username}" ใช่หรือไม่?`}
      />
    </div>
  );
};

export default UserListPage;

