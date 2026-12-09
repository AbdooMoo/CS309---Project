import React from 'react';

export default function StatisticsCard({
  label,
  value,
  caption,
  Icon,
  tone = 'burgundy',
  loading = false,
  onClick,
}) {
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`admin-stat-card tone-${tone}${onClick ? ' is-interactive' : ''}`}
      onClick={onClick}
    >
      <div className="admin-stat-top">
        <span className="admin-stat-label">{label}</span>
        <span className="admin-stat-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
      </div>
      {loading ? (
        <div className="admin-stat-skeleton" aria-label="Loading metric" />
      ) : (
        <div className="admin-stat-value">{value}</div>
      )}
      {caption && <span className="admin-stat-caption">{caption}</span>}
    </Tag>
  );
}
