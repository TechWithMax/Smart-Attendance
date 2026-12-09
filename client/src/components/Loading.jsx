import { useEffect, useState, memo } from 'react';
import Icon from './Icon.jsx';

/* ==================================================
 * Splash Loader
 * ================================================== */

export function SplashLoader({
  message = 'Loading your workspace',
}) {
  const [showSlowMessage, setShowSlowMessage] =
    useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSlowMessage(true);
    }, 6000);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div
      className="splash"
      role="status"
      aria-live="polite"
    >
      <img
        src="/brand/logo-white.png"
        alt="Enterprise Group"
        className="splash-logo"
      />

      <div className="bar" aria-hidden="true">
        <span />
      </div>

      <p className="splash-msg">
        {message}
      </p>

      <p
        className={`splash-sub ${
          showSlowMessage ? 'show' : ''
        }`}
      >
        This is taking a little longer than usual.
        The server may be waking up. Please keep
        this page open.
      </p>
    </div>
  );
}

/* ==================================================
 * Ring Loader
 * ================================================== */

export function RingLoader({
  icon = 'shield',
  title,
  children,
}) {
  return (
    <div
      className="ring-panel"
      role="status"
      aria-live="polite"
    >
      <div className="ring">
        <span
          className="ring-spin"
          aria-hidden="true"
        />

        <Icon
          name={icon}
          size={30}
        />
      </div>

      <h2>{title}</h2>

      {children && (
        <p className="muted small">
          {children}
        </p>
      )}
    </div>
  );
}

/* ==================================================
 * Skeleton Base Component
 * ================================================== */

export const Skel = memo(
  ({
    w = '100%',
    h = 14,
    r = 8,
    style,
    className = '',
  }) => (
    <span
      aria-hidden="true"
      className={`skel ${className}`}
      style={{
        width: w,
        height: h,
        borderRadius: r,
        ...style,
      }}
    />
  )
);

Skel.displayName = 'Skel';

/* ==================================================
 * Skeleton Table
 * ================================================== */

export function SkeletonTable({
  rows = 5,
}) {
  return (
    <div
      className="skel-table"
      role="status"
      aria-label="Loading"
    >
      {Array.from(
        { length: rows },
        (_, index) => (
          <div
            key={index}
            className="skel-row"
          >
            <span className="skel-col grow">
              <Skel
                w="55%"
                h={14}
              />

              <Skel
                w="35%"
                h={10}
              />
            </span>

            <Skel
              w={90}
              h={14}
              className="hide-sm"
            />

            <Skel
              w={70}
              h={22}
              r={999}
            />

            <Skel
              w={70}
              h={22}
              r={999}
            />
          </div>
        )
      )}
    </div>
  );
}

/* ==================================================
 * Skeleton Stats
 * ================================================== */

export function SkeletonStats({
  n = 4,
}) {
  return (
    <div
      className="stats"
      role="status"
      aria-label="Loading"
    >
      {Array.from(
        { length: n },
        (_, index) => (
          <div
            key={index}
            className="stat"
          >
            <Skel
              w={46}
              h={46}
              r={12}
              style={{
                flex: 'none',
              }}
            />

            <div style={{ flex: 1 }}>
              <Skel
                w="40%"
                h={26}
              />

              <Skel
                w="70%"
                h={12}
                style={{
                  marginTop: 10,
                }}
              />
            </div>
          </div>
        )
      )}
    </div>
  );
}

/* ==================================================
 * Skeleton Lines
 * ================================================== */

export function SkeletonLines({
  lines = 3,
}) {
  return (
    <div
      className="skel-lines"
      role="status"
      aria-label="Loading"
    >
      {Array.from(
        { length: lines },
        (_, index) => (
          <Skel
            key={index}
            h={14}
            w={
              index === lines - 1
                ? '60%'
                : '100%'
            }
          />
        )
      )}
    </div>
  );
}