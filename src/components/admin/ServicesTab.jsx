import { useState, useEffect, useCallback } from 'react';
import { getServices, saveService, deleteService } from '../../lib/api/servicesApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createWorkflowConfig } from '../../lib/serviceWorkflows';
import { Icon, ConfirmDialog, ICON_OPTIONS, BADGE_OPTIONS, createEmptyService } from './AdminShared';

export default function ServicesTab({ triggerToast }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState(createEmptyService);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const loadServices = useCallback(async () => {
    try {
      const list = await getServices();
      setServices(list);
    } catch (err) {
      console.error(err);
      triggerToast('Unable to load services. Please refresh and try again.', 'danger');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadServices(); }, [loadServices]);

  const openAddModal = () => {
    setEditingService(null);
    setForm(createEmptyService());
    setModalOpen(true);
  };

  const openEditModal = svc => {
    setEditingService(svc);
    setForm({
      ...svc,
      bullets: svc.bullets?.length ? [...svc.bullets] : ['', '', ''],
      workflowConfig: {
        ...createWorkflowConfig(svc.title),
        ...(svc.workflowConfig || {}),
        pricingMode: svc.workflowConfig?.pricingMode || 'fixed',
        fields: (svc.workflowConfig?.fields || createWorkflowConfig(svc.title).fields)
          .map(field => ({ ...field, options: [...(field.options || [])] })),
        steps: [...(svc.workflowConfig?.steps || createWorkflowConfig(svc.title).steps)]
      },
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { triggerToast('Service title is required.', 'danger'); return; }
    const workflow = form.workflowConfig;
    if (!workflow.steps.some(step => step.trim())) {
      triggerToast('Add at least one service handling step.', 'danger');
      return;
    }
    const fieldNames = workflow.fields.map(field => field.name.trim());
    if (fieldNames.some(name => !/^[a-zA-Z][a-zA-Z0-9]*$/.test(name))
      || new Set(fieldNames).size !== fieldNames.length) {
      triggerToast('Each customer question needs a unique field key using letters and numbers only.', 'danger');
      return;
    }
    if (workflow.fields.some(field => !field.label.trim())) {
      triggerToast('Add a label for each customer question.', 'danger');
      return;
    }
    if (workflow.fields.some(field => field.type === 'select' && !field.options.some(option => option.trim()))) {
      triggerToast('Add at least one choice for every dropdown question.', 'danger');
      return;
    }
    if (workflow.fields.length > 20 || workflow.steps.length > 20
      || workflow.fields.some(field => field.type === 'select' && field.options.length > 30)) {
      triggerToast('Use up to 20 questions and handling steps, and up to 30 choices per dropdown.', 'danger');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        basePrice: workflow.pricingMode === 'quote' ? 0 : Number(form.basePrice) || 0,
        bullets: form.bullets.filter(b => b.trim()),
        workflowConfig: {
          ...workflow,
          description: form.desc.trim(),
          fields: workflow.fields.map(field => ({
            ...field,
            name: field.name.trim(),
            label: field.label.trim(),
            options: field.type === 'select' ? field.options.map(option => option.trim()).filter(Boolean) : []
          })),
          steps: workflow.steps.map(step => step.trim()).filter(Boolean)
        },
        id: editingService?.id,
      };
      await saveService(payload);
      triggerToast(editingService ? 'Service & pricing updated!' : 'New service added successfully!', 'success');
      setModalOpen(false);
      loadServices();
    } catch (err) {
      triggerToast(err.message || 'Failed to save service.', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async id => {
    try {
      await deleteService(id);
      triggerToast('Service deleted.', 'info');
      loadServices();
    } catch {
      triggerToast('Failed to delete service.', 'danger');
    } finally {
      setConfirmDelete(null);
    }
  };

  const updateBullet = (i, val) => {
    const bullets = [...form.bullets];
    bullets[i] = val;
    setForm(f => ({ ...f, bullets }));
  };
  const updateWorkflow = updates => {
    setForm(current => ({
      ...current,
      workflowConfig: { ...current.workflowConfig, ...updates }
    }));
  };
  const updateWorkflowField = (index, updates) => {
    const fields = [...form.workflowConfig.fields];
    fields[index] = { ...fields[index], ...updates };
    updateWorkflow({ fields });
  };
  const updateWorkflowStep = (index, value) => {
    const steps = [...form.workflowConfig.steps];
    steps[index] = value;
    updateWorkflow({ steps });
  };
  const pricingLabel = service => {
    const mode = service.workflowConfig?.pricingMode || 'fixed';
    if (mode === 'quote') return 'Custom quote';
    return `GHS ${service.basePrice}${mode === 'starting' ? ' starting from' : ' fixed fee'}`;
  };

  return (
    <>
      <div className="admin-card">
        <div className="admin-card-header">
          <div>
            <h2>Services & Pricing Control</h2>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Manage all service categories, edit base pricing (in GHS), and publish new service offerings.
            </p>
          </div>
          <button className="btn btn-primary" onClick={openAddModal}>
            <Icon name="Plus" size={15} /> Add New Service
          </button>
        </div>

        {loading ? (
          <div className="admin-empty"><p>Loading services…</p></div>
        ) : services.length === 0 ? (
          <div className="admin-empty">
            <div className="admin-empty-icon"><Icon name="Wrench" size={24} /></div>
            <h3>No services yet</h3>
            <p>Click "Add New Service" to create your first offering.</p>
            <button className="btn btn-primary" onClick={openAddModal}><Icon name="Plus" size={15} /> Add Service</button>
          </div>
        ) : (
          <div className="service-grid">
            {services.map(svc => (
              <div key={svc.id} className="service-item-card">
                <div className="service-item-card-top">
                  <div className="service-item-icon"><Icon name={svc.iconName || 'Briefcase'} size={20} /></div>
                  <div style={{ flex: 1 }}>
                    <h3>{svc.title}</h3>
                    <span className="badge badge-progress" style={{ marginTop: '0.25rem', display: 'inline-flex' }}>{svc.badge}</span>
                  </div>
                  <div className="action-group" style={{ flexShrink: 0 }}>
                    <button className="btn-icon" title="Edit Pricing & Details" onClick={() => openEditModal(svc)}><Icon name="Edit" size={14} /></button>
                    <button className="btn-icon danger" title="Delete" onClick={() => setConfirmDelete(svc.id)}><Icon name="Trash" size={14} /></button>
                  </div>
                </div>
                <p className="service-item-desc">{svc.desc}</p>
                {svc.bullets?.length > 0 && (
                  <ul style={{ margin: 0, padding: '0 0 0 1.1rem', listStyle: 'disc' }}>
                    {svc.bullets.map((b, i) => b && <li key={i} style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.15rem' }}>{b}</li>)}
                  </ul>
                )}
                <div className="service-item-price" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                  <div>
                    <strong style={{ fontSize: '1.15rem', color: 'var(--primary)' }}>{pricingLabel(svc)}</strong>
                  </div>
                  <button className="btn btn-secondary btn-sm" onClick={() => openEditModal(svc)}>
                    Change Price
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      <div className={`admin-modal-overlay ${modalOpen ? 'open' : ''}`} onClick={() => setModalOpen(false)}>
        <div className="admin-modal" style={{ maxWidth: 820, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
          <button className="admin-modal-close" onClick={() => setModalOpen(false)}><Icon name="X" size={16} /></button>
          <h2>{editingService ? 'Design Service' : 'Design a New Service'}</h2>
          <p className="modal-subtitle">Set the price, what customers will be asked, and the steps your team will follow.</p>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Service Title *</label>
              <input className="form-input" placeholder="e.g. Express Courier" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Badge / Category</label>
              <Select value={form.badge} onValueChange={v => setForm(f => ({ ...f, badge: v }))}>
                <SelectTrigger className="form-select">
                  <SelectValue placeholder="Select Badge" />
                </SelectTrigger>
                <SelectContent>
                  {BADGE_OPTIONS.map(b => (
                    <SelectItem key={b} value={b}>
                      <span className="admin-select-option"><i className="admin-category-mark" />{b}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Icon</label>
              <Select value={form.iconName} onValueChange={v => setForm(f => ({ ...f, iconName: v }))}>
                <SelectTrigger className="form-select">
                  <SelectValue placeholder="Select Icon" />
                </SelectTrigger>
                <SelectContent>
                  {ICON_OPTIONS.map(i => (
                    <SelectItem key={i} value={i}>
                      <span className="admin-select-option"><span className="admin-icon-preview"><Icon name={i} size={15} /></span>{i}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="form-group">
              <label className="form-label">Pricing style</label>
              <Select value={form.workflowConfig.pricingMode} onValueChange={pricingMode => updateWorkflow({ pricingMode })}>
                <SelectTrigger className="form-select"><SelectValue placeholder="Choose pricing style" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="fixed">Fixed service price</SelectItem>
                  <SelectItem value="starting">Starting price (final quote after review)</SelectItem>
                  <SelectItem value="quote">Quote required before work</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {form.workflowConfig.pricingMode !== 'quote' && (
            <div className="form-group">
              <label className="form-label">
                {form.workflowConfig.pricingMode === 'starting' ? 'Starting Price (GHS) *' : 'Fixed Price (GHS) *'}
              </label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                value={form.basePrice}
                onChange={e => setForm(current => ({ ...current, basePrice: e.target.value }))}
                style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--primary)' }}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea className="form-textarea" rows={3} placeholder="Short description of the service…" value={form.desc} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))} />
          </div>

          <section className="staff-type-details" aria-labelledby="service-intake-heading">
            <div className="staff-type-details-heading">
              <h3 id="service-intake-heading">Customer request form</h3>
              <p>Design the questions customers answer when booking this service.</p>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Location requirements</label>
                <Select value={form.workflowConfig.locationMode} onValueChange={locationMode => updateWorkflow({ locationMode })}>
                  <SelectTrigger className="form-select"><SelectValue placeholder="Choose location rules" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No location needed</SelectItem>
                    <SelectItem value="single">One required service location</SelectItem>
                    <SelectItem value="optional-single">One optional service location</SelectItem>
                    <SelectItem value="route">Required pickup and destination</SelectItem>
                    <SelectItem value="optional-route">Ask if pickup/delivery is needed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {(form.workflowConfig.locationMode === 'single' || form.workflowConfig.locationMode === 'optional-single') && (
                <div className="form-group">
                  <label className="form-label">Location field label</label>
                  <input className="form-input" value={form.workflowConfig.locationLabel || ''} onChange={e => updateWorkflow({ locationLabel: e.target.value })} placeholder="e.g. Property address" maxLength={120} />
                </div>
              )}
            </div>
            {form.workflowConfig.locationMode !== 'none' && (
              <div className="form-group">
                <label className="form-label">Location instructions</label>
                <input className="form-input" value={form.workflowConfig.locationPrompt || ''} onChange={e => updateWorkflow({ locationPrompt: e.target.value })} placeholder="Explain what location details customers should provide" maxLength={500} />
              </div>
            )}
            <div className="form-group">
              <div className="staff-type-details-heading">
                <h3>Custom questions</h3>
                <p>Choose the question type and whether an answer is required.</p>
              </div>
              {form.workflowConfig.fields.map((field, index) => (
                <div key={`${field.name}-${index}`} className="admin-card" style={{ padding: '0.85rem', marginBottom: '0.65rem' }}>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Question label</label>
                      <input className="form-input" value={field.label} onChange={e => updateWorkflowField(index, { label: e.target.value })} maxLength={120} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Field key</label>
                      <input className="form-input" value={field.name} onChange={e => updateWorkflowField(index, { name: e.target.value })} maxLength={64} />
                    </div>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Answer type</label>
                      <Select value={field.type} onValueChange={type => updateWorkflowField(index, { type, options: type === 'select' ? (field.options.length ? field.options : ['']) : [] })}>
                        <SelectTrigger className="form-select"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="text">Short text</SelectItem>
                          <SelectItem value="textarea">Long text</SelectItem>
                          <SelectItem value="number">Number / budget</SelectItem>
                          <SelectItem value="date">Date</SelectItem>
                          <SelectItem value="select">Dropdown choices</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <label className="service-request-route-toggle" style={{ alignSelf: 'center' }}>
                      <input type="checkbox" checked={Boolean(field.required)} onChange={e => updateWorkflowField(index, { required: e.target.checked })} />
                      <span>Required</span>
                    </label>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => updateWorkflow({ fields: form.workflowConfig.fields.filter((_, fieldIndex) => fieldIndex !== index) })}>Remove question</button>
                  </div>
                  {field.type === 'select' && (
                    <div className="form-group">
                      <label className="form-label">Dropdown choices (one per line)</label>
                      <textarea className="form-textarea" rows={3} value={field.options.join('\n')} onChange={e => updateWorkflowField(index, { options: e.target.value.split('\n') })} placeholder={'Option one\nOption two'} />
                    </div>
                  )}
                </div>
              ))}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={form.workflowConfig.fields.length >= 20}
                onClick={() => updateWorkflow({ fields: [...form.workflowConfig.fields, { name: `question${form.workflowConfig.fields.length + 1}`, label: '', type: 'text', required: false, options: [] }] })}
              >
                <Icon name="Plus" size={14} /> Add customer question
              </button>
            </div>
          </section>

          <section className="staff-type-details" aria-labelledby="service-handling-heading">
            <div className="staff-type-details-heading">
              <h3 id="service-handling-heading">How your team handles it</h3>
              <p>Write the service process in the order it should happen.</p>
            </div>
            <div className="form-group">
              <label className="form-label">Process title</label>
              <input className="form-input" value={form.workflowConfig.handlingTitle || ''} onChange={e => updateWorkflow({ handlingTitle: e.target.value })} placeholder="e.g. Property inspection process" maxLength={120} />
            </div>
            {form.workflowConfig.steps.map((step, index) => (
              <div className="form-row" key={`step-${index}`}>
                <div className="form-group">
                  <label className="form-label">Step {index + 1}</label>
                  <input className="form-input" value={step} onChange={e => updateWorkflowStep(index, e.target.value)} placeholder="Describe what happens at this stage" maxLength={500} />
                </div>
                <button type="button" className="btn btn-danger btn-sm" style={{ alignSelf: 'center' }} disabled={form.workflowConfig.steps.length === 1} onClick={() => updateWorkflow({ steps: form.workflowConfig.steps.filter((_, stepIndex) => stepIndex !== index) })}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn btn-secondary btn-sm" disabled={form.workflowConfig.steps.length >= 20} onClick={() => updateWorkflow({ steps: [...form.workflowConfig.steps, ''] })}>
              <Icon name="Plus" size={14} /> Add handling step
            </button>
            <div className="form-group" style={{ marginTop: '0.75rem' }}>
              <label className="form-label">Additional note (optional)</label>
              <textarea className="form-textarea" rows={2} value={form.workflowConfig.note || ''} onChange={e => updateWorkflow({ note: e.target.value })} maxLength={1000} />
            </div>
          </section>

          <div className="form-group">
            <label className="form-label">Key Features / Bullets (up to 3)</label>
            {[0, 1, 2].map(i => (
              <input
                key={i}
                className="form-input"
                style={{ marginBottom: '0.5rem' }}
                placeholder={`Feature point ${i + 1}…`}
                value={form.bullets[i] || ''}
                onChange={e => updateBullet(i, e.target.value)}
              />
            ))}
          </div>

          <button className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving…' : editingService ? 'Save Price & Details' : 'Create Service'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirmDelete}
        message="This service will be permanently deleted and removed from the website and client calculator. This cannot be undone."
        onConfirm={() => handleDelete(confirmDelete)}
        onCancel={() => setConfirmDelete(null)}
      />
    </>
  );
}
