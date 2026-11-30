import { useEffect, useState } from 'react';
import InfiniteMovingCards from './ui/infinite-moving-cards';
import { isDemoMode } from '../lib/runtimeMode';
import './client-testimonials.css';

export default function ClientTestimonials() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadReviews = async () => {
      if (active) {
        setLoading(true);
        setError('');
      }
      try {
        let published;
        if (isDemoMode) {
          const entries = JSON.parse(localStorage.getItem('demo_testimonials') || '[]');
          published = entries
            .filter(review => review.status === 'published' && review.permission === true)
            .map(review => ({
              id: review.id,
              quote: review.message,
              name: review.name,
              title: 'RME Client',
              rating: Number(review.rating) || 0,
            }));
        } else {
          const response = await fetch('/api/testimonials');
          if (!response.ok) throw new Error('Unable to load published testimonials.');
          published = await response.json();
          if (!Array.isArray(published)) throw new Error('The testimonials response was invalid.');
        }

        if (active) setReviews(published);
      } catch (loadError) {
        console.error('Unable to load published testimonials:', loadError);
        if (active) setError('We could not load client reviews right now. Please try again later.');
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReviews();
    window.addEventListener('rme:testimonials-updated', loadReviews);
    return () => {
      active = false;
      window.removeEventListener('rme:testimonials-updated', loadReviews);
    };
  }, []);

  if (loading) {
    return <p className="client-testimonials-status" role="status">Loading client reviews…</p>;
  }

  if (error) {
    return <p className="client-testimonials-status client-testimonials-error" role="alert">{error}</p>;
  }

  if (reviews.length === 0) {
    return (
      <div className="client-testimonials-empty">
        <div className="client-testimonials-empty-stars" aria-hidden="true">☆☆☆☆☆</div>
        <h3>No client reviews yet</h3>
        <p>Be the first to share your experience. Reviews appear here after submission and publication permission.</p>
      </div>
    );
  }

  return <InfiniteMovingCards items={reviews} direction="right" speed="slow" />;
}
