import {useEffect} from "react";

export function useTitle(title: string | null | undefined) {
  useEffect(() => {
    // the home page's title starts with the site's name; every other page ends with it
    if (title) document.title = title.startsWith("jharg") ? title : `${title} | jharg`;
  }, [title]);
}
