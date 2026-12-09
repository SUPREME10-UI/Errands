import { isDemo, getAuthHeaders } from './client';

export const getContactMessages = async () => {
  if (isDemo) {
    const msgs = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]').map(review => ({
      ...review,
      subject: review.rating
        ? `Client testimonial - ${review.rating}/5 stars`
        : 'Client testimonial',
      privacyConsent: review.permission,
      status: review.status === 'pending-review' ? 'unread' : review.status,
    }));
    const entries = [...msgs, ...testimonials];
    entries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return entries;
  }

  const headers = await getAuthHeaders();
  const res = await fetch('/api/contact-messages', { headers });
  if (!res.ok) throw new Error('Failed to fetch contact messages');
  return await res.json();
};

export const updateContactStatus = async (id, status) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const updated = list.map(m => m.id === id ? { ...m, status } : m);
    localStorage.setItem('demo_contact_messages', JSON.stringify(updated));
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
    const updatedTestimonials = testimonials.map(review => review.id === id ? { ...review, status } : review);
    localStorage.setItem('demo_testimonials', JSON.stringify(updatedTestimonials));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/contact-messages/${id}`, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ status })
  });
  if (!res.ok) throw new Error('Failed to update contact status');
};

export const deleteContactMessage = async (id) => {
  if (isDemo) {
    const list = JSON.parse(localStorage.getItem('demo_contact_messages') || '[]');
    const filtered = list.filter(m => m.id !== id);
    localStorage.setItem('demo_contact_messages', JSON.stringify(filtered));
    const testimonials = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
    localStorage.setItem('demo_testimonials', JSON.stringify(testimonials.filter(review => review.id !== id)));
    return;
  }

  const headers = await getAuthHeaders();
  const res = await fetch(`/api/contact-messages/${id}`, {
    method: 'DELETE',
    headers
  });
  if (!res.ok) throw new Error('Failed to delete contact message');
};
