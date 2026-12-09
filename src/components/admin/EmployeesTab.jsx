import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getRiders,
  getRiderProfilePicture,
  saveRider,
  sendStaffPasswordSetupLink,
  deleteRider
} from '../../lib/api/ridersApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import StaffDirectChat from '../StaffDirectChat';
import { createProfilePictureDataUrl } from '../../lib/profilePicture';
import { normalizeGhanaCardNumber } from '../../lib/ghanaCard';
import { Icon, ConfirmDialog } from './AdminShared';

export default function EmployeesTab({ triggerToast, onConversationRead }) {
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [chatStaff, setChatStaff] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRider, setEditingRider] = useState(null);
  const [confirmDeleteStaff, setConfirmDeleteStaff] = useState(null);
  const [savingStaff, setSavingStaff] = useState(false);
  const [sendingPasswordSetup, setSendingPasswordSetup] = useState(false);
  const [processingProfilePicture, setProcessingProfilePicture] = useState(false);
  const [existingProfilePicture, setExistingProfilePicture] = useState('');
  const [profilePictureSource, setProfilePictureSource] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const uploadPictureInputRef = useRef(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    ghanaCardNumber: '',
    staffType: 'rider',
    vehicleType: '',
    plate: '',
    color: '',
    status: 'active',
    profilePicture: ''
  });

  const loadRiders = useCallback(async () => {
    try {
      const data = await getRiders();
      setRiders(data);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load the courier roster.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadRiders(); }, [loadRiders]);

  useEffect(() => {
    if (!modalOpen || !editingRider?.hasProfilePicture) {
      setExistingProfilePicture('');
      return undefined;
    }

    let active = true;
    let imageUrl = '';
    getRiderProfilePicture(editingRider.id).then(url => {
      imageUrl = url || '';
      if (active) {
        setExistingProfilePicture(imageUrl);
      } else if (imageUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imageUrl);
      }
    }).catch(error => {
      console.error('Unable to load staff profile picture:', error);
      if (active) setExistingProfilePicture('');
    });

    return () => {
      active = false;
      if (imageUrl.startsWith('blob:')) URL.revokeObjectURL(imageUrl);
    };
  }, [modalOpen, editingRider?.id, editingRider?.hasProfilePicture]);

  useEffect(() => {
    if (!cameraOpen) return undefined;

    let cancelled = false;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is unavailable. Use a supported browser over HTTPS or localhost.');
        setCameraLoading(false);
        return;
      }

      setCameraLoading(true);
      setCameraError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false
        });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        cameraStreamRef.current = stream;
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play();
      } catch (error) {
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
        if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
        if (!cancelled) {
          console.error('Unable to access the device camera:', error);
          setCameraError(error.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings and try again.'
            : error.name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'Unable to start the camera. Check that it is connected and not being used by another app.');
        }
      } finally {
        if (!cancelled) setCameraLoading(false);
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      cameraStreamRef.current?.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
      if (cameraVideoRef.current) cameraVideoRef.current.srcObject = null;
    };
  }, [cameraOpen]);

  const openAddModal = () => {
    setEditingRider(null);
    setForm({ name: '', email: '', phone: '', ghanaCardNumber: '', staffType: 'rider', vehicleType: '', plate: '', color: '', status: 'active', profilePicture: '' });
    setModalOpen(true);
  };

  const openEditModal = (r) => {
    setEditingRider(r);
    setForm({
      name: r.name || '',
      email: r.email || '',
      phone: r.phone || '',
      ghanaCardNumber: r.ghanaCardNumber || '',
      staffType: r.staffType || 'rider',
      vehicleType: r.vehicleType || '',
      plate: r.plate || '',
      color: r.color || '',
      status: r.status || 'active',
      profilePicture: ''
    });
    setModalOpen(true);
  };

  const handleProfilePictureChange = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessingProfilePicture(true);
    try {
      const profilePicture = await createProfilePictureDataUrl(file);
      setForm(current => ({ ...current, profilePicture }));
    } catch (error) {
      triggerToast(error.message || 'Unable to process the profile picture.', 'danger');
    } finally {
      event.target.value = '';
      setProcessingProfilePicture(false);
    }
  };

  const handleProfilePictureSourceChange = event => {
    const source = event.target.value;
    setProfilePictureSource('');
    setCameraError('');
    if (source === 'camera') {
      setCameraOpen(true);
    } else if (source === 'upload') {
      setCameraOpen(false);
      uploadPictureInputRef.current?.click();
    }
  };

  const handleCaptureProfilePicture = () => {
    const video = cameraVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCameraError('The camera is not ready yet. Please wait a moment and try again.');
      return;
    }

    const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('Unable to capture a photo from the camera.');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const profilePicture = canvas.toDataURL('image/jpeg', 0.75);
    if (profilePicture.length > 1_400_000) {
      setCameraError('The captured photo is too large. Move closer and try again.');
      return;
    }

    setForm(current => ({ ...current, profilePicture }));
    setCameraOpen(false);
  };

  const closeStaffModal = () => {
    setCameraOpen(false);
    setModalOpen(false);
  };

  const handleSave = async () => {
    if (processingProfilePicture) return;
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim()) {
      triggerToast(`${form.staffType === 'employee' ? 'Front desk employee' : 'Rider'} name, email and phone are required.`, 'danger');
      return;
    }
    const ghanaCardNumber = normalizeGhanaCardNumber(form.ghanaCardNumber);
    if (!ghanaCardNumber) {
      triggerToast('Enter a Ghana Card number like GHA-123456789-0 (9 digits, then 1 digit).', 'danger');
      return;
    }
    setSavingStaff(true);
    try {
      const savedStaff = await saveRider({
        ...form,
        vehicleType: form.vehicleType.trim(),
        ghanaCardNumber,
        id: editingRider?.id
      });
      if (editingRider) {
        triggerToast('Staff member updated!', 'success');
      } else if (isDemo) {
        triggerToast('Staff profile added in demo mode. No login account or setup email was created.', 'info');
      } else if (savedStaff.loginInvitationSent) {
        triggerToast(`Staff profile added. Password setup link sent to ${form.email.trim()}.`, 'success');
      } else {
        triggerToast('Staff profile saved, but no password setup email was sent.', 'danger');
      }
      closeStaffModal();
      await loadRiders();
    } catch (error) {
      console.error('Unable to save staff profile:', error);
      triggerToast(error.message || `Failed to save ${form.staffType === 'employee' ? 'front desk employee' : 'rider'}.`, 'danger');
    } finally {
      setSavingStaff(false);
    }
  };

  const handleSendPasswordSetupLink = async () => {
    if (!editingRider || isDemo) return;
    setSendingPasswordSetup(true);
    try {
      const result = await sendStaffPasswordSetupLink(editingRider.id);
      if (result.loginInvitationSent) {
        triggerToast(`Password setup link sent to ${editingRider.email}.`, 'success');
      } else {
        triggerToast('No password setup email was sent.', 'danger');
      }
    } catch (error) {
      console.error('Unable to send staff password setup link:', error);
      triggerToast(error.message || 'Failed to send the password setup link.', 'danger');
    } finally {
      setSendingPasswordSetup(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!confirmDeleteStaff) return;
    try {
      await deleteRider(confirmDeleteStaff.id);
      setConfirmDeleteStaff(null);
      closeStaffModal();
      setEditingRider(null);
      triggerToast('Staff profile deleted from the roster.', 'info');
      await loadRiders();
    } catch (error) {
      console.error('Unable to delete staff profile:', error);
      triggerToast('Failed to delete the staff profile.', 'danger');
      setConfirmDeleteStaff(null);
    }
  };

  const toggleStatus = async (r) => {
    const nextStatus = r.status === 'active' ? 'inactive' : 'active';
    try {
      await saveRider({ ...r, status: nextStatus });
      triggerToast(`Courier status changed to ${nextStatus}`, 'success');
      loadRiders();
    } catch {
      triggerToast('Failed to change status', 'danger');
    }
  };

  const activeRiders = riders.filter(r => r.status === 'active').length;
  const inactiveRiders = riders.length - activeRiders;
  const filteredRiders = riders.filter(r => {
    const term = search.trim().toLowerCase();
    return !term || [r.name, r.email, r.phone, r.plate, r.vehicleType]
      .some(value => (value || '').toLowerCase().includes(term));
  });

  return (
    <>
      <div className="admin-stats-row employee-roster-stats">
        <div className="admin-stat-card">
          <span className="stat-label">Team members</span>
          <span className="stat-value">{riders.length}</span>
          <span className="stat-sub">Registered on the roster</span>
        </div>
        <div className="admin-stat-card success">
          <span className="stat-label">Active</span>
          <span className="stat-value">{activeRiders}</span>
          <span className="stat-sub">Available for dispatch</span>
        </div>
        <div className="admin-stat-card">
          <span className="stat-label">Inactive</span>
          <span className="stat-value">{inactiveRiders}</span>
          <span className="stat-sub">Not currently dispatchable</span>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>Front Desk & Rider Roster</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Add front desk employees and riders, with separate login roles and dispatch details.
            </p>
          </div>
          <div className="admin-filter-row">
            <div className="admin-search-wrapper">
              <span className="admin-search-icon"><Icon name="Search" size={15} /></span>
              <input
                className="admin-search"
                placeholder="Search team members…"
                aria-label="Search team members"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <button className="btn btn-secondary btn-sm" onClick={loadRiders} disabled={loading} aria-label="Refresh roster">
              <Icon name="Refresh" size={14} /> Refresh
            </button>
            <button className="btn btn-primary" onClick={openAddModal}>
              <Icon name="Plus" size={15} /> Add Employee
            </button>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name & Email</th>
                <th>Staff Type</th>
                <th>Phone</th>
                <th>Vehicle Type</th>
                <th>Plate Number</th>
                <th>Vehicle Color</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>Loading staff…</td></tr>
              ) : riders.length === 0 ? (
                <tr>
                  <td colSpan="8">
                    <div className="admin-empty">
                      <div className="admin-empty-icon"><Icon name="Truck" size={24} /></div>
                      <h3>No staff on roster</h3>
                      <p>Add a front desk employee or rider to start operations.</p>
                      <button className="btn btn-primary btn-sm" onClick={openAddModal} style={{ marginTop: '0.5rem' }}>
                        Add Employee
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredRiders.length === 0 ? (
                <tr><td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>No team members match this search.</td></tr>
              ) : (
                filteredRiders.map(r => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{r.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{r.email || 'employee@errands.com'}</div>
                    </td>
                      <td>
                        <span className={`badge ${r.staffType === 'employee' ? 'badge-assigned' : 'badge-progress'}`}>
                          {r.staffType === 'employee' ? 'Front Desk' : 'Rider'}
                        </span>
                      </td>
                    <td>{r.phone}</td>
                    <td>
                      <span className="badge badge-progress">
                        {r.staffType === 'employee' ? '—' : r.vehicleType || 'Motorcycle'}
                      </span>
                    </td>
                    <td>
                      <code>{r.staffType === 'employee' ? '—' : r.plate || 'N/A'}</code>
                    </td>
                    <td>{r.staffType === 'employee' ? '—' : r.color || 'Standard'}</td>
                    <td>
                      <button
                        type="button"
                        className={`badge ${r.status === 'active' ? 'badge-completed' : 'badge-pending'}`}
                        style={{ cursor: 'pointer', border: 'none' }}
                        onClick={() => toggleStatus(r)}
                        title="Click to toggle status"
                      >
                        {r.status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Chat with ${r.name}`}
                          title={`Chat with ${r.name}`}
                          onClick={() => setChatStaff(r)}
                        >
                          <RoleNavIcon name="MessageCircle" size={13} />
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(r)}>
                          <Icon name="Edit" size={13} /> Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {chatStaff && (
        <div
          className="admin-modal-overlay open"
          role="presentation"
          onClick={() => setChatStaff(null)}
        >
          <div
            className="admin-modal staff-direct-chat-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Private chat with ${chatStaff.name}`}
            onClick={event => event.stopPropagation()}
          >
            <button
              type="button"
              className="admin-modal-close"
              aria-label="Close direct staff chat"
              onClick={() => setChatStaff(null)}
            >
              <Icon name="X" size={16} />
            </button>
            <StaffDirectChat
              key={chatStaff.id}
              role="admin"
              staff={chatStaff}
              displayName="Admin"
              onConversationRead={onConversationRead}
            />
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      <div className={`admin-modal-overlay ${modalOpen ? 'open' : ''}`} onClick={closeStaffModal}>
        <div className="admin-modal staff-form-modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
          <button className="admin-modal-close" onClick={closeStaffModal}><Icon name="X" size={16} /></button>
          <h2>
            {editingRider
              ? `Edit ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'} Profile`
              : `Add ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'}`}
          </h2>
          <p className="modal-subtitle">
            {editingRider
              ? `Update this ${form.staffType === 'employee' ? 'front desk employee' : 'rider'} profile.`
              : isDemo
                ? 'Demo mode saves the staff profile only; no login or email invitation is created.'
              : form.staffType === 'employee'
                ? 'Enter contact details; a password setup link will be sent to the work email.'
                : 'Enter contact details and vehicle information; a password setup link will be sent to the email.'}
          </p>

          <div className="form-row staff-form-select-row">
            <div className="form-group staff-type-field">
              <label className="form-label" htmlFor="staff-type">Staff Type *</label>
              <Select
                value={form.staffType}
                disabled={Boolean(editingRider)}
                onValueChange={staffType => setForm(current => ({
                  ...current,
                  staffType,
                  vehicleType: staffType === 'rider' ? current.vehicleType : '',
                  plate: staffType === 'rider' ? current.plate : '',
                  color: staffType === 'rider' ? current.color : '',
                }))}
              >
                <SelectTrigger id="staff-type" className="form-select">
                  <SelectValue placeholder="Select staff type">
                    {form.staffType === 'employee' ? 'Front Desk' : 'Rider'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="employee">Front Desk Employee</SelectItem>
                  <SelectItem value="rider">Rider</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="staff-status">Account Status</label>
              <Select value={form.status} onValueChange={status => setForm(f => ({ ...f, status }))}>
                <SelectTrigger id="staff-status" className="form-select">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">{form.staffType === 'employee' ? 'Active' : 'Active (On Call)'}</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Full Name *</label>
            <input
              className="form-input"
              placeholder={form.staffType === 'employee' ? 'e.g. Ama Osei' : 'e.g. Kofi Mensah'}
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
          </div>

          <div className="form-group staff-profile-picture-field">
            <label className="form-label" htmlFor="staff-profile-picture">Profile Picture (optional)</label>
            <div className="staff-profile-picture-preview">
              {form.profilePicture || existingProfilePicture
                ? <img src={form.profilePicture || existingProfilePicture} alt="Staff profile preview" />
                : <span>No profile picture selected</span>}
            </div>
            <input
              ref={uploadPictureInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleProfilePictureChange}
              disabled={processingProfilePicture}
              hidden
              tabIndex={-1}
              aria-hidden="true"
            />
            <select
              className="form-select"
              id="staff-profile-picture"
              value={profilePictureSource}
              onChange={handleProfilePictureSourceChange}
              disabled={processingProfilePicture}
              aria-describedby="staff-profile-picture-hint"
            >
              <option value="">Choose photo source</option>
              <option value="camera">Take a picture</option>
              <option value="upload">Upload from device</option>
            </select>
            <small id="staff-profile-picture-hint" className="staff-sensitive-field-hint">
              {processingProfilePicture
                ? 'Processing profile photo…'
                : 'Choose how to add a photo. Leave this empty to keep the current photo.'}
            </small>
            {cameraOpen && (
              <div className="staff-camera-panel">
                <video
                  ref={cameraVideoRef}
                  className="staff-camera-preview"
                  autoPlay
                  playsInline
                  muted
                  aria-label="Live camera preview"
                />
                {cameraLoading && <span className="staff-camera-status">Starting camera…</span>}
                {cameraError && <span className="staff-camera-error" role="alert">{cameraError}</span>}
                <div className="staff-camera-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCaptureProfilePicture}
                    disabled={cameraLoading || Boolean(cameraError)}
                  >
                    Take photo
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setCameraOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">{form.staffType === 'employee' ? 'Work phone *' : 'Phone *'}</label>
              <input className="form-input" placeholder="+233 24 000 0000" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">{form.staffType === 'employee' ? 'Work email *' : 'Email *'}</label>
              <input
                className="form-input"
                type="email"
                placeholder={form.staffType === 'employee' ? 'employee@errands.com' : 'rider@errands.com'}
                value={form.email}
                disabled={Boolean(editingRider)}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              />
              {editingRider && (
                <small className="staff-sensitive-field-hint">
                  Login email and staff type are fixed after account creation.
                </small>
              )}
            </div>
          </div>

          {editingRider && (
            <section className="staff-type-details staff-password-details" aria-labelledby="staff-password-heading">
              <div className="staff-type-details-heading">
                <h3 id="staff-password-heading">Password</h3>
                <p>
                  Passwords can’t be viewed here. Send a secure setup link so this staff member can choose a new one.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSendPasswordSetupLink}
                disabled={isDemo || sendingPasswordSetup || savingStaff}
              >
                {isDemo
                  ? 'Unavailable in demo mode'
                  : sendingPasswordSetup ? 'Sending link…' : 'Send password setup link'}
              </button>
            </section>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="staff-ghana-card">Ghana Card Number *</label>
            <input
              className="form-input"
              type="text"
              id="staff-ghana-card"
              name="ghanaCardNumber"
              placeholder="GHA-123456789-0"
              value={form.ghanaCardNumber}
              onChange={e => setForm(f => ({ ...f, ghanaCardNumber: e.target.value.toUpperCase() }))}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              aria-describedby="staff-ghana-card-hint"
            />
            <small id="staff-ghana-card-hint" className="staff-sensitive-field-hint">
              Example: GHA-123456789-0. Enter 9 digits followed by a hyphen and the final digit. Spaces or omitted hyphens are normalized.
            </small>
          </div>

          {form.staffType === 'rider' && (
            <section className="staff-type-details" aria-labelledby="rider-vehicle-details">
              <div className="staff-type-details-heading">
                <h3 id="rider-vehicle-details">Rider dispatch details</h3>
                <p>Vehicle details appear on assigned deliveries for clients and operations staff.</p>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="staff-vehicle-type">Vehicle / Car Type</label>
                  <input
                    className="form-input"
                    id="staff-vehicle-type"
                    name="vehicleType"
                    placeholder="e.g. Toyota Corolla, Honda Fit, Motorcycle"
                    value={form.vehicleType}
                    onChange={e => setForm(f => ({ ...f, vehicleType: e.target.value }))}
                    maxLength={80}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Plate / Registration</label>
                  <input className="form-input" placeholder="GW-4521-23" value={form.plate} onChange={e => setForm(f => ({ ...f, plate: e.target.value }))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Vehicle Color</label>
                <input className="form-input" placeholder="e.g. Black" value={form.color} onChange={e => setForm(f => ({ ...f, color: e.target.value }))} />
              </div>
            </section>
          )}

          <div className="staff-form-actions">
            {editingRider && (
              <button
                type="button"
                className="btn btn-danger staff-form-delete"
                onClick={() => setConfirmDeleteStaff(editingRider)}
              >
                <Icon name="Trash" size={14} /> Delete
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary staff-form-submit"
              onClick={handleSave}
              disabled={savingStaff || processingProfilePicture}
            >
              {processingProfilePicture
                ? 'Processing photo…'
                : savingStaff
                ? isDemo || editingRider ? 'Saving…' : 'Creating login…'
                : editingRider
                  ? `Update ${form.staffType === 'employee' ? 'Front Desk Employee' : 'Rider'}`
                  : form.staffType === 'employee' ? 'Add Front Desk Employee' : 'Add Rider'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDeleteStaff}
        message="This staff profile will be permanently removed from the roster. The login account will not be deleted."
        onConfirm={handleDeleteStaff}
        onCancel={() => setConfirmDeleteStaff(null)}
      />

    </>
  );
}

