import { useEffect } from "react";

export default function StoryPage() {
  useEffect(() => {
    if (!document.getElementById("top")) window.location.replace("/");
  }, []);

  return null;
}
