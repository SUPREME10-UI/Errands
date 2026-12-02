const serviceWorkflows = [
  {
    id: 'personal',
    matches: [
      'Personal & Corporate Errands',
      'Personal Errands & Lifestyle Support',
      'Personal & Lifestyle Support'
    ],
    title: 'Personal and lifestyle assistance',
    description: 'Practical help with personal tasks, appointments, shopping and everyday responsibilities.',
    locationMode: 'optional-route',
    locationPrompt: 'Tell us where support is needed. Add a collection and destination if an item needs to be moved.',
    fields: [
      {
        name: 'requestType',
        label: 'What kind of support do you need?',
        type: 'select',
        required: true,
        options: ['Personal assistance', 'Shopping or sourcing', 'Collection or delivery', 'Appointment or follow-up', 'Other']
      },
      { name: 'preferredDate', label: 'Preferred date', type: 'date' },
      { name: 'budget', label: 'Purchase budget, if applicable (GHS)', type: 'number' }
    ],
    steps: [
      'Review the task, timing, location and any spending limit.',
      'Confirm the scope, availability, service fee and third-party costs with you.',
      'Coordinate the agreed assistance or assign a runner when collection or transport is needed.',
      'Share completion details and receipts where purchases were made.'
    ]
  },
  {
    id: 'parcel',
    matches: ['Parcel Pickup & Delivery'],
    title: 'Parcel and document movement',
    description: 'A coordinated collection and handover for parcels, documents and other agreed items.',
    locationMode: 'route',
    locationPrompt: 'Provide the exact pickup and handover locations so the team can assess the route.',
    fields: [
      { name: 'itemDescription', label: 'What needs to be collected?', type: 'text', required: true },
      { name: 'pickupContact', label: 'Pickup contact name or instructions', type: 'text' },
      { name: 'dropoffContact', label: 'Handover contact name or instructions', type: 'text' },
      { name: 'preferredDate', label: 'Preferred collection date', type: 'date' }
    ],
    steps: [
      'Review the item, route, timing and any handling requirements.',
      'Confirm availability, the service fee and any approved expenses.',
      'Assign a suitable runner and coordinate collection and handover.',
      'Provide a completion update and handover confirmation.'
    ]
  },
  {
    id: 'shopping',
    matches: ['Shopping & Vendor Services', 'Procurement & Vendor Coordination'],
    title: 'Shopping and vendor coordination',
    description: 'Sourcing, purchasing and vendor follow-up with client-approved budgets and instructions.',
    locationMode: 'optional-route',
    locationPrompt: 'Add a destination only if the purchased items should be delivered.',
    fields: [
      { name: 'shoppingList', label: 'Items or services to source', type: 'textarea', required: true },
      { name: 'budget', label: 'Maximum approved budget (GHS)', type: 'number', required: true },
      { name: 'vendorPreference', label: 'Preferred vendor or quality requirements', type: 'text' },
      { name: 'preferredDate', label: 'Preferred date', type: 'date' }
    ],
    steps: [
      'Confirm the requested items, acceptable alternatives and spending limit.',
      'Check sourcing options and communicate the quotation before purchase.',
      'Proceed only within the approved budget and coordinate delivery if requested.',
      'Share receipts, delivery confirmation and any unavailable-item updates.'
    ]
  },
  {
    id: 'travel',
    matches: ['Travel & Support'],
    title: 'Travel and guest support',
    description: 'On-ground coordination for arrivals, appointments, luggage and other agreed travel needs.',
    locationMode: 'optional-route',
    locationPrompt: 'Provide the relevant airport, hotel or meeting location. Add a route if transport is requested.',
    fields: [
      {
        name: 'supportType',
        label: 'What travel support is needed?',
        type: 'select',
        required: true,
        options: ['Arrival or meet-and-greet', 'Luggage coordination', 'Appointment support', 'Travel-related collection', 'Other']
      },
      { name: 'dateTime', label: 'Arrival or service date and time', type: 'text', required: true },
      { name: 'guestName', label: 'Guest name for coordination', type: 'text' }
    ],
    steps: [
      'Review the itinerary details, timing, locations and requested support.',
      'Confirm availability, responsibilities and any transport or third-party costs.',
      'Coordinate the agreed on-ground assistance and keep the client informed.',
      'Confirm the handover or completion of the agreed travel support.'
    ]
  },
  {
    id: 'corporate',
    matches: ['Corporate & Business Support'],
    title: 'Corporate and business support',
    description: 'Administrative, procurement, vendor and recurring operational assistance for organisations.',
    locationMode: 'optional-route',
    locationPrompt: 'Add an office location or route if the assignment requires an on-site visit or item movement.',
    fields: [
      {
        name: 'supportType',
        label: 'What business support is needed?',
        type: 'select',
        required: true,
        options: ['Administrative assistance', 'Procurement or vendor liaison', 'Office or field errand', 'Recurring operations support', 'Project coordination', 'Other']
      },
      { name: 'businessName', label: 'Business or organisation', type: 'text', required: true },
      {
        name: 'engagement',
        label: 'Engagement type',
        type: 'select',
        required: true,
        options: ['One-time assignment', 'Scheduled support', 'Recurring or monthly support', 'Project-based support']
      }
    ],
    steps: [
      'Discuss the business need, deliverables, locations and required schedule.',
      'Agree the scope, point of contact, service terms and quotation.',
      'Assign a coordinator and begin approved administrative or field work.',
      'Provide progress updates and agreed completion or recurring reports.'
    ]
  },
  {
    id: 'property',
    matches: ['Property & House Management', 'House Management'],
    title: 'Property and house coordination',
    description: 'Property inspections, tenant communication and maintenance coordination within an agreed scope.',
    locationMode: 'single',
    locationLabel: 'Property address',
    locationPrompt: 'Provide the property location. Access instructions can be agreed privately after the request is reviewed.',
    fields: [
      {
        name: 'supportType',
        label: 'What property support is needed?',
        type: 'select',
        required: true,
        options: ['Property condition inspection', 'Maintenance or repair coordination', 'Tenant communication', 'House management', 'Vendor follow-up', 'Other']
      },
      { name: 'propertyName', label: 'Property name or reference', type: 'text' },
      { name: 'preferredDate', label: 'Preferred visit or follow-up date', type: 'date' }
    ],
    steps: [
      'Confirm the owner or authorised contact, property and requested scope.',
      'Agree the visit, reporting requirements and any spending approval limits.',
      'Conduct the assigned check or coordinate the approved service provider.',
      'Send findings and obtain approval before arranging additional costs.'
    ]
  },
  {
    id: 'site',
    matches: ['Site Inspection & Project Support', 'Site Inspection Updates', 'Site Inspection & Project Coordination'],
    title: 'Site inspection and project coordination',
    description: 'On-ground site visits, progress checks and reporting against a client-agreed checklist.',
    locationMode: 'single',
    locationLabel: 'Project or site address',
    locationPrompt: 'Provide the site location and the project area you want checked.',
    fields: [
      { name: 'projectName', label: 'Project or site name', type: 'text', required: true },
      { name: 'checklist', label: 'What should the visit check?', type: 'textarea', required: true },
      {
        name: 'reportType',
        label: 'Preferred update',
        type: 'select',
        options: ['Written summary', 'Photos with written summary', 'Scheduled progress updates', 'Other']
      },
      { name: 'preferredDate', label: 'Preferred visit date', type: 'date' }
    ],
    steps: [
      'Agree the site checklist, visit timing, access and reporting format.',
      'Confirm the assignment scope, fee and any site-related expenses.',
      'Conduct the agreed on-ground observations and document findings.',
      'Share the report and flag issues for the client to review.'
    ],
    note: 'RME provides coordination and observations, not engineering certification, surveying or other regulated professional opinions.'
  },
  {
    id: 'documentation',
    matches: ['Documentation & Compliance Assistance', 'Documentation & Compliance'],
    title: 'Documentation and compliance coordination',
    description: 'Administrative support with document collection, appointments, submissions and follow-ups.',
    locationMode: 'optional-route',
    locationPrompt: 'Provide the relevant institution or office. Add a route only if document collection or delivery is needed.',
    fields: [
      {
        name: 'supportType',
        label: 'What document support is needed?',
        type: 'select',
        required: true,
        options: ['Document collection', 'Submission coordination', 'Administrative follow-up', 'Appointment coordination', 'Other']
      },
      { name: 'institution', label: 'Institution or office', type: 'text', required: true },
      { name: 'deadline', label: 'Relevant deadline or appointment', type: 'text' }
    ],
    steps: [
      'Confirm the administrative task, office, documents and authorisation required.',
      'Review the timeline, service fee and any official or third-party expenses.',
      'Coordinate the agreed collection, appointment, submission or follow-up.',
      'Share status updates and available receipts or acknowledgements.'
    ],
    note: 'RME coordinates administrative processes but does not provide legal advice or guarantee application or regulatory outcomes.'
  },
  {
    id: 'diaspora',
    matches: ['Diaspora & International Client Support', 'Diaspora Support'],
    title: 'Diaspora and international client support',
    description: 'Trusted on-ground coordination in Ghana for clients who are managing responsibilities from abroad.',
    locationMode: 'single',
    locationLabel: 'Location in Ghana',
    locationPrompt: 'Provide the Ghana location involved. Avoid including passwords, access codes or sensitive identity documents in this request.',
    fields: [
      {
        name: 'supportType',
        label: 'What should we coordinate in Ghana?',
        type: 'select',
        required: true,
        options: ['Property matter', 'Shopping or sourcing', 'Documentation', 'Site or project update', 'General on-ground assistance', 'Other']
      },
      { name: 'country', label: 'Country you are contacting us from', type: 'text' },
      { name: 'localContact', label: 'Local contact, if one is involved', type: 'text' },
      {
        name: 'updatePreference',
        label: 'Preferred update method',
        type: 'select',
        options: ['Email', 'Phone or WhatsApp', 'Agree after review']
      }
    ],
    steps: [
      'Agree the task, authority, local contacts and communication arrangements.',
      'Confirm the scope, quotation, spending limits and any required access.',
      'Coordinate the approved work on the ground in Ghana.',
      'Share agreed updates, evidence or receipts and confirm the outcome.'
    ],
    note: 'We confirm scope and approval before acting. Please do not include passwords, access codes or sensitive identity documents in the request.'
  }
];

