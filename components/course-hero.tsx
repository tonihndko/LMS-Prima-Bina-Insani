import type { ReactNode } from "react";
import { courseScenes } from "@/lib/presentation";

// Header kelas bergambar dengan gradasi Prima, dipakai semua peran.
export function CourseHero({ title, description, chips, action, children }: {
  title: string;
  description: string;
  chips: string[];
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="sc-hero" style={{ backgroundImage: `url(${courseScenes(title)[0].src})` }}>
      {action && <div className="sc-hero-action">{action}</div>}
      <div className="sc-hero-chips">{chips.map((chip) => <span key={chip}>{chip}</span>)}</div>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {children}
    </header>
  );
}
