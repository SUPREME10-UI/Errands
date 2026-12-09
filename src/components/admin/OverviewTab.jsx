import { useState, useEffect, useCallback } from 'react';
import { getOrders } from '../../lib/api/ordersApi';
import { getRiders } from '../../lib/api/ridersApi';
import { getServices } from '../../lib/api/servicesApi';
import { getContactMessages } from '../../lib/api/contactsApi';
import { getUsers } from '../../lib/api/usersApi';
import { Icon } from './AdminShared';

export default function OverviewTab({ onNavigate }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [rangeId, setRangeId] = useState('30d');
  const [comparePrevious, setComparePrevious] = useState(true);
  const [focusedService, setFocusedService] = useState('');

  const ranges = [
    { id: '7d', label: '7D', days: 7, bucket: 1 },
    { id: '30d', label: '30D', days: 30, bucket: 1 },
    { id: '90d', label: '90D', days: 90, bucket: 7 },
    { id: '12m', label: '12M', days: 364, bucket: 14 }
  ];
  const range = ranges.find(item => item.id === rangeId) || ranges[1];

  const loadOrders = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      setOrders(await getOrders());
      setLoadError('');
    } catch (error) {
      console.error('Unable to load operations overview:', error);
      setLoadError('Operations data could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders(true);
    const intervalId = window.setInterval(() => loadOrders(), 30000);
    return () => window.clearInterval(intervalId);
  }, [loadOrders]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const currentStart = new Date(today);
  currentStart.setDate(currentStart.getDate() - (range.days - 1));
  const previousStart = new Date(currentStart);
  previousStart.setDate(previousStart.getDate() - range.days);
  const endExclusive = new Date(today);
  endExclusive.setDate(endExclusive.getDate() + 1);

  const createdAt = order => {
    if (!order.createdAt) return null;
    const date = new Date(order.createdAt);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const inPeriod = (order, start, end) => {
    const date = createdAt(order);
    return date && date >= start && date < end;
  };
  const dashboardOrders = focusedService ? orders.filter(order => order.category === focusedService) : orders;
  const currentOrders = dashboardOrders.filter(order => inPeriod(order, currentStart, endExclusive));
  const previousOrders = dashboardOrders.filter(order => inPeriod(order, previousStart, currentStart));
  const metricDefinitions = [
    { id: 'requests', label: 'New requests', detail: `Submitted in the last ${range.days} days`, icon: 'Package', select: list => list.length },
    { id: 'assigned', label: 'Rider assigned', detail: 'Requests with a rider assigned', icon: 'Truck', select: list => list.filter(order => order.riderName).length },
    { id: 'completed', label: 'Completed', detail: 'Requests now marked complete', icon: 'CheckCircle', select: list => list.filter(order => order.status === 'Completed').length },
    { id: 'pending', label: 'Awaiting review', detail: 'Requests still pending assignment', icon: 'Clock', select: list => list.filter(order => order.status === 'Pending Assignment').length }
  ];
  const chartBuckets = (start, days, select = list => list.length) => {
    const buckets = [];
    for (let offset = 0; offset < days; offset += range.bucket) {
      const bucketStart = new Date(start);
      bucketStart.setDate(bucketStart.getDate() + offset);
      const bucketEnd = new Date(start);
      bucketEnd.setDate(bucketEnd.getDate() + Math.min(days, offset + range.bucket));
      const bucketOrders = dashboardOrders.filter(order => inPeriod(order, bucketStart, bucketEnd));
      buckets.push({
        label: bucketStart.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        count: select(bucketOrders)
      });
    }
    return buckets;
  };
  const metrics = metricDefinitions.map(metric => {
    const current = metric.select(currentOrders);
    const previous = metric.select(previousOrders);
    const delta = previous ? ((current - previous) / previous) * 100 : current ? null : 0;
    const spark = chartBuckets(currentStart, range.days, metric.select);
    const maxSparkValue = Math.max(1, ...spark.map(bucket => bucket.count));
    return { ...metric, current, previous, delta, spark, maxSparkValue };
  });

  const currentBuckets = chartBuckets(currentStart, range.days);
  const previousBuckets = chartBuckets(previousStart, range.days);
  const maxChartValue = Math.max(1, ...currentBuckets.map(bucket => bucket.count), ...(comparePrevious ? previousBuckets.map(bucket => bucket.count) : []));
  const chartPoints = values => values.map((bucket, index) => {
    const x = values.length < 2 ? 50 : (index / (values.length - 1)) * 100;
    const y = 94 - (bucket.count / maxChartValue) * 84;
    return `${x},${y}`;
  }).join(' ');

  const currentAllPending = dashboardOrders.filter(order => order.status === 'Pending Assignment').length;
  const currentAllAssigned = dashboardOrders.filter(order => ['Assigned', 'Order Ready'].includes(order.status)).length;
  const currentAllTransit = dashboardOrders.filter(order => order.status === 'Out for Delivery').length;
  const currentAllCompleted = dashboardOrders.filter(order => order.status === 'Completed').length;
  const currentAllRejected = dashboardOrders.filter(order => order.status === 'Rejected').length;
  const statusSummary = [
    { label: 'Pending assignment', count: currentAllPending, color: 'pending' },
    { label: 'Assigned / ready', count: currentAllAssigned, color: 'active' },
    { label: 'Out for delivery', count: currentAllTransit, color: 'active' },
    { label: 'Completed', count: currentAllCompleted, color: 'complete' },
    { label: 'Rejected', count: currentAllRejected, color: 'rejected' }
  ];
  const statusTotal = statusSummary.reduce((total, item) => total + item.count, 0);
  const serviceCounts = orders.filter(order => inPeriod(order, currentStart, endExclusive)).reduce((counts, order) => {
    const title = order.category || 'Other service';
    counts[title] = (counts[title] || 0) + 1;
    return counts;
  }, {});
  const serviceRows = Object.entries(serviceCounts)
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const heatmapStart = new Date(today);
  heatmapStart.setDate(heatmapStart.getDate() - 90);
  const heatmapDays = Array.from({ length: 91 }, (_, index) => {
    const date = new Date(heatmapStart);
    date.setDate(date.getDate() + index);
    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);
    return {
      date,
      count: dashboardOrders.filter(order => inPeriod(order, date, nextDate)).length
    };
  });
  const maxHeatmapCount = Math.max(1, ...heatmapDays.map(day => day.count));
  const recentOrders = [...dashboardOrders].sort((a, b) => (createdAt(b)?.getTime() || 0) - (createdAt(a)?.getTime() || 0)).slice(0, 6);
  const statusClass = status => ({
    'Pending Assignment': 'badge-pending',
    Assigned: 'badge-assigned',
    'Order Ready': 'badge-assigned',
    'Out for Delivery': 'badge-progress',
    Completed: 'badge-completed',
    Rejected: 'badge-rejected'
  }[status] || 'badge-pending');
  const periodLabel = range.id === '12m' ? 'last 12 months' : `last ${range.days} days`;

  return (
    <div className="admin-overview">
      {loadError && (
        <div className="admin-load-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => loadOrders(true)} disabled={loading}>
            Retry
          </button>
        </div>
      )}

      <header className="admin-overview-toolbar">
        <div>
          <strong>Operations performance</strong>
          <span>Live service activity and fulfilment trends</span>
        </div>
        <div className="admin-overview-toolbar-actions" role="group" aria-label="Select overview date range">
          {ranges.map(option => (
            <button
              type="button"
              key={option.id}
              className={rangeId === option.id ? 'is-active' : ''}
              aria-pressed={rangeId === option.id}
              onClick={() => setRangeId(option.id)}
            >
              {option.label}
            </button>
          ))}
          <button type="button" className="admin-overview-refresh" onClick={() => loadOrders(true)} disabled={loading} aria-label="Refresh overview">
            <Icon name="Refresh" size={14} />
          </button>
        </div>
      </header>

      <section className="admin-overview-kpis" aria-label="Operations performance metrics">
        {metrics.map(metric => (
          <article className={`admin-overview-kpi kpi-${metric.id}`} key={metric.id}>
            <div className="admin-overview-kpi-top">
              <span>{metric.label}</span>
              <i><Icon name={metric.icon} size={16} /></i>
            </div>
            <strong>{loading ? '—' : metric.current.toLocaleString()}</strong>
            <div className="admin-overview-kpi-foot">
              <span className={metric.delta === null ? 'is-new' : metric.delta >= 0 ? 'is-up' : 'is-down'}>
                {loading ? ' ' : metric.delta === null ? 'New' : `${metric.delta >= 0 ? '+' : ''}${metric.delta.toFixed(0)}%`}
              </span>
              <small>{metric.detail}</small>
            </div>
            <div className="admin-overview-kpi-spark" aria-hidden="true">
              {metric.spark.slice(-12).map((bucket, sparkIndex) => (
                <i key={`${metric.id}-${sparkIndex}`} style={{ height: `${Math.max(10, (bucket.count / metric.maxSparkValue) * 100)}%` }} />
              ))}
            </div>
          </article>
        ))}
      </section>

      <section className="admin-overview-main-grid">
        <div className="admin-card admin-overview-chart">
          <div className="admin-card-header">
            <div>
              <h2>Request activity</h2>
              <p>New service requests · {periodLabel}</p>
            </div>
          </div>
          <div className="admin-overview-chart-legend">
            <span><i className="current" />This period</span>
            {comparePrevious && <span><i className="previous" />Previous period</span>}
            <button type="button" aria-pressed={comparePrevious} onClick={() => setComparePrevious(value => !value)}>
              {comparePrevious ? 'Hide comparison' : 'Compare previous period'}
            </button>
          </div>
          <div className="admin-overview-line-chart" role="img" aria-label={`New requests over the ${periodLabel}${comparePrevious ? ', compared with the previous period' : ''}`}>
            <div className="admin-overview-y-labels">
              {[1, 0.66, 0.33, 0].map((fraction, index) => (
                <span key={index}>{Math.round(maxChartValue * fraction)}</span>
              ))}
            </div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {[10, 38, 66, 94].map(y => <line key={y} x1="0" x2="100" y1={y} y2={y} />)}
              {comparePrevious && <polyline className="previous" points={chartPoints(previousBuckets)} />}
              <polyline className="current" points={chartPoints(currentBuckets)} />
            </svg>
          </div>
          <div className="admin-overview-chart-labels">
            {currentBuckets.filter((_, index) => index === 0 || index === currentBuckets.length - 1 || index % Math.ceil(currentBuckets.length / 4) === 0).map((bucket, index) => (
              <span key={`${bucket.label}-${index}`}>{bucket.label}</span>
            ))}
          </div>
        </div>

        <aside className="admin-card admin-overview-live">
          <div className="admin-card-header">
            <div>
              <h2>Latest activity</h2>
              <p>Recently submitted service requests</p>
            </div>
          </div>
          <div className="admin-overview-live-list">
            {loading && orders.length === 0 ? (
              <p className="admin-overview-empty">Loading activity…</p>
            ) : recentOrders.length === 0 ? (
              <p className="admin-overview-empty">No service requests yet.</p>
            ) : recentOrders.map(order => (
              <article key={order.id} className="admin-overview-live-item">
                <span className="admin-overview-live-icon"><Icon name="Package" size={15} /></span>
                <div>
                  <strong>{order.category || 'Service request'}</strong>
                  <span>{order.clientName || 'Client'} · {createdAt(order)?.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) || 'Date unavailable'}</span>
                </div>
                <b className={`badge ${statusClass(order.status)}`}>{order.status || 'Pending Assignment'}</b>
              </article>
            ))}
          </div>
          <button type="button" className="btn btn-secondary btn-sm admin-overview-link" onClick={() => onNavigate('orders')}>
            Open order management <Icon name="ArrowRight" size={14} />
          </button>
        </aside>
      </section>

      <section className="admin-overview-lower-grid">
        <div className="admin-card admin-overview-status">
          <div className="admin-card-header">
            <div><h2>Request pipeline</h2><p>Current status across all service requests</p></div>
          </div>
          <div className="admin-status-breakdown">
            {statusSummary.map(item => (
              <div className="admin-status-breakdown-row" key={item.label}>
                <div className="admin-status-breakdown-copy">
                  <span><i className={`admin-status-dot ${item.color}`} />{item.label}</span>
                  <strong>{loading ? '—' : item.count}</strong>
                </div>
                <div className="admin-status-track">
                  <div className={`admin-status-fill ${item.color}`} style={{ width: `${statusTotal ? (item.count / statusTotal) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-card admin-overview-services">
          <div className="admin-card-header">
            <div><h2>Popular services</h2><p>Requests created {periodLabel}</p></div>
            {focusedService && <button type="button" className="admin-overview-clear-filter" onClick={() => setFocusedService('')}>Clear filter</button>}
          </div>
          <div className="admin-overview-service-list">
            {serviceRows.length === 0 ? (
              <p className="admin-overview-empty">Service demand will appear here as requests arrive.</p>
            ) : serviceRows.map(service => (
              <button
                type="button"
                key={service.title}
                className={`admin-overview-service-row${focusedService === service.title ? ' is-selected' : ''}`}
                onClick={() => setFocusedService(current => current === service.title ? '' : service.title)}
                aria-pressed={focusedService === service.title}
              >
                <span>{service.title}</span>
                <strong>{service.count}</strong>
                <i><b style={{ width: `${(service.count / serviceRows[0].count) * 100}%` }} /></i>
              </button>
            ))}
          </div>
          {focusedService && <p className="admin-overview-filter-note">Showing {focusedService} in recent activity.</p>}
        </div>

        <div className="admin-card admin-overview-heatmap">
          <div className="admin-card-header">
            <div><h2>Request activity</h2><p>Daily demand over the last 13 weeks</p></div>
          </div>
          <div className="admin-overview-heatmap-grid" role="img" aria-label="Daily request activity heatmap for the last 13 weeks">
            {heatmapDays.map(day => {
              const intensity = day.count / maxHeatmapCount;
              return (
                <i
                  key={day.date.toISOString()}
                  className={day.count ? 'has-activity' : ''}
                  style={{ opacity: day.count ? 0.25 + intensity * 0.75 : 1 }}
                  title={`${day.date.toLocaleDateString()}: ${day.count} requests`}
                />
              );
            })}
          </div>
          <div className="admin-overview-heatmap-legend"><span>Less</span><i /><i /><i /><i /><span>More</span></div>
          <p className="admin-overview-heatmap-total">{loading ? '—' : heatmapDays.reduce((total, day) => total + day.count, 0).toLocaleString()} requests in this view</p>
        </div>
      </section>

      <section className="admin-card admin-overview-recent">
        <div className="admin-card-header">
          <div><h2>{focusedService || 'Recent service requests'}</h2><p>Latest orders {focusedService ? `for ${focusedService}` : 'across the operation'}</p></div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('orders')}>
            View all orders <Icon name="ArrowRight" size={14} />
          </button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>Request</th><th>Client</th><th>Created</th><th>Rider</th><th>Status</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5" className="admin-overview-empty">Loading requests…</td></tr>
              ) : recentOrders.length === 0 ? (
                <tr><td colSpan="5" className="admin-overview-empty">No matching requests found.</td></tr>
              ) : recentOrders.map(order => (
                <tr key={order.id}>
                  <td><strong>{order.category || 'Service request'}</strong><span className="admin-overview-order-id">#{String(order.id).slice(-8).toUpperCase()}</span></td>
                  <td>{order.clientName || 'Client'}</td>
                  <td>{createdAt(order)?.toLocaleDateString() || '—'}</td>
                  <td>{order.riderName || 'Unassigned'}</td>
                  <td><span className={`badge ${statusClass(order.status)}`}>{order.status || 'Pending Assignment'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
