import './infinite-moving-cards.css';

const animationDurations = {
  fast: '20s',
  normal: '40s',
  slow: '80s',
};

function TestimonialCard({ item, duplicate = false }) {
  const rating = Math.max(0, Math.min(5, Number(item.rating) || 0));

  return (
    <li className="infinite-moving-card" aria-hidden={duplicate || undefined}>
      <blockquote>
        <div className="infinite-moving-card-stars" role="img" aria-label={duplicate ? undefined : `${rating} out of 5 stars`}>
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index} aria-hidden="true" className={index < rating ? 'is-filled' : ''}>★</span>
          ))}
        </div>
        <p className="infinite-moving-card-quote">{item.quote}</p>
        <footer className="infinite-moving-card-author">
          <strong>{item.name}</strong>
          {item.title && <span>{item.title}</span>}
        </footer>
      </blockquote>
    </li>
  );
}

export function InfiniteMovingCards({
  items,
  direction = 'left',
  speed = 'normal',
  pauseOnHover = true,
  className = '',
}) {
  if (!items.length) return null;

  const duration = animationDurations[speed] || animationDurations.normal;
  const animationDirection = direction === 'right' ? 'reverse' : 'normal';

  return (
    <div
      className={`infinite-moving-cards ${className}`.trim()}
      style={{
        '--moving-cards-duration': duration,
        '--moving-cards-direction': animationDirection,
      }}
    >
      <ul
        className={`infinite-moving-cards-track${pauseOnHover ? ' pause-on-hover' : ''}`}
        aria-label="Client testimonials"
      >
        {items.map((item, index) => (
          <TestimonialCard key={`review-${item.name}-${index}`} item={item} />
        ))}
        {items.map((item, index) => (
          <TestimonialCard key={`duplicate-${item.name}-${index}`} item={item} duplicate />
        ))}
      </ul>
    </div>
  );
}

export default InfiniteMovingCards;
