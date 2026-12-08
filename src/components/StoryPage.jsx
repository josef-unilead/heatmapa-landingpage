import { useEffect, useState } from "react";
import markup from "../story/markup.html?raw";

const SCRIPTS = ["/story/heat.js", "/story/story-screens.js", "/story/story-data.js", "/story/story.js"];
let started = false;

function load(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
  });
}

export default function StoryPage() {
  const [styled, setStyled] = useState(false);

  useEffect(() => {
    if (!styled || started) return;
    started = true;
    document.documentElement.dataset.mapboxToken = import.meta.env.VITE_MAPBOX_TOKEN || "";
    SCRIPTS.reduce((chain, src) => chain.then(() => load(src)), Promise.resolve());
  }, [styled]);

  return (
    <>
      <link rel="stylesheet" href="/story/story.css" onLoad={() => setStyled(true)} />
      <div style={{ visibility: styled ? "visible" : "hidden" }} dangerouslySetInnerHTML={{ __html: markup }} />
    </>
  );
}
