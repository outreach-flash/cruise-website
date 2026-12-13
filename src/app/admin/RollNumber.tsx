"use client";

import { useEffect, useState } from "react";

/** Rolling Numbers: each digit scrolls up a 0-9 column from zero to its value. The real value stays in the text for assistive tech. */
export function RollNumber({ value }: { value: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const digits = String(value).split("");
  return (
    <span className="adm-tnum">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="adm-roll">
        {digits.map((d, i) => (
          <span key={i} className="adm-roll-col" style={{ transform: `translateY(${on ? -Number(d) * 1.1 : 0}em)`, transitionDelay: `${(digits.length - 1 - i) * 60}ms` }}>
            {Array.from({ length: 10 }, (_, n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
