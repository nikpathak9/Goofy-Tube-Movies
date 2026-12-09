import React, { useEffect, useId, useRef, useState } from "react";

/** Two visual lines at every breakpoint, with a disclosure only on overflow. */
export default function ExpandableSynopsis({ text, className = "", buttonClassName = "details-read-more" }) {
  const id = useId();
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => { setExpanded(false); }, [text]);
  useEffect(() => {
    const paragraph = ref.current;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(paragraph).lineHeight);
      setOverflows(paragraph.scrollHeight > lineHeight * 2 + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(paragraph);
    return () => observer.disconnect();
  }, [text]);

  return <div>
    <p ref={ref} id={id} className={`expandable-synopsis ${className}`} data-expanded={expanded}>{text}</p>
    {overflows && <button type="button" className={buttonClassName} aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "Show less" : "Read more"}</button>}
  </div>;
}
