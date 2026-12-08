import { useEffect } from "react";

interface SeoOptions {
  title?: string;
  description?: string;
}

export function useSeo({ title, description }: SeoOptions) {
  useEffect(() => {
    const baseTitle = "Crow — Personal Growth Space & Execution Layer";
    if (title) {
      document.title = `${title} | Crow`;
    } else {
      document.title = baseTitle;
    }

    if (description) {
      let metaDesc = document.querySelector('meta[name="description"]');
      if (!metaDesc) {
        metaDesc = document.createElement("meta");
        metaDesc.setAttribute("name", "description");
        document.head.appendChild(metaDesc);
      }
      metaDesc.setAttribute("content", description);
    }
  }, [title, description]);
}
