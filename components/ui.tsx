"use client";
import { ReactNode } from "react";

export function Badge({ status }: { status: string }) {
  return <span className={`badge b-${status.toLowerCase()}`}>{status}</span>;
}

export function Flash({ msg }: { msg: { type: "ok" | "err"; text: string } | null }) {
  if (!msg) return null;
  return <div className={`flash ${msg.type}`} role="status">{msg.text}</div>;
}

export function ImageHero({
  variant,
  title,
  summary,
  image,
}: {
  variant: "dashboard" | "donors" | "inventory" | "requests";
  title: string;
  summary: string;
  image: string;
}) {
  return (
    <section className={`image-hero image-hero-${variant}`} aria-label={`${title} introduction`}>
      <img className="image-hero-image" src={image} alt="" aria-hidden="true" width={1600} height={900} loading="lazy" decoding="async" />
      <div className="image-hero-overlay" aria-hidden="true" />
      <div className="image-hero-content">
        <h1>{title}</h1>
        <p>{summary}</p>
      </div>
    </section>
  );
}

export function ImageMessage({ image, alt, children }: { image: string; alt: string; children: ReactNode }) {
  return (
    <div className="image-message">
      <span className="image-message-media">
        <img src={image} alt={alt} width={320} height={220} loading="lazy" decoding="async" />
        <span className="image-overlay" aria-hidden="true" />
      </span>
      <p>{children}</p>
    </div>
  );
}

export function Card({ title, children, right }: { title?: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="card">
      {(title || right) && (
        <div className="card-head"><h2>{title}</h2>{right}</div>
      )}
      {children}
    </section>
  );
}

export function Denied({ what }: { what: string }) {
  return (
    <Card title="Access denied">
      <ImageMessage image="/images/healthcare.jpg" alt="Healthcare staff coordinating patient care">
        {what} Switch user from the top-right menu.
      </ImageMessage>
    </Card>
  );
}
