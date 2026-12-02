import { getServiceWorkflow, requiresDeliveryRoute } from '../lib/serviceWorkflows';
import CurrentLocationButton from './CurrentLocationButton';
import './service-request-fields.css';

export default function ServiceRequestFields({
  category,
  workflowConfig,
  details,
  onDetailsChange,
  pickup,
  onPickupChange,
  dropoff,
  onDropoffChange
}) {
  const workflow = getServiceWorkflow(category, workflowConfig);
  const updateDetail = (name, value) => {
    onDetailsChange(current => ({ ...current, [name]: value }));
  };
  const deliveryRoute = requiresDeliveryRoute(category, details, workflowConfig);

  const renderField = field => (
    <label className={`service-request-field ${field.type === 'textarea' ? 'is-wide' : ''}`} key={field.name}>
      <span>{field.label}{field.required ? ' *' : ''}</span>
      {field.type === 'select' ? (
        <select
          value={details[field.name] || ''}
          onChange={event => updateDetail(field.name, event.target.value)}
        >
          <option value="">Select an option</option>
          {(field.options || []).map(option => <option value={option} key={option}>{option}</option>)}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          value={details[field.name] || ''}
          onChange={event => updateDetail(field.name, event.target.value)}
          rows={3}
          maxLength={1000}
        />
      ) : (
        <input
          type={field.type || 'text'}
          value={details[field.name] || ''}
          onChange={event => updateDetail(field.name, event.target.value)}
          maxLength={field.type === 'number' || field.type === 'date' ? undefined : 255}
          min={field.type === 'number' ? '0' : undefined}
          max={field.type === 'number' ? '100000000' : undefined}
        />
      )}
    </label>
  );

  return (
    <section className="service-request-fields" aria-label={`${workflow.title} request details`}>
      <div className="service-request-overview">
        <span className="service-request-kicker">HOW WE HANDLE THIS SERVICE</span>
        <h3>{workflow.title}</h3>
        <p>{workflow.description}</p>
        <ol>
          {workflow.steps.map(step => <li key={step}>{step}</li>)}
        </ol>
        {workflow.note && <p className="service-request-note">{workflow.note}</p>}
      </div>

      <div className="service-request-intake">
        <h3>Tell us what you need</h3>
        <div className="service-request-grid">
          {workflow.fields.map(renderField)}
        </div>
      </div>

      {workflow.locationMode === 'single' && (
        <div className="service-request-location">
          <label className="service-request-field">
            <span>{workflow.locationLabel || 'Service location'} *</span>
            <input
              type="text"
              value={details.serviceLocation || ''}
              onChange={event => updateDetail('serviceLocation', event.target.value)}
              maxLength={500}
              placeholder="Enter the relevant location in Ghana"
            />
          </label>
          <p>{workflow.locationPrompt}</p>
          <CurrentLocationButton
            onLocation={value => updateDetail('serviceLocation', value)}
            locationLabel="service location"
          />
        </div>
      )}

      {workflow.locationMode === 'optional-single' && (
        <div className="service-request-location">
          <label className="service-request-field">
            <span>{workflow.locationLabel || 'Relevant location'}</span>
            <input
              type="text"
              value={details.serviceLocation || ''}
              onChange={event => updateDetail('serviceLocation', event.target.value)}
              maxLength={500}
            />
          </label>
          <p>{workflow.locationPrompt}</p>
        </div>
      )}

      {workflow.locationMode === 'optional-route' && (
        <div className="service-request-location">
          <label className="service-request-route-toggle">
            <input
              type="checkbox"
              checked={details.requiresTransport === 'yes'}
              onChange={event => updateDetail('requiresTransport', event.target.checked ? 'yes' : 'no')}
            />
            <span>Does this request include an item that needs collection, drop-off or transport?</span>
          </label>
          <p>{workflow.locationPrompt}</p>
          {deliveryRoute && (
            <div className="service-request-grid">
              <label className="service-request-field">
                <span>Pickup or starting location *</span>
                <input
                  type="text"
                  value={pickup}
                  onChange={event => onPickupChange(event.target.value)}
                  maxLength={500}
                />
              </label>
              <label className="service-request-field">
                <span>Drop-off or destination *</span>
                <input
                  type="text"
                  value={dropoff}
                  onChange={event => onDropoffChange(event.target.value)}
                  maxLength={500}
                />
              </label>
              <CurrentLocationButton onLocation={onPickupChange} />
            </div>
          )}
        </div>
      )}

      {workflow.locationMode === 'route' && (
        <div className="service-request-location">
          <p>{workflow.locationPrompt}</p>
          <div className="service-request-grid">
            <label className="service-request-field">
              <span>Pickup location *</span>
              <input
                type="text"
                value={pickup}
                onChange={event => onPickupChange(event.target.value)}
                maxLength={500}
              />
            </label>
            <label className="service-request-field">
              <span>Drop-off location *</span>
              <input
                type="text"
                value={dropoff}
                onChange={event => onDropoffChange(event.target.value)}
                maxLength={500}
              />
            </label>
            <CurrentLocationButton onLocation={onPickupChange} />
          </div>
        </div>
      )}
    </section>
  );
}