export const coreServiceCategories = [
  { title: 'Personal Errands & Lifestyle Support', badge: 'Personal', iconName: 'Briefcase' },
  { title: 'Corporate & Business Support', badge: 'Corporate', iconName: 'Briefcase' },
  { title: 'Property & House Management', badge: 'Property', iconName: 'Home' },
  { title: 'Site Inspection & Project Support', badge: 'Inspections', iconName: 'Camera' },
  { title: 'Documentation & Compliance Assistance', badge: 'Compliance', iconName: 'FileText' },
  { title: 'Diaspora & International Client Support', badge: 'Support', iconName: 'Plane' }
];

const genericWorkflow = {
  id: 'general',
  title: 'Service coordination',
  description: 'We review the scope and coordinate the right support for your request.',
  locationMode: 'optional-route',
  locationPrompt: 'Provide the locations involved. Add a route only if pickup, drop-off or transport is required.',
  fields: [
    { name: 'requestType', label: 'What support do you need?', type: 'text' },
    { name: 'preferredDate', label: 'Preferred date', type: 'date' }
  ],
  steps: [
    'Review the request, scope, timing and locations.',
    'Confirm feasibility, responsibilities, costs and timing with you.',
    'Coordinate the approved task with the appropriate team.',
    'Provide an update and confirm completion.'
  ]
};

