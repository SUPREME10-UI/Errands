import Joi from 'joi';
export { decodeProfilePicture } from '../utils/helpers.js';

export const schemas = {
  user: Joi.object({
    uid: Joi.string().required(),
    email: Joi.string().email().required(),
    name: Joi.string().max(255),
    phone: Joi.string().max(100),
    address: Joi.string().max(500)
  }),
  profileUpdate: Joi.object({
    name: Joi.string().trim().min(1).max(255).required(),
    phone: Joi.string().trim().max(100).allow('').default(''),
    address: Joi.string().trim().max(500).allow('').default('')
  }),
  order: Joi.object({
    category: Joi.string().required().max(255),
    pickupLocation: Joi.string().trim().max(500).allow('').default(''),
    dropoffLocation: Joi.string().trim().max(500).allow('').default(''),
    serviceDetails: Joi.object()
      .max(30)
      .pattern(/^[a-zA-Z][a-zA-Z0-9]*$/, Joi.string().trim().max(1000).allow(''))
      .default({}),
    description: Joi.string().required().max(2000),
    urgency: Joi.string().valid('Standard', 'Urgent', 'Express').default('Standard'),
    clientName: Joi.string().max(255),
    clientEmail: Joi.string().email(),
    userId: Joi.string().required(),
    status: Joi.string().max(100),
    createdAt: Joi.date().iso()
  }),
  orderUpdate: Joi.object({
    status: Joi.string().valid(
      'Pending Assignment',
      'Assigned',
      'Order Ready',
      'Accepted',
      'Out for Delivery',
      'In Progress',
      'Completed',
      'Rejected'
    ),
    riderId: Joi.string().max(255).allow(null, ''),
    riderName: Joi.string().max(255).allow(null, ''),
    riderPhone: Joi.string().max(100).allow(null, ''),
    riderVehicleType: Joi.string().max(100).allow(null, ''),
    riderPlate: Joi.string().max(100).allow(null, ''),
    riderColor: Joi.string().max(100).allow(null, '')
  }).unknown(false),
  service: Joi.object({
    id: Joi.string().max(255),
    title: Joi.string().trim().required().max(255),
    badge: Joi.string().max(100),
    desc: Joi.string().max(2000),
    iconName: Joi.string().max(100),
    basePrice: Joi.number().min(0).default(0),
    bullets: Joi.array().items(Joi.string().max(255)).max(10).default([]),
    workflowConfig: Joi.object({
      pricingMode: Joi.string().valid('fixed', 'starting', 'quote').default('quote'),
      handlingTitle: Joi.string().trim().max(120).allow(''),
      description: Joi.string().trim().max(2000).allow(''),
      locationMode: Joi.string().valid('none', 'single', 'optional-single', 'route', 'optional-route').required(),
      locationLabel: Joi.string().trim().max(120).allow(''),
      locationPrompt: Joi.string().trim().max(500).allow(''),
      fields: Joi.array().max(20).items(Joi.object({
        name: Joi.string().pattern(/^[a-zA-Z][a-zA-Z0-9]*$/).max(64).required(),
        label: Joi.string().trim().min(1).max(120).required(),
        type: Joi.string().valid('text', 'textarea', 'number', 'date', 'select').required(),
        required: Joi.boolean().default(false),
        options: Joi.array().items(Joi.string().trim().min(1).max(100)).max(30).default([])
      }).unknown(false)).default([]),
      steps: Joi.array().items(Joi.string().trim().min(1).max(500)).min(1).max(20).required(),
      note: Joi.string().trim().max(1000).allow('')
    }).unknown(false)
  }),
  contactMessage: Joi.object({
    name: Joi.string().required().max(255),
    email: Joi.string().email().required(),
    phone: Joi.string().required().max(100),
    subject: Joi.string().required().max(255),
    message: Joi.string().required().max(5000),
    country: Joi.string().required().max(255),
    serviceCategory: Joi.string().valid(
      'Personal Errands & Lifestyle Support',
      'Corporate & Business Support',
      'Property & House Management',
      'Site Inspection & Project Support',
      'Documentation & Compliance Assistance',
      'Diaspora & International Client Support',
      'Other'
    ).required(),
    preferredDate: Joi.string().isoDate().allow('').optional(),
    location: Joi.string().required().max(1000),
    preferredContact: Joi.string().valid('Email', 'Telephone', 'WhatsApp').required(),
    privacyConsent: Joi.boolean().valid(true).required(),
    rating: Joi.number().integer().min(1).max(5).optional(),
    website: Joi.string().allow('').max(0).optional()
  })
};

export const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ error: 'Invalid input', details: error.details.map(d => d.message) });
  }
  req.validatedBody = value;
  next();
};

const isDev = process.env.NODE_ENV !== 'production';

export const handleError = (err, res) => {
  console.error('Error:', err);
  if (isDev) {
    res.status(500).json({ error: err.message, stack: err.stack });
  } else {
    res.status(500).json({ error: 'Internal server error' });
  }
};
