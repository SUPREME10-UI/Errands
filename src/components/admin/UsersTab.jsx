import { useState, useEffect, useCallback } from 'react';
import { getUsers, updateUserRole } from '../../lib/api/usersApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Icon } from './AdminShared';

export default function UsersTab({ triggerToast }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadUsers = useCallback(async () => {
    try {
      const data = await getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load the user directory.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleRoleChange = async (uid, newRole) => {
    try {
      await updateUserRole(uid, newRole);
      triggerToast(`User role updated to ${newRole}`, 'success');
      loadUsers();
    } catch {
      triggerToast('Failed to update role', 'danger');
    }
  };

  const filtered = users.filter(u =>
    !search ||
    (u.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (u.email || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-card">
      <div className="admin-card-header">
        <div>
          <h2>Clients & System Users</h2>
          <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            View registered clients and manage roles (Client, Front Desk, Rider, Admin).
          </p>
        </div>
        <div className="admin-search-wrapper">
          <span className="admin-search-icon"><Icon name="Search" size={15} /></span>
          <input className="admin-search" placeholder="Search user by name or email…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Phone</th>
              <th>Role</th>
              <th>Change Role</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="4" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading users…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="4" style={{ textAlign: 'center', padding: '2rem' }}>No users found.</td></tr>
            ) : (
              filtered.map(u => (
                <tr key={u.uid}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{u.name || 'Anonymous User'}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{u.email}</div>
                  </td>
                  <td>{u.phone || 'N/A'}</td>
                  <td>
                    <span className={`badge ${u.role === 'admin' ? 'badge-urgent' : u.role === 'employee' ? 'badge-assigned' : 'badge-completed'}`}>
                      {u.role === 'admin' ? 'Admin' : u.role === 'employee' ? 'Front Desk' : u.role === 'rider' ? 'Rider' : 'Client'}
                    </span>
                  </td>
                  <td>
                    <Select value={u.role || 'user'} onValueChange={val => handleRoleChange(u.uid, val)}>
                      <SelectTrigger className="form-select" style={{ width: '140px', height: '34px', fontSize: '0.82rem' }}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">Client</SelectItem>
                        <SelectItem value="employee">Employee</SelectItem>
                        <SelectItem value="rider">Rider</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