const normalizeTitle = title => String(title || '').trim().toLowerCase();

export const getServiceWorkflow = (title, workflowConfig) => {
  const normalizedTitle = normalizeTitle(title);
  const defaultWorkflow = serviceWorkflows.find(workflow =>
    workflow.matches.some(match => normalizeTitle(match) === normalizedTitle)
  ) || genericWorkflow;

  if (!workflowConfig || typeof workflowConfig !== 'object') return defaultWorkflow;

  return {
    ...defaultWorkflow,
    ...workflowConfig,
    title: workflowConfig.handlingTitle || workflowConfig.title || defaultWorkflow.title,
    description: workflowConfig.description || defaultWorkflow.description,
    fields: Array.isArray(workflowConfig.fields) ? workflowConfig.fields : defaultWorkflow.fields,
    steps: Array.isArray(workflowConfig.steps) ? workflowConfig.steps : defaultWorkflow.steps
  };
};

export const createWorkflowConfig = title => {
  const workflow = getServiceWorkflow(title);
  return {
    handlingTitle: workflow.title,
    description: workflow.description,
    locationMode: workflow.locationMode,
    locationLabel: workflow.locationLabel || 'Service location',
    locationPrompt: workflow.locationPrompt || '',
    fields: workflow.fields.map(field => ({ ...field, options: field.options ? [...field.options] : [] })),
    steps: [...workflow.steps],
    note: workflow.note || ''
  };
};

export const requiresDeliveryRoute = (category, details = {}, workflowConfig) => {
  const workflow = getServiceWorkflow(category, workflowConfig);
  return workflow.locationMode === 'route'
    || (workflow.locationMode === 'optional-route' && details.requiresTransport === 'yes');
};

export const getServiceHandlingSteps = (title, workflowConfig) =>
  getServiceWorkflow(title, workflowConfig).steps;

export const validateServiceRequest = (category, details = {}, pickup = '', dropoff = '', workflowConfig) => {
  const workflow = getServiceWorkflow(category, workflowConfig);
  const missingField = workflow.fields.find(field =>
    field.required && (typeof details[field.name] !== 'string' || !details[field.name].trim())
  );
  if (missingField) return `Please provide: ${missingField.label}.`;

  const invalidOption = workflow.fields.find(field =>
    field.type === 'select'
    && details[field.name]
    && !field.options.includes(details[field.name])
  );
  if (invalidOption) return `Please choose a valid option for ${invalidOption.label.toLowerCase()}.`;
  if (details.requiresTransport && !['yes', 'no'].includes(details.requiresTransport)) {
    return 'Please specify whether this request includes transport.';
  }

  if (workflow.locationMode === 'single' && !String(details.serviceLocation || '').trim()) {
    return `Please provide: ${workflow.locationLabel || 'Service location'}.`;
  }
  if (requiresDeliveryRoute(category, details, workflowConfig) && (!pickup.trim() || !dropoff.trim())) {
    return 'Please provide both pickup and destination locations for this transport request.';
  }
  if (!requiresDeliveryRoute(category, details, workflowConfig) && (pickup.trim() || dropoff.trim())) {
    return 'Pickup and destination should only be included when this request requires transport.';
  }
  return '';
};
